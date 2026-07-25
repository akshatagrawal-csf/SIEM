import pytest
import uuid
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.auth import hash_password
from app.database import engine, Base, async_session
from app.models import User

# This test suite validates authentication enforcement on protected REST endpoints
# and role‑based access control (RBAC).

@pytest.fixture(scope="session")
async def setup_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

@pytest.fixture(autouse=True)
async def reset_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield

@pytest.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

async def _create_user(username: str, password: str, role: str) -> User:
    async with async_session() as session:
        async with session.begin():
            user = User(
                username=username,
                password_hash=hash_password(password),
                role=role,
            )
            session.add(user)
            await session.flush()
            await session.refresh(user)
            return user

@pytest.fixture
async def analyst_user():
    uname = f"analyst_{uuid.uuid4().hex[:6]}"
    return await _create_user(uname, "AnalystPass123", "analyst")

@pytest.fixture
async def admin_user():
    uname = f"admin_{uuid.uuid4().hex[:6]}"
    return await _create_user(uname, "AdminPass123", "admin")

@pytest.fixture
async def analyst_token(client: AsyncClient, analyst_user: User) -> str:
    resp = await client.post(
        "/api/auth/login",
        json={"username": analyst_user.username, "password": "AnalystPass123"},
    )
    assert resp.status_code == 200
    return resp.json()["access_token"]

@pytest.fixture
async def admin_token(client: AsyncClient, admin_user: User) -> str:
    resp = await client.post(
        "/api/auth/login",
        json={"username": admin_user.username, "password": "AdminPass123"},
    )
    assert resp.status_code == 200
    return resp.json()["access_token"]

@pytest.fixture
def analyst_headers(analyst_token: str):
    return {"Authorization": f"Bearer {analyst_token}"}

@pytest.fixture
def admin_headers(admin_token: str):
    return {"Authorization": f"Bearer {admin_token}"}

# ---------------------------------------------------------------------------
# Test cases
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_events_endpoint_unauthenticated(client: AsyncClient):
    """GET /api/events without a token should return 401 Unauthorized"""
    resp = await client.get("/api/events")
    assert resp.status_code == 401

@pytest.mark.asyncio
async def test_events_endpoint_analyst_authenticated(client: AsyncClient, analyst_headers: dict):
    """GET /api/events with analyst token should succeed (200)"""
    resp = await client.get("/api/events", headers=analyst_headers)
    assert resp.status_code == 200

@pytest.mark.asyncio
async def test_register_user_admin_only(client: AsyncClient, admin_headers: dict):
    """POST /api/auth/register requires admin role – admin token should succeed"""
    new_user = {"username": f"new_{uuid.uuid4().hex[:6]}", "password": "Pass123!", "role": "analyst"}
    resp = await client.post("/api/auth/register", json=new_user, headers=admin_headers)
    assert resp.status_code == 201

@pytest.mark.asyncio
async def test_register_user_forbidden_for_analyst(client: AsyncClient, analyst_headers: dict):
    """POST /api/auth/register with analyst token should be forbidden (403)"""
    new_user = {"username": f"new_{uuid.uuid4().hex[:6]}", "password": "Pass123!", "role": "analyst"}
    resp = await client.post("/api/auth/register", json=new_user, headers=analyst_headers)
    assert resp.status_code == 403
