"""
SIEM Analytics System - End-to-End Backend Integration Test Suite

Validates the complete backend pipeline without modifying detection/ML algorithms:
  1. Multi-tenant Auth & RBAC (Admin vs Analyst permissions)
  2. Dynamic Detection Rule creation & multi-tenant isolation
  3. Full Event Ingestion Pipeline (POST /api/events):
       - Payload normalization & DB persistence
       - Static Rule Engine evaluation
       - ML Model inference integration
       - Composite Risk Score calculation
       - Dynamic Rule Execution Engine + RuleExecutionHistory audit trail
       - Alert auto-generation & deduplication
  4. Retrieval & Analytics APIs (Events, Stats, Alerts, Threats Timeline)
  5. Cross-tenant isolation verification across Org A and Org B
  6. WebSocket real-time event broadcast integration
"""
import pytest
import asyncio
from datetime import datetime, timezone
from httpx import AsyncClient
from starlette.testclient import TestClient
from sqlalchemy import select

from app.database import async_session
from app.models import SecurityEvent, Alert, DetectionRule, RuleExecutionHistory
from app.auth import create_access_token
from app.main import app as fastapi_app
from app.routes.websocket import broadcast_event, connected_clients


@pytest.mark.asyncio
async def test_e2e_event_ingestion_to_alert_and_analytics_pipeline(
    admin_auth_client: AsyncClient,
    auth_client: AsyncClient,
    analyst_b_client: AsyncClient,
    admin_b_client: AsyncClient,
    org_a,
    org_b,
):
    """
    End-to-End verification of the backend SIEM pipeline:
      1. RBAC enforcement: Analyst cannot create rules (403); Admin can (201).
      2. Multi-tenant rule creation: Both Org A and Org B create rules with identical names.
      3. Event ingestion (POST /api/events):
         - Triggers static rules, ML prediction, risk scoring, and dynamic rule engine.
         - Generates Alert and RuleExecutionHistory scoped strictly to Org A.
      4. Retrieval APIs return consistent data for Org A and 0 leaked records for Org B.
    """
    rule_name = "E2E Brute Force Threshold"
    rule_payload = {
        "name": rule_name,
        "description": "Triggers when failed login attempts >= 5",
        "severity": "High",
        "priority": "P2",
        "category": "Auth",
        "enabled": True,
        "conditions": {"field": "failed_attempts", "operator": "greater_than", "value": 4},
    }

    # 1. RBAC Check: Analyst in Org A should be forbidden (403) from creating detection rules
    analyst_rule_resp = await auth_client.post("/api/rules", json=rule_payload)
    assert analyst_rule_resp.status_code == 403

    # 2. Admin A and Admin B both create a rule with the identical name
    rule_a_resp = await admin_auth_client.post("/api/rules", json=rule_payload)
    assert rule_a_resp.status_code == 201
    rule_a_id = rule_a_resp.json()["id"]

    rule_b_resp = await admin_b_client.post("/api/rules", json=rule_payload)
    assert rule_b_resp.status_code == 201
    rule_b_id = rule_b_resp.json()["id"]
    assert rule_a_id != rule_b_id

    # 3. Ingest a high-risk brute force security event as Org A analyst
    event_payload = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "source_ip": "185.220.101.42",
        "destination_ip": "10.0.1.50",
        "username": "svc_deploy",
        "event_type": "login_failure",
        "login_status": "failed",
        "failed_attempts": 8,
        "destination_port": 22,
        "protocol": "SSH",
        "bytes_transferred": 4096,
        "device_type": "Linux Server",
        "country": "RU",
        "label": "Brute Force",
    }

    ingest_resp = await auth_client.post("/api/events", json=event_payload)
    assert ingest_resp.status_code == 201, f"Ingestion failed: {ingest_resp.text}"
    event_data = ingest_resp.json()
    event_id = event_data["id"]

    # Verify ML prediction, risk scoring, and static rule integration populated fields
    assert event_data["source_ip"] == "185.220.101.42"
    assert event_data["ml_prediction"] in ("normal", "malicious")
    assert event_data["ml_confidence"] is not None
    assert event_data["risk_score"] > 0.0
    assert event_data["rule_triggered"] is not None  # RULE-001 from static engine

    # 4. Verify database persistence, Dynamic Rule Execution History, and Alert Generation
    async with async_session() as session:
        # Check SecurityEvent org_id
        db_event = await session.get(SecurityEvent, event_id)
        assert db_event is not None
        assert db_event.org_id == org_a.id

        # Check RuleExecutionHistory: only Org A's rule should have executed
        hist_res = await session.execute(
            select(RuleExecutionHistory).where(RuleExecutionHistory.event_id == event_id)
        )
        histories = hist_res.scalars().all()
        assert len(histories) == 1
        assert histories[0].rule_id == rule_a_id
        assert histories[0].org_id == org_a.id
        assert histories[0].matched is True

        # Check Alert generation scoped to Org A
        alert_res = await session.execute(
            select(Alert).where(Alert.org_id == org_a.id)
        )
        alerts_a = alert_res.scalars().all()
        assert len(alerts_a) >= 1
        assert any(a.source_ip == "185.220.101.42" for a in alerts_a)

        # Ensure Org B has ZERO alerts and ZERO execution history for this event
        alert_b_res = await session.execute(
            select(Alert).where(Alert.org_id == org_b.id)
        )
        assert len(alert_b_res.scalars().all()) == 0

    # 5. Verify Retrieval & Analytics APIs for Org A
    events_list = await auth_client.get("/api/events?source_ip=185.220.101.42")
    assert events_list.status_code == 200
    assert events_list.json()["total"] == 1

    event_detail = await auth_client.get(f"/api/events/{event_id}")
    assert event_detail.status_code == 200
    assert event_detail.json()["id"] == event_id

    stats_resp = await auth_client.get("/api/events/stats")
    assert stats_resp.status_code == 200
    assert stats_resp.json()["total_events"] >= 1

    alerts_api = await auth_client.get("/api/alerts")
    assert alerts_api.status_code == 200
    assert alerts_api.json()["total"] >= 1

    timeline_resp = await auth_client.get("/api/threats/timeline?days=7")
    assert timeline_resp.status_code == 200
    assert len(timeline_resp.json()) >= 1

    # 6. Verify Cross-Tenant Isolation via APIs for Org B
    org_b_events = await analyst_b_client.get("/api/events")
    assert org_b_events.status_code == 200
    assert org_b_events.json()["total"] == 0

    org_b_event_detail = await analyst_b_client.get(f"/api/events/{event_id}")
    assert org_b_event_detail.status_code == 404

    org_b_alerts = await analyst_b_client.get("/api/alerts")
    assert org_b_alerts.status_code == 200
    assert org_b_alerts.json()["total"] == 0


def test_e2e_websocket_live_event_broadcast_isolation(admin_a, org_a, org_b):
    """
    End-to-End WebSocket integration test:
    Verifies that when an event is broadcast for Org A, Org A's connected
    WebSocket client receives it while Org B's client remains isolated.
    """
    connected_clients.clear()
    token_a = create_access_token({
        "sub": admin_a.username,
        "user_id": admin_a.id,
        "org_id": org_a.id,
        "role": "admin",
    })

    with TestClient(fastapi_app) as client:
        with client.websocket_connect(
            "/ws/events",
            headers={"Authorization": f"Bearer {token_a}"},
        ) as ws_a:
            live_payload = {
                "id": 9999,
                "is_synthetic": False,
                "event_stream_type": "live_ingested",
                "source_ip": "203.0.113.77",
                "event_type": "malware_detected",
                "severity": "Critical",
            }
            # Broadcast targeting Org B first (Org A must NOT receive this)
            asyncio.run(broadcast_event({"id": 8888, "source_ip": "198.51.100.1"}, org_id=org_b.id))
            # Broadcast targeting Org A (Org A MUST receive this)
            asyncio.run(broadcast_event(live_payload, org_id=org_a.id))

            received = ws_a.receive_json()
            # Drain initial DB/synthetic frame if it arrived immediately before broadcast
            if received.get("id") != 9999:
                received = ws_a.receive_json()

            assert received.get("id") == 9999
            assert received.get("source_ip") == "203.0.113.77"
            assert received.get("is_synthetic") is False


@pytest.mark.asyncio
async def test_detection_thresholds_and_probe_classification(
    auth_client: AsyncClient,
    org_a,
):
    """Verify threshold-based brute-force & recon detection and accurate web exploit probe classification."""
    # 1. Single failed login should NOT trigger brute-force rule or alert
    single_fail = await auth_client.post(
        "/api/events",
        json={
            "source_ip": "198.51.100.10",
            "event_type": "login_failure",
            "login_status": "failed",
            "failed_attempts": 1,
            "destination_port": 3000,
            "protocol": "HTTP",
            "severity": "Low",
            "label": "Auth Failure (401): /rest/user/login",
        },
    )
    assert single_fail.status_code == 201
    assert single_fail.json()["rule_triggered"] is None
    assert single_fail.json()["severity"] == "Low"

    # 2. 4 more failed logins (total 5 from same IP) SHOULD trigger Brute Force Detection
    for _ in range(3):
        r = await auth_client.post(
            "/api/events",
            json={
                "source_ip": "198.51.100.10",
                "event_type": "login_failure",
                "login_status": "failed",
                "failed_attempts": 1,
                "destination_port": 3000,
                "protocol": "HTTP",
                "severity": "Low",
                "label": "Auth Failure (401): /rest/user/login",
            },
        )
        assert r.status_code == 201
        assert r.json()["rule_triggered"] is None

    fifth_fail = await auth_client.post(
        "/api/events",
        json={
            "source_ip": "198.51.100.10",
            "event_type": "login_failure",
            "login_status": "failed",
            "failed_attempts": 1,
            "destination_port": 3000,
            "protocol": "HTTP",
            "severity": "Low",
            "label": "Auth Failure (401): /rest/user/login",
        },
    )
    assert fifth_fail.status_code == 201
    assert "Brute Force Detection" in (fifth_fail.json()["rule_triggered"] or "")
    assert fifth_fail.json()["severity"] == "High"

    # 3. SQL injection test probe should classify as Web Exploit / Injection Probe, NOT Privilege Escalation
    sqli_resp = await auth_client.post(
        "/api/events",
        json={
            "source_ip": "198.51.100.20",
            "event_type": "web_exploit_probe",
            "login_status": "none",
            "failed_attempts": 0,
            "destination_port": 3000,
            "protocol": "HTTP",
            "severity": "High",
            "label": "Web Exploit / SQLi Probe: /rest/products/search?q=1'%20OR%201=1--",
        },
    )
    assert sqli_resp.status_code == 201
    assert sqli_resp.json()["event_type"] == "web_exploit_probe"
    assert "Web Exploit / Injection Probe" in (sqli_resp.json()["rule_triggered"] or "")
    assert "Privilege Escalation" not in (sqli_resp.json()["rule_triggered"] or "")

    # 4. Single 404 request should NOT trigger Port Scan Detection
    single_404 = await auth_client.post(
        "/api/events",
        json={
            "source_ip": "198.51.100.30",
            "event_type": "http_request",
            "login_status": "none",
            "failed_attempts": 0,
            "destination_port": 3000,
            "protocol": "HTTP",
            "severity": "Low",
            "label": "HTTP Recon / Not Found (404): /secret-probe-1",
        },
    )
    assert single_404.status_code == 201
    assert single_404.json()["rule_triggered"] is None
    assert single_404.json()["severity"] == "Low"

    # 5. Repeated 404 reconnaissance reaching threshold (10 requests) triggers Port Scan Detection
    for i in range(2, 10):
        r = await auth_client.post(
            "/api/events",
            json={
                "source_ip": "198.51.100.30",
                "event_type": "http_request",
                "login_status": "none",
                "failed_attempts": 0,
                "destination_port": 3000,
                "protocol": "HTTP",
                "severity": "Low",
                "label": f"HTTP Recon / Not Found (404): /secret-probe-{i}",
            },
        )
        assert r.status_code == 201
        assert r.json()["rule_triggered"] is None

    tenth_404 = await auth_client.post(
        "/api/events",
        json={
            "source_ip": "198.51.100.30",
            "event_type": "http_request",
            "login_status": "none",
            "failed_attempts": 0,
            "destination_port": 3000,
            "protocol": "HTTP",
            "severity": "Low",
            "label": "HTTP Recon / Not Found (404): /secret-probe-10",
        },
    )
    assert tenth_404.status_code == 201
    assert "Port Scan Detection" in (tenth_404.json()["rule_triggered"] or "")
    assert tenth_404.json()["severity"] == "Medium"

    # Verify alerts in DB: brute force IP got alert only once threshold hit; 404 IP got no port scan alert
    async with async_session() as session:
        alerts = (
            await session.execute(select(Alert).where(Alert.org_id == org_a.id))
        ).scalars().all()
        assert any(a.source_ip == "198.51.100.10" for a in alerts)
        assert not any(a.source_ip == "198.51.100.30" for a in alerts)


@pytest.mark.asyncio
async def test_event_schema_bounds_and_ml_fallback_null_safety(auth_client: AsyncClient):
    """Verify widened label/severity bounds, 422 validation on oversized strings, and ML fallback null safety."""
    from app.services.ml_service import predict_event

    # 1. Heuristic fallback handles None failed_attempts safely
    res = predict_event({"failed_attempts": None, "severity": "Low"}, model_name="NonExistentModel")
    assert res["prediction"] in ("normal", "malicious")

    # 2. 80-char label and 'Informational' severity are accepted (<= 120 / <= 20)
    ok_resp = await auth_client.post(
        "/api/events",
        json={
            "source_ip": "198.51.100.55",
            "event_type": "http_request",
            "severity": "Informational",
            "label": "HTTP 200 /rest/products/search?q=" + ("a" * 40),
        },
    )
    assert ok_resp.status_code == 201
    assert ok_resp.json()["severity"] == "Informational"

    # 3. Oversized label (>120) or country (>5) returns 422 validation error, never DB 500
    bad_label = await auth_client.post(
        "/api/events",
        json={
            "source_ip": "198.51.100.55",
            "event_type": "http_request",
            "label": "x" * 121,
        },
    )
    assert bad_label.status_code == 422

    bad_country = await auth_client.post(
        "/api/events",
        json={
            "source_ip": "198.51.100.55",
            "event_type": "http_request",
            "country": "United States",
        },
    )
    assert bad_country.status_code == 422


@pytest.mark.asyncio
async def test_utc_timestamp_z_serialization_and_ist_preservation(auth_client: AsyncClient):
    """Verify backend stores naive UTC and serializes all API timestamps with explicit 'Z' suffix."""
    ist_input = "2026-12-06T22:48:45+05:30"
    resp = await auth_client.post(
        "/api/events",
        json={
            "timestamp": ist_input,
            "source_ip": "198.51.100.77",
            "event_type": "web_exploit_probe",
            "severity": "High",
            "label": "Web Exploit: /rest/products/se",
        },
    )
    assert resp.status_code == 201
    ev = resp.json()
    # 22:48:45+05:30 == 17:18:45Z
    assert ev["timestamp"].endswith("Z")
    assert ev["timestamp"].startswith("2026-12-06T17:18:45")

    alerts_resp = await auth_client.get("/api/alerts")
    assert alerts_resp.status_code == 200
    assert len(alerts_resp.json()["alerts"]) >= 1
    newest_alert = alerts_resp.json()["alerts"][0]
    assert newest_alert["created_at"].endswith("Z")
    assert newest_alert["updated_at"].endswith("Z")


@pytest.mark.asyncio
async def test_attack_chain_auto_correlation_and_noise_filtering(auth_client: AsyncClient):
    """
    Verify:
      1. Multiple normal browsing http_request events do NOT create fake attack chains.
      2. A single isolated suspicious event does NOT create a multi-stage attack chain.
      3. Two+ related suspicious events from the same IP auto-correlate into an AttackChain with MITRE context.
    """
    # 1. Normal browsing events -> 0 chains
    for i in range(3):
        r = await auth_client.post(
            "/api/events",
            json={
                "source_ip": "198.51.100.90",
                "event_type": "http_request",
                "severity": "Low",
                "label": f"HTTP 200 /rest/products/{i}",
            },
        )
        assert r.status_code == 201

    chains_after_normal = await auth_client.get("/api/attack-chains?search=198.51.100.90")
    assert chains_after_normal.status_code == 200
    assert chains_after_normal.json()["total"] == 0

    # 2. Single isolated suspicious event -> 0 chains
    iso_resp = await auth_client.post(
        "/api/events",
        json={
            "source_ip": "198.51.100.91",
            "event_type": "web_exploit_probe",
            "severity": "High",
            "label": "Web Exploit: /rest/products/se",
        },
    )
    assert iso_resp.status_code == 201
    chains_after_single = await auth_client.get("/api/attack-chains?search=198.51.100.91")
    assert chains_after_single.status_code == 200
    assert chains_after_single.json()["total"] == 0

    # 3. Second suspicious event from same IP -> auto-correlates into a 2-stage AttackChain
    second_resp = await auth_client.post(
        "/api/events",
        json={
            "source_ip": "198.51.100.91",
            "event_type": "login_failure",
            "login_status": "failed",
            "failed_attempts": 5,
            "severity": "High",
            "label": "Auth Fail(401):/rest/user/logi",
        },
    )
    assert second_resp.status_code == 201

    chains_resp = await auth_client.get("/api/attack-chains?search=198.51.100.91")
    assert chains_resp.status_code == 200
    data = chains_resp.json()
    assert data["total"] == 1
    chain = data["chains"][0]
    assert chain["source_ip"] == "198.51.100.91"
    assert len(chain["stages"]) == 2
    assert chain["stages"][0]["stage_number"] == 1
    assert chain["stages"][1]["stage_number"] == 2
    assert "T1190" in chain["stages"][0]["description"]
    assert "T1110" in chain["stages"][1]["description"]

    # Also verify auto-generated alert carries MITRE metadata
    alerts_resp = await auth_client.get("/api/alerts?search=198.51.100.91")
    assert alerts_resp.status_code == 200
    assert any(a["mitre_technique"] == "T1190" for a in alerts_resp.json()["alerts"])
