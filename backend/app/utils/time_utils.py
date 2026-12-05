"""
Shared UTC timestamp utilities compatible with PostgreSQL TIMESTAMP WITHOUT TIME ZONE
and SQLite DateTime columns across all SentriX models, routes, and services.
"""
from datetime import datetime, timezone
from typing import Optional


def utc_now() -> datetime:
    """Return current UTC time as a timezone-naive datetime (UTC)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def to_utc_naive(dt: Optional[datetime]) -> Optional[datetime]:
    """Normalize an aware or naive datetime to timezone-naive UTC."""
    if dt is None:
        return None
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt
