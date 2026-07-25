# Authentication and Authorization Test Suite

import pytest
import json
import websockets

# ---------- Protected REST endpoint tests ----------

@pytest.mark.asyncio
async def test_events_endpoint_unauthenticated(client):
    """Accessing protected /api/events without token should return 401."""
    resp = await client.get("/api/events")
    assert resp.status_code == 401

@pytest.mark.asyncio
async def test_events_endpoint_authenticated(auth_client):
    """Authenticated request should succeed and return events list."""
    resp = await auth_client.get("/api/events")
    assert resp.status_code == 200
    data = resp.json()
    assert "events" in data
    assert isinstance(data["events"], list)

@pytest.mark.asyncio
async def test_register_requires_admin(analyst_token, client):
    """Analyst token trying to register a new user should be forbidden (403)."""
    headers = {"Authorization": f"Bearer {analyst_token}"}
    resp = await client.post(
        "/api/auth/register",
        json={"username": "new_user", "password": "Pass123!", "role": "analyst"},
        headers=headers,
    )
    assert resp.status_code == 403

# ---------- WebSocket authentication tests ----------

@pytest.mark.asyncio
async def test_websocket_authenticated_success(analyst_token):
    """Connect to WebSocket with valid token and receive at least one event."""
    ws_url = f"ws://localhost:8000/ws/events?token={analyst_token}"
    async with websockets.connect(ws_url) as ws:
        msg = await ws.recv()
        event = json.loads(msg)
        assert isinstance(event, dict)
        await ws.close()

@pytest.mark.asyncio
async def test_websocket_missing_token():
    """WebSocket connection without token should be rejected with policy violation."""
    ws_url = "ws://localhost:8000/ws/events"
    try:
        async with websockets.connect(ws_url) as ws:
            await ws.recv()
    except websockets.exceptions.InvalidStatusCode as e:
        # Expect FastAPI to reject connection; status code may vary
        assert e.status_code in (403, 400, 401)
    except Exception as e:
        from websockets.exceptions import ConnectionClosedError
        assert isinstance(e, ConnectionClosedError)
