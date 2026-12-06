"""
Shared UTC timestamp utilities compatible with PostgreSQL TIMESTAMP WITHOUT TIME ZONE
and SQLite DateTime columns across all SentriX models, routes, and services.
"""
from datetime import datetime, timezone
from typing import Annotated, Optional
from pydantic import PlainSerializer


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


def serialize_utc_z(dt: Optional[datetime]) -> Optional[str]:
    """Serialize a UTC datetime with an explicit 'Z' suffix in JSON output."""
    if dt is None:
        return None
    return to_utc_naive(dt).isoformat() + "Z"


UTCDatetime = Annotated[
    datetime,
    PlainSerializer(serialize_utc_z, return_type=str, when_used="json"),
]
