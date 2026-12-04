"""
SIEM Analytics System - Production Security Hardening Tests

Tests cover:
  1. Login & registration sliding-window rate limiting with HTTP 429 + Retry-After
  2. WebSocket secure authentication (Authorization header & Sec-WebSocket-Protocol)
  3. Rejection of query-string JWT (?token=...), missing, invalid, and expired tokens
  4. Cross-tenant WebSocket stream isolation
  5. Production configuration validation (JWT_SECRET & PostgreSQL password enforcement without secret exposure)
"""
from datetime import timedelta
import asyncio
import pytest
from httpx import AsyncClient
from starlette.testclient import TestClient

from app.main import app as fastapi_app
from app.auth import create_access_token
from app.config import Settings, validate_production_settings, get_settings
from app.utils.rate_limit import auth_rate_limiter
from app.routes.websocket import broadcast_event, connected_clients


@pytest.fixture(autouse=True)
def clear_rate_limiter():
    """Ensure clean rate-limiter state before and after each test in this module."""
    auth_rate_limiter.reset()
    yield
    auth_rate_limiter.reset()


# ---------------------------------------------------------------------------
# 1. Authentication Rate Limiting Tests
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_login_rate_limiting_returns_429(client: AsyncClient, analyst_a):
    """Exceeding AUTH_LOGIN_RATE_LIMIT on /api/auth/login returns HTTP 429 with Retry-After."""
    limit = get_settings().AUTH_LOGIN_RATE_LIMIT

    for _ in range(limit):
        resp = await client.post(
            "/api/auth/login",
            json={"username": analyst_a.username, "password": "WrongPassword!"},
        )
        assert resp.status_code == 401

    blocked = await client.post(
        "/api/auth/login",
        json={"username": analyst_a.username, "password": "WrongPassword!"},
    )
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers
    assert "too many" in blocked.json()["detail"].lower()


@pytest.mark.asyncio
async def test_register_rate_limiting_returns_429(client: AsyncClient):
    """Exceeding AUTH_REGISTER_RATE_LIMIT on /api/auth/register returns HTTP 429."""
    limit = get_settings().AUTH_REGISTER_RATE_LIMIT

    for i in range(limit):
        resp = await client.post(
            "/api/auth/register",
            json={
                "username": f"ratelimit_user_{i}",
                "password": "StrongPassword123!",
                "org_name": f"RateLimit Org {i}",
                "org_slug": f"ratelimit-org-{i}",
            },
        )
        assert resp.status_code == 201

    blocked = await client.post(
        "/api/auth/register",
        json={
            "username": "ratelimit_user_blocked",
            "password": "StrongPassword123!",
            "org_name": "RateLimit Org Blocked",
            "org_slug": "ratelimit-org-blocked",
        },
    )
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers


def test_x_forwarded_for_spoofing_and_trusted_proxy_parsing():
    """
    Verify:
      - Untrusted peers cannot spoof X-Forwarded-For (peer IP is returned).
      - Trusted proxies parse X-Forwarded-For right-to-left skipping trusted hops.
    """
    from types import SimpleNamespace
    from app.utils.rate_limit import get_client_ip

    def make_req(peer_ip: str, xff: str | None = None):
        headers = {"x-forwarded-for": xff} if xff else {}
        return SimpleNamespace(
            client=SimpleNamespace(host=peer_ip),
            headers=headers,
        )

    # 1. Untrusted direct peer spoofing X-Forwarded-For -> ignored!
    req_untrusted = make_req("198.51.100.25", xff="1.2.3.4, 5.6.7.8")
    assert get_client_ip(req_untrusted, trusted_proxies="") == "198.51.100.25"
    assert get_client_ip(req_untrusted, trusted_proxies="10.0.0.0/8") == "198.51.100.25"

    # 2. Trusted proxy forwarding real client IP (+ client-spoofed leftmost IP)
    req_trusted = make_req("10.0.1.5", xff="9.9.9.9, 203.0.113.42, 10.0.1.2")
    assert get_client_ip(req_trusted, trusted_proxies="10.0.0.0/8") == "203.0.113.42"


@pytest.mark.asyncio
async def test_login_password_spraying_rotating_usernames_returns_429(client: AsyncClient):
    """
    Rotating usernames from the same IP must trigger the per-IP aggregate login
    limit (AUTH_LOGIN_IP_RATE_LIMIT) with HTTP 429 and Retry-After.
    """
    ip_limit = get_settings().AUTH_LOGIN_IP_RATE_LIMIT

    for i in range(ip_limit):
        resp = await client.post(
            "/api/auth/login",
            json={"username": f"spray_user_{i}", "password": "WrongPassword!"},
            # Attempted X-Forwarded-For spoofing must NOT bypass the limit
            headers={"X-Forwarded-For": f"192.0.2.{i % 250 + 1}"},
        )
        assert resp.status_code == 401

    blocked = await client.post(
        "/api/auth/login",
        json={"username": "spray_user_final", "password": "WrongPassword!"},
        headers={"X-Forwarded-For": "203.0.113.250"},
    )
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers


# ---------------------------------------------------------------------------
# 2. WebSocket Security & Isolation Tests
# ---------------------------------------------------------------------------
def test_websocket_rejects_query_string_invalid_and_expired_tokens(analyst_a, org_a):
    """
    Verify /ws/events rejects:
      - Query-string JWT (?token=...)
      - Missing token
      - Invalid/malformed token
      - Expired token
    """
    valid_token = create_access_token({
        "sub": analyst_a.username,
        "user_id": analyst_a.id,
        "org_id": org_a.id,
        "role": "analyst",
    })
    expired_token = create_access_token(
        {"sub": analyst_a.username, "user_id": analyst_a.id, "org_id": org_a.id, "role": "analyst"},
        expires_delta=timedelta(minutes=-5),
    )

    with TestClient(fastapi_app) as test_client:
        # Query-string token must be rejected
        with pytest.raises(Exception):
            with test_client.websocket_connect(f"/ws/events?token={valid_token}"):
                pass

        # Missing token must be rejected
        with pytest.raises(Exception):
            with test_client.websocket_connect("/ws/events"):
                pass

        # Malformed token in Authorization header must be rejected
        with pytest.raises(Exception):
            with test_client.websocket_connect("/ws/events", headers={"Authorization": "Bearer invalid.jwt.value"}):
                pass

        # Expired token in Authorization header must be rejected
        with pytest.raises(Exception):
            with test_client.websocket_connect("/ws/events", headers={"Authorization": f"Bearer {expired_token}"}):
                pass


def test_websocket_accepts_subprotocol_and_isolates_tenants(analyst_a, org_a, org_b):
    """
    Verify browser-safe Sec-WebSocket-Protocol ('bearer', <JWT>) succeeds and
    cross-tenant broadcasts are strictly isolated.
    """
    connected_clients.clear()
    token_a = create_access_token({
        "sub": analyst_a.username,
        "user_id": analyst_a.id,
        "org_id": org_a.id,
        "role": "analyst",
    })

    with TestClient(fastapi_app) as test_client:
        with test_client.websocket_connect("/ws/events", subprotocols=["bearer", token_a]) as ws_a:
            assert len(connected_clients) == 1
            assert list(connected_clients.values())[0] == org_a.id

            # Broadcast to Org B (must NOT reach Org A)
            asyncio.run(broadcast_event({"event": "ORG_B_SECRET"}, org_id=org_b.id))
            # Broadcast to Org A (MUST reach Org A)
            asyncio.run(broadcast_event({"event": "ORG_A_OK"}, org_id=org_a.id))

            msg = ws_a.receive_json()
            if msg.get("event") is None:
                msg = ws_a.receive_json()
            assert msg.get("event") == "ORG_A_OK"


# ---------------------------------------------------------------------------
# 3. Production Configuration Validation Tests
# ---------------------------------------------------------------------------
def test_production_config_rejects_default_secrets_without_exposing_them():
    """Verify DEBUG=False rejects default/short JWT_SECRET and default PostgreSQL password."""
    default_jwt_settings = Settings(
        DEBUG=False,
        USE_SQLITE=True,
        JWT_SECRET="your-super-secret-jwt-key-change-in-production",
    )
    with pytest.raises(RuntimeError, match="JWT_SECRET") as exc_info:
        validate_production_settings(default_jwt_settings)
    assert "your-super-secret-jwt-key-change-in-production" not in str(exc_info.value)

    short_jwt_settings = Settings(
        DEBUG=False,
        USE_SQLITE=True,
        JWT_SECRET="short-secret-123",
    )
    with pytest.raises(RuntimeError, match="minimum 32 characters") as short_exc:
        validate_production_settings(short_jwt_settings)
    assert "short-secret-123" not in str(short_exc.value)

    default_pg_settings = Settings(
        DEBUG=False,
        USE_SQLITE=False,
        JWT_SECRET="a" * 40,
        POSTGRES_PASSWORD="siem_secure_2024",
    )
    with pytest.raises(RuntimeError, match="PostgreSQL password") as pg_exc:
        validate_production_settings(default_pg_settings)
    assert "siem_secure_2024" not in str(pg_exc.value)

    valid_prod = Settings(
        DEBUG=False,
        USE_SQLITE=False,
        JWT_SECRET="a-very-strong-production-jwt-secret-key-48-chars",
        POSTGRES_PASSWORD="StrongProdDbPassword!987",
    )
    validate_production_settings(valid_prod)

    # Local dev (DEBUG=True) preserves default dev behavior
    dev_settings = Settings(DEBUG=True)
    validate_production_settings(dev_settings)


# ---------------------------------------------------------------------------
# 4. Phase 4C: Short-Lived Single-Use WebSocket Ticket & Broadcast Tests
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_ws_ticket_issuance_single_use_expiry_and_isolation(
    client: AsyncClient, analyst_a, analyst_a_token, org_a, org_b, monkeypatch
):
    from app.utils import ws_tickets

    ws_tickets.clear_ws_tickets()
    connected_clients.clear()

    # 1. Unauthenticated ticket issuance must fail
    unauth = await client.post("/api/auth/ws-ticket")
    assert unauth.status_code in (401, 403)

    # 2. Authenticated ticket issuance returns short-lived opaque ticket
    headers = {"Authorization": f"Bearer {analyst_a_token}"}
    ticket_res = await client.post("/api/auth/ws-ticket", headers=headers)
    assert ticket_res.status_code == 200
    ticket_data = ticket_res.json()
    ticket = ticket_data["ticket"]
    assert ticket_data["expires_in"] > 0
    assert ticket != analyst_a_token

    # 3. Expired ticket must be rejected
    exp_ticket, _ = ws_tickets.issue_ws_ticket(
        user_id=analyst_a.id,
        username=analyst_a.username,
        role="analyst",
        org_id=org_a.id,
        ttl_seconds=5,
    )
    ws_tickets._TICKETS[exp_ticket]["expires_at"] -= 100.0
    assert ws_tickets.consume_ws_ticket(exp_ticket) is None

    # 4. Valid single-use ticket connects via Sec-WebSocket-Protocol ['ticket', ticket]
    #    and isolates cross-tenant broadcasts; reusing the ticket is rejected.
    with TestClient(fastapi_app) as test_client:
        with test_client.websocket_connect("/ws/events", subprotocols=["ticket", ticket]) as ws_a:
            assert len(connected_clients) == 1
            assert list(connected_clients.values())[0] == org_a.id

            await broadcast_event({"event": "ORG_B_SECRET"}, org_id=org_b.id)
            await broadcast_event({"event": "ORG_A_TICKET_OK"}, org_id=org_a.id)

            msg = ws_a.receive_json()
            if msg.get("event") is None:
                msg = ws_a.receive_json()
            assert msg.get("event") == "ORG_A_TICKET_OK"

        # Reusing the same single-use ticket must be rejected
        with pytest.raises(Exception):
            with test_client.websocket_connect("/ws/events", subprotocols=["ticket", ticket]):
                pass

        # Invalid ticket must be rejected
        with pytest.raises(Exception):
            with test_client.websocket_connect("/ws/events", subprotocols=["ticket", "invalid-ticket-xyz"]):
                pass


@pytest.mark.asyncio
async def test_event_ingestion_broadcasts_live_event_and_alert_updated(
    client: AsyncClient, analyst_a_token, org_a
):
    from app.utils import ws_tickets

    ws_tickets.clear_ws_tickets()
    connected_clients.clear()

    headers = {"Authorization": f"Bearer {analyst_a_token}"}
    ticket_res = await client.post("/api/auth/ws-ticket", headers=headers)
    assert ticket_res.status_code == 200
    ticket = ticket_res.json()["ticket"]

    with TestClient(fastapi_app) as test_client:
        with test_client.websocket_connect("/ws/events", subprotocols=["ticket", ticket]) as ws_a:
            # Consume initial frame if any, then ingest a High-severity event
            ingest_res = await client.post(
                "/api/events",
                json={
                    "source_ip": "198.51.100.44",
                    "destination_ip": "10.0.0.15",
                    "event_type": "privilege_escalation",
                    "severity": "High",
                    "label": "Privilege Escalation",
                    "bytes_transferred": 1024,
                },
                headers=headers,
            )
            assert ingest_res.status_code == 201

            received = []
            for _ in range(5):
                frame = ws_a.receive_json()
                received.append(frame)
                if any(f.get("event_stream_type") == "live_event" for f in received) and any(
                    f.get("type") == "ALERT_UPDATED" for f in received
                ):
                    break

            live_frames = [f for f in received if f.get("event_stream_type") == "live_event"]
            alert_frames = [f for f in received if f.get("type") == "ALERT_UPDATED"]
            assert len(live_frames) >= 1
            assert live_frames[0]["is_synthetic"] is False
            assert live_frames[0]["source_ip"] == "198.51.100.44"
            assert len(alert_frames) >= 1
