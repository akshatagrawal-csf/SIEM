"""
Short-lived, single-use, organization-bound WebSocket ticket store.

Tickets are issued only via authenticated HTTP (`POST /api/auth/ws-ticket`) and
consumed atomically once during WebSocket handshake (`WS /ws/events`), avoiding
long-lived JWT exposure in browser WebSocket URLs or handshake headers.
"""
import secrets
import threading
import time
from typing import Optional

_LOCK = threading.Lock()
_TICKETS: dict[str, dict] = {}


def _prune_expired_locked(now: float) -> None:
    expired = [key for key, record in _TICKETS.items() if record["expires_at"] <= now]
    for key in expired:
        _TICKETS.pop(key, None)


def issue_ws_ticket(
    *,
    user_id: int,
    username: str,
    role: str,
    org_id: int,
    ttl_seconds: int = 30,
) -> tuple[str, int]:
    """Issue a cryptographically random, single-use WebSocket ticket."""
    ttl = max(5, int(ttl_seconds))
    now = time.monotonic()
    ticket = secrets.token_urlsafe(32)

    with _LOCK:
        _prune_expired_locked(now)
        _TICKETS[ticket] = {
            "user_id": user_id,
            "username": username,
            "role": role,
            "org_id": org_id,
            "expires_at": now + ttl,
        }

    return ticket, ttl


def consume_ws_ticket(ticket: str) -> Optional[dict]:
    """
    Atomically validate and consume a single-use WebSocket ticket.
    Returns the ticket payload if valid and unexpired, otherwise None.
    """
    if not ticket or not isinstance(ticket, str):
        return None

    now = time.monotonic()
    with _LOCK:
        _prune_expired_locked(now)
        record = _TICKETS.pop(ticket, None)

    if not record or record["expires_at"] <= now:
        return None
    return record


def clear_ws_tickets() -> None:
    """Clear all pending tickets (intended for test isolation)."""
    with _LOCK:
        _TICKETS.clear()
