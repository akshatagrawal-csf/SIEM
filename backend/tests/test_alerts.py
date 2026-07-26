import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_get_alerts(client: AsyncClient, token_headers):
    response = await client.get("/api/alerts", headers=token_headers)
    assert response.status_code == 200
    data = response.json()
    assert "alerts" in data
    assert "total" in data

@pytest.mark.asyncio
async def test_create_alert(client: AsyncClient, token_headers):
    payload = {
        "title": "Test Alert",
        "description": "This is a test alert",
        "severity": "High",
        "priority": "P2"
    }
    response = await client.post("/api/alerts", json=payload, headers=token_headers)
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == payload["title"]
    assert data["severity"] == payload["severity"]
    assert data["status"] == "new"

@pytest.mark.asyncio
async def test_update_alert_status(client: AsyncClient, token_headers):
    # Setup
    payload = {"title": "Update Me", "severity": "Medium", "priority": "P3"}
    resp = await client.post("/api/alerts", json=payload, headers=token_headers)
    alert_id = resp.json()["id"]

    # Test update
    update_resp = await client.patch(f"/api/alerts/{alert_id}", json={"status": "acknowledged"}, headers=token_headers)
    assert update_resp.status_code == 200
    assert update_resp.json()["status"] == "acknowledged"

@pytest.mark.asyncio
async def test_add_comment(client: AsyncClient, token_headers):
    # Setup
    payload = {"title": "Comment Me", "severity": "Low", "priority": "P4"}
    resp = await client.post("/api/alerts", json=payload, headers=token_headers)
    alert_id = resp.json()["id"]

    # Add comment
    comment_payload = {"content": "Test comment content"}
    c_resp = await client.post(f"/api/alerts/{alert_id}/comments", json=comment_payload, headers=token_headers)
    assert c_resp.status_code == 201
    assert c_resp.json()["content"] == comment_payload["content"]

    # Verify comment in detail
    detail_resp = await client.get(f"/api/alerts/{alert_id}", headers=token_headers)
    assert detail_resp.status_code == 200
    comments = detail_resp.json().get("comments", [])
    assert len(comments) > 0
    assert comments[0]["content"] == comment_payload["content"]

@pytest.mark.asyncio
async def test_alert_history_logged(client: AsyncClient, token_headers):
    # Setup
    payload = {"title": "History Check", "severity": "Medium", "priority": "P3"}
    resp = await client.post("/api/alerts", json=payload, headers=token_headers)
    alert_id = resp.json()["id"]

    await client.patch(f"/api/alerts/{alert_id}", json={"status": "resolved"}, headers=token_headers)

    # Check history
    hist_resp = await client.get(f"/api/alerts/{alert_id}/history", headers=token_headers)
    assert hist_resp.status_code == 200
    history = hist_resp.json()
    assert len(history) >= 2 # created, status_changed
    actions = [h["action"] for h in history]
    assert "created" in actions
    assert "status_changed" in actions
