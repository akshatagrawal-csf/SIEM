"""
SIEM Analytics System - Application Configuration
Uses Pydantic Settings to load environment variables from .env file.
"""
from pydantic_settings import BaseSettings
from functools import lru_cache
from urllib.parse import urlparse
import os
import logging

logger = logging.getLogger("siem.config")


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # Database Mode Toggle (True = SQLite for dev/Vercel, False = PostgreSQL)
    USE_SQLITE: bool = True

    # PostgreSQL Database
    POSTGRES_USER: str = "siem_admin"
    POSTGRES_PASSWORD: str = "siem_secure_2024"
    POSTGRES_DB: str = "siem_db"
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5432

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # JWT Authentication Security Settings
    # Default placeholder key for development only. MUST be overridden in production via JWT_SECRET env var.
    JWT_SECRET: str = "change-me-to-a-strong-random-secret-in-production-min-32-chars"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRY_MINUTES: int = 480

    # Backend Server & Environment
    BACKEND_HOST: str = "0.0.0.0"
    BACKEND_PORT: int = 8000
    DEBUG: bool = True
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # Authentication Rate Limiting (configurable via environment variables)
    AUTH_RATE_LIMIT_ENABLED: bool = True
    AUTH_LOGIN_RATE_LIMIT: int = 10
    AUTH_LOGIN_IP_RATE_LIMIT: int = 60
    AUTH_REGISTER_RATE_LIMIT: int = 10
    AUTH_RATE_LIMIT_WINDOW_SECONDS: int = 60
    # Comma-separated trusted reverse-proxy IPs/CIDRs allowed to supply X-Forwarded-For
    TRUSTED_PROXIES: str = ""
    # Short-lived single-use WebSocket ticket TTL (seconds)
    WS_TICKET_TTL_SECONDS: int = 30

    @property
    def DATABASE_URL(self) -> str:
        """
        Async PostgreSQL connection string for SQLAlchemy.
        Prioritizes explicit DATABASE_URL environment variable (used by Docker Compose,
        Render, Kubernetes, etc.) and ensures it uses the asyncpg driver.
        """
        env_url = os.getenv("DATABASE_URL")
        if env_url:
            # Normalize cloud connection strings to the asyncpg driver
            if env_url.startswith("postgres://"):
                return env_url.replace("postgres://", "postgresql+asyncpg://", 1)
            elif env_url.startswith("postgresql://") and not env_url.startswith("postgresql+"):
                return env_url.replace("postgresql://", "postgresql+asyncpg://", 1)
            return env_url

        return (
            f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    @property
    def DATABASE_URL_SYNC(self) -> str:
        """
        Sync PostgreSQL connection string (for Alembic migrations and CLI tools).
        Ensures standard psycopg/pg8000/synchronous driver URL format.
        """
        env_url = os.getenv("DATABASE_URL_SYNC") or os.getenv("DATABASE_URL")
        if env_url:
            # Strip asyncpg prefix if present for synchronous database operations
            if env_url.startswith("postgresql+asyncpg://"):
                return env_url.replace("postgresql+asyncpg://", "postgresql://", 1)
            elif env_url.startswith("postgres://"):
                return env_url.replace("postgres://", "postgresql://", 1)
            return env_url

        return (
            f"postgresql://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    @property
    def SQLITE_URL(self) -> str:
        """SQLite fallback for development without PostgreSQL."""
        db_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "siem.db")
        return f"sqlite+aiosqlite:///{db_path}"

    model_config = {
        "env_file": os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), ".env"),
        "env_file_encoding": "utf-8",
        "extra": "ignore",
    }


DEFAULT_JWT_SECRETS = {
    "your-super-secret-jwt-key-change-in-production",
    "change-me-to-a-strong-random-secret-in-production-min-32-chars",
    "secret",
    "changeme",
}

DEFAULT_POSTGRES_PASSWORDS = {
    "siem_secure_2024",
    "change-me-to-a-secure-db-password-in-production",
    "postgres",
    "password",
    "",
}


def validate_production_settings(s: Settings) -> None:
    """
    Enforce strong secrets and database credentials when DEBUG=False (production).
    Never logs or includes secret values in exception messages.
    """
    if s.DEBUG:
        if s.JWT_SECRET in DEFAULT_JWT_SECRETS:
            logger.warning(
                "[SECURITY WARN] Using default development JWT_SECRET. "
                "Ensure JWT_SECRET is set in environment for production."
            )
        return

    if not s.JWT_SECRET or s.JWT_SECRET in DEFAULT_JWT_SECRETS or len(s.JWT_SECRET) < 32:
        raise RuntimeError(
            "Invalid production configuration: JWT_SECRET must be set to a strong "
            "random secret (minimum 32 characters) when DEBUG=False."
        )

    if not s.USE_SQLITE:
        parsed_pw = None
        env_url = os.getenv("DATABASE_URL")
        if env_url:
            try:
                parsed_pw = urlparse(env_url).password or ""
            except Exception:
                parsed_pw = ""
        effective_pw = parsed_pw if parsed_pw is not None else s.POSTGRES_PASSWORD
        if effective_pw in DEFAULT_POSTGRES_PASSWORDS:
            raise RuntimeError(
                "Invalid production configuration: PostgreSQL password must be "
                "overridden from development defaults when DEBUG=False and USE_SQLITE=False."
            )


@lru_cache()
def get_settings() -> Settings:
    """Cached settings singleton. Call this to access configuration."""
    s = Settings()
    validate_production_settings(s)
    return s


