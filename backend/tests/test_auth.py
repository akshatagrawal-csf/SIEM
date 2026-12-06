# Authentication and Authorization Test Suite

import pytest
import json
from starlette.testclient import TestClient
from app.main import app
from app.database import async_session
from app.models import OrganizationMembership


# ---------- Protected REST Endpoint Tests ----------

@pytest.mark.asyncio
async def test_events_endpoint_unauthenticated(client):
    """Accessing protected /api/events without token should return 401 or 403."""
    resp = await client.get("/api/events")
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_events_endpoint_authenticated(auth_client):
    """Authenticated request should succeed and return events list."""
    resp = await auth_client.get("/api/events")
    assert resp.status_code == 200
    data = resp.json()
    assert "events" in data
    assert isinstance(data["events"], list)


# ---------- Public Registration Tests ----------

@pytest.mark.asyncio
async def test_register_success(client):
    """Public registration creates user, organization, and admin membership."""
    resp = await client.post(
        "/api/auth/register",
        json={
            "username": "new_admin_user",
            "password": "SecurePassword123!",
            "org_name": "New Enterprise Org",
            "org_slug": "new-enterprise-org",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["username"] == "new_admin_user"
    assert data["role"] == "admin"


@pytest.mark.asyncio
async def test_register_duplicate_username(client):
    """Registering with an existing username should return 409 Conflict."""
    payload = {
        "username": "dup_user",
        "password": "Password123!",
        "org_name": "Org One",
        "org_slug": "org-one",
    }
    resp1 = await client.post("/api/auth/register", json=payload)
    assert resp1.status_code == 201

    payload_dup = {
        "username": "dup_user",
        "password": "Password123!",
        "org_name": "Org Two",
        "org_slug": "org-two",
    }
    resp2 = await client.post("/api/auth/register", json=payload_dup)
    assert resp2.status_code == 409


@pytest.mark.asyncio
async def test_register_join_existing_org_slug_gets_viewer_role(client):
    """Multiple users can register under the same org_slug; joiners get read-only 'viewer' role."""
    payload1 = {
        "username": "user1_unique",
        "password": "Password123!",
        "org_name": "Org Unique 1",
        "org_slug": "shared-slug",
    }
    resp1 = await client.post("/api/auth/register", json=payload1)
    assert resp1.status_code == 201
    assert resp1.json()["role"] == "admin"

    payload2 = {
        "username": "user2_unique",
        "password": "Password123!",
        "role": "admin",
        "org_name": "Org Unique 2",
        "org_slug": "shared-slug",
    }
    resp2 = await client.post("/api/auth/register", json=payload2)
    assert resp2.status_code == 201
    assert resp2.json()["role"] == "viewer"

    login1 = await client.post("/api/auth/login", json={"username": "user1_unique", "password": "Password123!"})
    login2 = await client.post("/api/auth/login", json={"username": "user2_unique", "password": "Password123!"})
    assert login1.status_code == 200 and login2.status_code == 200
    assert login1.json()["org_id"] == login2.json()["org_id"]
    assert login2.json()["role"] == "viewer"


@pytest.mark.asyncio
async def test_register_missing_org_name(client):
    """Omitting org_name in registration should fail validation with 422."""
    resp = await client.post(
        "/api/auth/register",
        json={
            "username": "incomplete_user1",
            "password": "Password123!",
            "org_slug": "incomplete-slug-1",
        },
    )
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_register_missing_org_slug(client):
    """Omitting org_slug in registration should fail validation with 422."""
    resp = await client.post(
        "/api/auth/register",
        json={
            "username": "incomplete_user2",
            "password": "Password123!",
            "org_name": "Incomplete Org Name",
        },
    )
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_register_legacy_role_ignored(client):
    """Legacy client providing role='analyst' must be IGNORED; membership role is still 'admin'."""
    resp = await client.post(
        "/api/auth/register",
        json={
            "username": "legacy_client_user",
            "password": "Password123!",
            "role": "analyst",
            "org_name": "Legacy Corp",
            "org_slug": "legacy-corp",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["role"] == "admin"

    # Authenticate and confirm token claims
    login_resp = await client.post(
        "/api/auth/login",
        json={"username": "legacy_client_user", "password": "Password123!"},
    )
    assert login_resp.status_code == 200
    token_data = login_resp.json()
    assert token_data["role"] == "admin"
    assert isinstance(token_data["org_id"], int)


@pytest.mark.asyncio
async def test_login_multiple_memberships_returns_400(client, analyst_a, org_b):
    """Users belonging to multiple organizations should be rejected with 400 requiring org selection."""
    async with async_session() as session:
        async with session.begin():
            extra_membership = OrganizationMembership(
                user_id=analyst_a.id,
                org_id=org_b.id,
                role="analyst",
            )
            session.add(extra_membership)

    resp = await client.post(
        "/api/auth/login",
        json={"username": analyst_a.username, "password": "AnalystPass123!"},
    )
    assert resp.status_code == 400
    assert "multiple organizations" in resp.json()["detail"].lower()


# ---------- WebSocket Authentication Tests ----------

def test_websocket_authenticated_success(analyst_token):
    """Connect to WebSocket with valid token via Authorization header using TestClient."""
    with TestClient(app) as test_client:
        with test_client.websocket_connect(
            "/ws/events",
            headers={"Authorization": f"Bearer {analyst_token}"},
        ) as ws:
            data = ws.receive_json()
            assert isinstance(data, dict)


def test_websocket_missing_token():
    """WebSocket connection without token should be rejected."""
    with TestClient(app) as test_client:
        with pytest.raises(Exception):
            with test_client.websocket_connect("/ws/events"):
                pass


@pytest.mark.asyncio
async def test_auth_me_returns_authenticated_user_and_rejects_bad_tokens(
    client, admin_a, admin_auth_headers, analyst_a, admin_b, admin_b_headers, org_a, org_b
):
    from datetime import timedelta
    from app.auth import create_access_token

    # Valid admin token returns DB record + org context
    res = await client.get("/api/auth/me", headers=admin_auth_headers)
    assert res.status_code == 200
    body = res.json()
    assert body["id"] == admin_a.id
    assert body["username"] == admin_a.username
    assert body["role"] == "admin"
    assert body["org_id"] == org_a.id
    assert body["org_name"] == org_a.name
    assert body["org_slug"] == org_a.slug

    # Different user sees their own identity & org
    res_b = await client.get("/api/auth/me", headers=admin_b_headers)
    assert res_b.status_code == 200
    assert res_b.json()["id"] == admin_b.id
    assert res_b.json()["username"] == admin_b.username
    assert res_b.json()["org_id"] == org_b.id

    # Missing / invalid / expired tokens are rejected
    assert (await client.get("/api/auth/me")).status_code in (401, 403)
    assert (
        await client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    ).status_code == 401

    expired_token = create_access_token(
        data={
            "sub": analyst_a.username,
            "role": "analyst",
            "user_id": analyst_a.id,
            "org_id": org_a.id,
        },
        expires_delta=timedelta(minutes=-5),
    )
    assert (
        await client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"})
    ).status_code == 401


@pytest.mark.asyncio
async def test_org_scoped_user_listing_and_alert_assignment(
    client, admin_a, admin_auth_headers, analyst_a, analyst_a_token, admin_b
):
    analyst_headers = {"Authorization": f"Bearer {analyst_a_token}"}

    # Org A user listing includes only Org A users (never Org B)
    users_res = await client.get("/api/auth/users", headers=analyst_headers)
    assert users_res.status_code == 200
    org_a_usernames = {u["username"] for u in users_res.json()}
    assert admin_a.username in org_a_usernames
    assert analyst_a.username in org_a_usernames
    assert admin_b.username not in org_a_usernames

    # Create alert in Org A
    create_res = await client.post(
        "/api/alerts",
        json={"title": "Phase 4B Assignment Test", "severity": "High", "priority": "P2"},
        headers=admin_auth_headers,
    )
    assert create_res.status_code == 201
    alert_id = create_res.json()["id"]

    # Assign to same-org analyst succeeds
    assign_ok = await client.post(
        f"/api/alerts/{alert_id}/assign",
        json={"user_id": analyst_a.id},
        headers=admin_auth_headers,
    )
    assert assign_ok.status_code == 200
    assert assign_ok.json()["assigned_to"] == analyst_a.id

    # Cross-org assignment is rejected
    assign_cross = await client.post(
        f"/api/alerts/{alert_id}/assign",
        json={"user_id": admin_b.id},
        headers=admin_auth_headers,
    )
    assert assign_cross.status_code == 404


@pytest.mark.asyncio
async def test_registration_and_event_timestamps_are_utc_naive_for_asyncpg(client):
    """
    PostgreSQL asyncpg rejects offset-aware datetimes for TIMESTAMP WITHOUT TIME ZONE
    columns. Verify registration, /me, and event ingestion bind only naive UTC datetimes.
    """
    from datetime import datetime, timedelta, timezone
    from sqlalchemy import event, select
    import app.database as app_db
    from app.models import User, Organization, OrganizationMembership, SecurityEvent
    from app.models.alert import Alert
    from app.utils.rate_limit import auth_rate_limiter
    from app.utils.time_utils import utc_now, to_utc_naive

    auth_rate_limiter._buckets.clear()

    assert utc_now().tzinfo is None
    ist = timezone(timedelta(hours=5, minutes=30))
    assert to_utc_naive(datetime(2026, 12, 5, 19, 30, tzinfo=ist)) == datetime(2026, 12, 5, 14, 0)

    def _reject_aware_datetimes(conn, cursor, statement, parameters, context, executemany):
        params = parameters if isinstance(parameters, (list, tuple)) else [parameters]
        for p in params:
            vals = p.values() if isinstance(p, dict) else (p if isinstance(p, (list, tuple)) else [p])
            for v in vals:
                if isinstance(v, datetime) and v.tzinfo is not None:
                    raise AssertionError(
                        f"Offset-aware datetime {v!r} passed to TIMESTAMP WITHOUT TIME ZONE SQL: {statement}"
                    )

    event.listen(app_db.engine.sync_engine, "before_cursor_execute", _reject_aware_datetimes)
    try:
        reg = await client.post(
            "/api/auth/register",
            json={
                "username": "neon_pg_user",
                "password": "StrongPassword123!",
                "org_name": "Neon PG Org",
                "org_slug": "neon-pg-org",
            },
        )
        assert reg.status_code == 201

        login = await client.post(
            "/api/auth/login",
            json={"username": "neon_pg_user", "password": "StrongPassword123!"},
        )
        assert login.status_code == 200
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

        me = await client.get("/api/auth/me", headers=headers)
        assert me.status_code == 200

        ev = await client.post(
            "/api/events",
            json={
                "timestamp": "2026-12-05T14:00:00Z",
                "source_ip": "198.51.100.88",
                "event_type": "privilege_escalation",
                "severity": "High",
                "label": "Privilege Escalation",
            },
            headers=headers,
        )
        assert ev.status_code == 201
    finally:
        event.remove(app_db.engine.sync_engine, "before_cursor_execute", _reject_aware_datetimes)

    async with app_db.async_session() as session:
        user = await session.scalar(select(User).where(User.username == "neon_pg_user"))
        org = await session.scalar(select(Organization).where(Organization.slug == "neon-pg-org"))
        mem = await session.scalar(
            select(OrganizationMembership).where(OrganizationMembership.user_id == user.id)
        )
        sec_ev = await session.scalar(
            select(SecurityEvent).where(SecurityEvent.org_id == org.id)
        )
        alert = await session.scalar(select(Alert).where(Alert.org_id == org.id))

        assert user.created_at.tzinfo is None
        assert org.created_at.tzinfo is None
        assert org.updated_at.tzinfo is None
        assert mem.joined_at.tzinfo is None
        assert sec_ev.timestamp.tzinfo is None
        assert sec_ev.created_at.tzinfo is None
        assert alert.created_at.tzinfo is None
        assert alert.updated_at.tzinfo is None


@pytest.mark.asyncio
async def test_viewer_rbac_read_only_and_admin_role_management(client):
    """Viewer can read dashboards/alerts/events but cannot mutate, ingest, or manage users; admin can assign roles."""
    # 1. Admin creates Org A
    reg_admin = await client.post(
        "/api/auth/register",
        json={
            "username": "rbac_admin_a",
            "password": "Password123!",
            "org_name": "RBAC Org A",
            "org_slug": "rbac-org-a",
        },
    )
    assert reg_admin.status_code == 201
    admin_login = await client.post(
        "/api/auth/login",
        json={"username": "rbac_admin_a", "password": "Password123!"},
    )
    admin_token = admin_login.json()["access_token"]
    admin_id = admin_login.json()["user_id"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 2. Second user joins Org A via same org_slug -> gets viewer role
    reg_viewer = await client.post(
        "/api/auth/register",
        json={
            "username": "rbac_viewer_a",
            "password": "Password123!",
            "role": "admin",
            "org_name": "RBAC Org A",
            "org_slug": "rbac-org-a",
        },
    )
    assert reg_viewer.status_code == 201
    assert reg_viewer.json()["role"] == "viewer"
    viewer_id = reg_viewer.json()["id"]

    viewer_login = await client.post(
        "/api/auth/login",
        json={"username": "rbac_viewer_a", "password": "Password123!"},
    )
    viewer_headers = {"Authorization": f"Bearer {viewer_login.json()['access_token']}"}

    # 3. Viewer can access read-only GET endpoints
    for path in ["/api/alerts", "/api/events", "/api/risk-scores", "/api/rules", "/api/attack-chains"]:
        r = await client.get(path, headers=viewer_headers)
        assert r.status_code == 200, f"Viewer blocked from {path}: {r.status_code}"

    # 4. Viewer is forbidden from mutating endpoints and event ingestion
    assert (await client.post("/api/events", json={
        "timestamp": "2026-12-06T10:00:00Z",
        "source_ip": "10.0.0.5",
        "event_type": "login_failure",
        "severity": "High",
        "label": "Test",
    }, headers=viewer_headers)).status_code == 403
    assert (await client.post("/api/auth/users", json={
        "username": "unauthorized_user",
        "password": "Password123!",
        "role": "analyst",
    }, headers=viewer_headers)).status_code == 403
    assert (await client.patch(f"/api/auth/users/{viewer_id}/role", json={"role": "admin"}, headers=viewer_headers)).status_code == 403
    assert (await client.get("/api/reports/audit?report_type=security&format=csv", headers=viewer_headers)).status_code == 403

    # 5. Admin cannot demote sole admin
    sole_demote = await client.patch(
        f"/api/auth/users/{admin_id}/role",
        json={"role": "analyst"},
        headers=admin_headers,
    )
    assert sole_demote.status_code == 400

    # 6. Admin promotes viewer -> analyst and creates a new viewer directly
    promote = await client.patch(
        f"/api/auth/users/{viewer_id}/role",
        json={"role": "analyst"},
        headers=admin_headers,
    )
    assert promote.status_code == 200
    assert promote.json()["role"] == "analyst"

    created = await client.post(
        "/api/auth/users",
        json={"username": "rbac_analyst_created", "password": "Password123!", "role": "viewer"},
        headers=admin_headers,
    )
    assert created.status_code == 201
    assert created.json()["role"] == "viewer"

    # 7. Cross-tenant isolation: Org B admin cannot modify Org A user's role
    await client.post(
        "/api/auth/register",
        json={
            "username": "rbac_admin_b",
            "password": "Password123!",
            "org_name": "RBAC Org B",
            "org_slug": "rbac-org-b",
        },
    )
    admin_b_login = await client.post(
        "/api/auth/login",
        json={"username": "rbac_admin_b", "password": "Password123!"},
    )
    admin_b_headers = {"Authorization": f"Bearer {admin_b_login.json()['access_token']}"}
    cross_tenant = await client.patch(
        f"/api/auth/users/{viewer_id}/role",
        json={"role": "admin"},
        headers=admin_b_headers,
    )
    assert cross_tenant.status_code == 404
