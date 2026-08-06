import asyncio
import os
import sys

# Ensure backend root is in PYTHONPATH
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy import select, update
from app.config import get_settings
from app.models import (
    User, Organization, OrganizationMembership, SecurityEvent,
    AttackChain, AttackChainStage, ComplianceViolation,
    IncidentRecommendation, Alert, DetectionRule, RuleExecutionHistory
)

async def main():
    settings = get_settings()
    USE_SQLITE = settings.USE_SQLITE

    if USE_SQLITE:
        db_path = os.path.join(os.path.dirname(__file__), "siem.db")
        DATABASE_URL = f"sqlite+aiosqlite:///{db_path}"
        engine = create_async_engine(DATABASE_URL, echo=False)
    else:
        DATABASE_URL = settings.DATABASE_URL
        engine = create_async_engine(DATABASE_URL, echo=False)

    async_session = async_sessionmaker(engine, expire_on_commit=False)

    async with async_session() as session:
        async with session.begin():
            # 1. Create Default Organization
            result = await session.execute(select(Organization).where(Organization.slug == "default"))
            org = result.scalars().first()
            if not org:
                print("Creating Default Organization...")
                org = Organization(name="Default Organization", slug="default")
                session.add(org)
                await session.flush()
                print(f"Created org with ID: {org.id}")
            else:
                print(f"Default organization already exists with ID: {org.id}")

            # 2. Assign all existing users to Default Org as owners
            result = await session.execute(select(User))
            users = result.scalars().all()
            for user in users:
                mem_result = await session.execute(
                    select(OrganizationMembership)
                    .where(OrganizationMembership.user_id == user.id)
                    .where(OrganizationMembership.org_id == org.id)
                )
                if not mem_result.scalars().first():
                    print(f"Adding user {user.username} to default org...")
                    membership = OrganizationMembership(
                        user_id=user.id,
                        org_id=org.id,
                        role="owner" if user.role == "admin" else user.role
                    )
                    session.add(membership)

            # 3. Backfill org_id on tenant-owned models
            models_to_update = [
                SecurityEvent, AttackChain, AttackChainStage,
                ComplianceViolation, IncidentRecommendation,
                Alert, DetectionRule, RuleExecutionHistory
            ]

            for model in models_to_update:
                print(f"Updating {model.__tablename__} with org_id={org.id}...")
                await session.execute(
                    update(model).where(model.org_id == None).values(org_id=org.id)
                )

    print("Data migration complete!")

if __name__ == "__main__":
    asyncio.run(main())
