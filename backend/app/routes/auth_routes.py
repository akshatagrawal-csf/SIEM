"""
SIEM Analytics System - Authentication Routes

Endpoints:
  POST /api/auth/register  → Create a new user account
  POST /api/auth/login     → Authenticate and receive JWT token
"""
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List

from app.config import get_settings
from app.database import get_db
from app.models import User, Organization, OrganizationMembership
from app.schemas import (
    UserCreate,
    UserLogin,
    TokenResponse,
    UserResponse,
    CurrentUserResponse,
    AdminCreateUserRequest,
    UpdateUserRoleRequest,
    OrgUserResponse,
    WSTicketResponse,
)
from app.auth import hash_password, verify_password, create_access_token, get_current_user, require_role
from app.utils.rate_limit import auth_rate_limiter, get_client_ip
from app.utils.ws_tickets import issue_ws_ticket

router = APIRouter()


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user and create or join an organization",
    description=(
        "Creates a new account. If org_slug does not exist, creates a new organization "
        "with the registering user as its initial admin. If org_slug already exists, "
        "joins that organization with a non-privileged read-only 'viewer' role."
    ),
)
async def register(request: Request, user_data: UserCreate, db: AsyncSession = Depends(get_db)):
    settings = get_settings()
    if settings.AUTH_RATE_LIMIT_ENABLED:
        client_ip = get_client_ip(request, trusted_proxies=settings.TRUSTED_PROXIES)
        auth_rate_limiter.check(
            key=f"register:{client_ip}",
            max_requests=settings.AUTH_REGISTER_RATE_LIMIT,
            window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
        )

    from app.models import Organization, OrganizationMembership

    normalized_slug = user_data.org_slug.strip().lower()

    async with db.begin():
        # Check if username already taken
        result = await db.execute(
            select(User).where(User.username == user_data.username)
        )
        existing_user = result.scalar_one_or_none()
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Username '{user_data.username}' is already registered",
            )

        # Look up organization by slug: create new (admin bootstrap) or join existing (viewer)
        org_result = await db.execute(
            select(Organization).where(Organization.slug == normalized_slug)
        )
        existing_org = org_result.scalar_one_or_none()

        if existing_org:
            target_org = existing_org
            # Never auto-grant admin when joining an existing organization;
            # client-supplied role is always ignored.
            role = "viewer"
        else:
            target_org = Organization(
                name=user_data.org_name,
                slug=normalized_slug,
                status="active",
            )
            db.add(target_org)
            await db.flush()  # to get target_org.id
            role = "admin"

        # Create user with hashed password
        new_user = User(
            username=user_data.username,
            password_hash=hash_password(user_data.password),
            role=role,
        )
        db.add(new_user)
        await db.flush()  # to get new_user.id

        # Create Membership
        new_membership = OrganizationMembership(
            user_id=new_user.id,
            org_id=target_org.id,
            role=role,
        )
        db.add(new_membership)

    await db.refresh(new_user)
    return new_user


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Login and get JWT token",
    description="Authenticates credentials and returns a Bearer JWT token valid for JWT_EXPIRY_MINUTES.",
)
async def login(request: Request, credentials: UserLogin, db: AsyncSession = Depends(get_db)):
    settings = get_settings()
    if settings.AUTH_RATE_LIMIT_ENABLED:
        client_ip = get_client_ip(request, trusted_proxies=settings.TRUSTED_PROXIES)
        # 1. Per-(IP, username) limit to stop targeted credential brute-forcing
        auth_rate_limiter.check(
            key=f"login:{client_ip}:{credentials.username.strip().lower()}",
            max_requests=settings.AUTH_LOGIN_RATE_LIMIT,
            window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
        )
        # 2. Per-IP aggregate limit to stop username-rotation / password-spraying
        auth_rate_limiter.check(
            key=f"login_ip:{client_ip}",
            max_requests=settings.AUTH_LOGIN_IP_RATE_LIMIT,
            window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
        )

    from sqlalchemy.orm import selectinload
    from app.models import OrganizationMembership

    # Find user and eager load memberships
    result = await db.execute(
        select(User).options(selectinload(User.memberships)).where(User.username == credentials.username)
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(credentials.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Determine organization membership
    membership_count = len(user.memberships)
    if membership_count == 0:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User has no organization membership",
        )
    if membership_count > 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User belongs to multiple organizations; explicit org selection required.",
        )
    membership = user.memberships[0]
    org_id = membership.org_id
    role = membership.role

    # Create JWT token
    token = create_access_token(
        data={"sub": user.username, "role": role, "user_id": user.id, "org_id": org_id}
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user_id=user.id,
        username=user.username,
        role=role,
        org_id=org_id,
    )


@router.get(
    "/me",
    response_model=CurrentUserResponse,
    summary="Get current authenticated user",
    description="Returns the authenticated user's database record and organization context derived from the validated JWT.",
)
async def get_me(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    row = (
        await db.execute(
            select(User, OrganizationMembership, Organization)
            .join(OrganizationMembership, User.id == OrganizationMembership.user_id)
            .join(Organization, OrganizationMembership.org_id == Organization.id)
            .where(
                User.id == current_user["user_id"],
                OrganizationMembership.org_id == current_user["org_id"],
            )
        )
    ).first()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user or organization membership not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user, membership, org = row
    return CurrentUserResponse(
        id=user.id,
        username=user.username,
        role=membership.role,
        org_id=membership.org_id,
        org_name=org.name,
        org_slug=org.slug,
        is_active=True,
        created_at=user.created_at,
    )


@router.get(
    "/users",
    response_model=List[OrgUserResponse],
    summary="List organization users",
    description="Returns users belonging to the authenticated caller's organization.",
)
async def list_org_users(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("viewer", "analyst", "manager", "admin")),
):
    rows = (
        await db.execute(
            select(User.id, User.username, OrganizationMembership.role)
            .join(OrganizationMembership, User.id == OrganizationMembership.user_id)
            .where(OrganizationMembership.org_id == current_user["org_id"])
            .order_by(User.username.asc())
        )
    ).all()

    return [
        OrgUserResponse(id=row.id, username=row.username, role=row.role)
        for row in rows
    ]


@router.post(
    "/users",
    response_model=OrgUserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create organization user (Admin only)",
    description="Creates a new user within the authenticated admin's organization with an explicit role.",
)
async def create_org_user(
    payload: AdminCreateUserRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin")),
):
    from app.models import OrganizationMembership

    existing = (
        await db.execute(select(User).where(User.username == payload.username))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Username '{payload.username}' is already registered",
        )

    new_user = User(
        username=payload.username,
        password_hash=hash_password(payload.password),
        role=payload.role,
    )
    db.add(new_user)
    await db.flush()

    membership = OrganizationMembership(
        user_id=new_user.id,
        org_id=current_user["org_id"],
        role=payload.role,
    )
    db.add(membership)
    await db.commit()
    await db.refresh(new_user)

    return OrgUserResponse(id=new_user.id, username=new_user.username, role=membership.role)


@router.patch(
    "/users/{user_id}/role",
    response_model=OrgUserResponse,
    summary="Update organization user role (Admin only)",
    description="Updates the role of a user within the authenticated admin's organization.",
)
async def update_org_user_role(
    user_id: int,
    payload: UpdateUserRoleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin")),
):
    from app.models import OrganizationMembership

    row = (
        await db.execute(
            select(User, OrganizationMembership)
            .join(OrganizationMembership, User.id == OrganizationMembership.user_id)
            .where(
                User.id == user_id,
                OrganizationMembership.org_id == current_user["org_id"],
            )
        )
    ).first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User {user_id} not found in organization",
        )

    target_user, membership = row

    if (
        target_user.id == current_user["user_id"]
        and membership.role == "admin"
        and payload.role != "admin"
    ):
        admin_count = (
            await db.execute(
                select(OrganizationMembership)
                .where(
                    OrganizationMembership.org_id == current_user["org_id"],
                    OrganizationMembership.role == "admin",
                )
            )
        ).scalars().all()
        if len(admin_count) <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot demote the sole organization admin",
            )

    membership.role = payload.role
    target_user.role = payload.role
    await db.commit()
    await db.refresh(target_user)

    return OrgUserResponse(id=target_user.id, username=target_user.username, role=membership.role)


@router.post(
    "/ws-ticket",
    response_model=WSTicketResponse,
    summary="Issue short-lived single-use WebSocket ticket",
    description="Issues a short-lived, single-use, organization-bound ticket for browser WebSocket authentication.",
)
async def create_ws_ticket(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    row = (
        await db.execute(
            select(User, OrganizationMembership)
            .join(OrganizationMembership, User.id == OrganizationMembership.user_id)
            .where(
                User.id == current_user["user_id"],
                OrganizationMembership.org_id == current_user["org_id"],
            )
        )
    ).first()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user or organization membership not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user, membership = row
    settings = get_settings()
    ticket, expires_in = issue_ws_ticket(
        user_id=user.id,
        username=user.username,
        role=membership.role,
        org_id=membership.org_id,
        ttl_seconds=settings.WS_TICKET_TTL_SECONDS,
    )
    return WSTicketResponse(ticket=ticket, expires_in=expires_in)
