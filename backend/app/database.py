"""
SIEM Analytics System - Database Engine & Session Management

Supports two modes:
  1. PostgreSQL (production) — via asyncpg
  2. SQLite (development) — via aiosqlite (no external DB needed)

Set USE_SQLITE=True below to run locally without PostgreSQL/Docker.
"""
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import select
import os

# ─── Toggle: controlled via Settings.USE_SQLITE (env var USE_SQLITE=true/false) ───
from app.config import get_settings

settings = get_settings()
USE_SQLITE = settings.USE_SQLITE

if USE_SQLITE:
    if os.environ.get("VERCEL"):
        db_path = "/tmp/siem.db"
    else:
        db_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "siem.db")
    DATABASE_URL = f"sqlite+aiosqlite:///{db_path}"
    engine = create_async_engine(
        DATABASE_URL,
        echo=False,
        connect_args={"check_same_thread": False},
    )
else:
    DATABASE_URL = settings.DATABASE_URL
    engine = create_async_engine(
        DATABASE_URL,
        echo=False,
        pool_size=20,
        max_overflow=10,
        pool_pre_ping=True,
    )

# Session factory — use this in route dependencies
async_session = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    """Base class for all ORM models."""
    pass


async def get_db() -> AsyncSession:
    """
    FastAPI dependency that yields a database session.
    """
    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    """
    Creates all tables and seeds default user accounts if empty.
    """
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Automatically seed default users if the user table is empty
    from app.models import User
    from app.auth import hash_password

    async with async_session() as session:
        async with session.begin():
            result = await session.execute(select(User))
            if not result.scalars().first():
                users = [
                    User(username="admin", password_hash=hash_password("admin123"), role="admin"),
                    User(username="analyst", password_hash=hash_password("analyst123"), role="analyst"),
                    User(username="manager", password_hash=hash_password("manager123"), role="manager"),
                ]
                session.add_all(users)
                await session.flush()
