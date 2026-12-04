"""
SIEM Analytics System - Detection Engineering Phase 2 Tests

Tests cover:
  1. Prevention of legacy + dynamic rule double-alerting on POST /api/events
  2. Preservation of legacy auto-alerting when no dynamic rule matches
  3. Alert deduplication & severity/priority escalation with audit history
  4. Strict tenant isolation during alert deduplication
  5. Attack correlation 4-hour rolling window splitting & single-event exclusion
  6. Repeated POST /api/attack-chains/correlate without duplicate persistence
  7. Pure read-only GET /api/attack-chains without unintended database mutations
"""
from datetime import datetime, timedelta, timezone
import pytest
from httpx import AsyncClient
from sqlalchemy import select, func

import app.database as app_db
from app.models import SecurityEvent, Alert, AlertHistory, AttackChain, AttackChainStage
from app.services.alert_engine import create_or_dedup_alert
from app.services.attack_correlation import correlate_events


# ---------------------------------------------------------------------------
# 1. Legacy & Rule-Based Double-Alert Prevention
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_ingest_event_no_double_alert_when_dynamic_rule_matches(
    admin_auth_client: AsyncClient,
    org_a,
):
    """
    When a dynamic rule matches an ingested High/Critical event, only the
    dynamic rule alert should be created (no redundant legacy alert).
    """
    rule_resp = await admin_auth_client.post("/api/rules", json={
        "name": "Phase2 Dynamic SSH Rule",
        "severity": "Critical",
        "priority": "P1",
        "enabled": True,
        "conditions": {"field": "failed_attempts", "operator": "gte", "value": 6},
        "mitre_tactic": "Credential Access",
        "mitre_technique": "T1110",
    })
    assert rule_resp.status_code == 201

    ingest_resp = await admin_auth_client.post("/api/events", json={
        "source_ip": "198.51.100.77",
        "event_type": "login_failure",
        "failed_attempts": 10,
        "severity": "High",
        "label": "Brute Force",
    })
    assert ingest_resp.status_code == 201

    async with app_db.async_session() as session:
        alerts = (
            await session.execute(select(Alert).where(Alert.org_id == org_a.id))
        ).scalars().all()
        assert len(alerts) == 1
        assert alerts[0].rule_id == rule_resp.json()["id"]
        assert alerts[0].mitre_technique == "T1110"


@pytest.mark.asyncio
async def test_ingest_event_legacy_fallback_fires_when_no_dynamic_rule_matches(
    admin_auth_client: AsyncClient,
    org_a,
):
    """
    When NO dynamic rule matches a High/Critical event, the legacy auto-alert
    fallback must still generate an alert.
    """
    # Create only an unrelated disabled rule so ensure_default_rules isn't needed
    await admin_auth_client.post("/api/rules", json={
        "name": "Unrelated Disabled Rule",
        "severity": "Low",
        "priority": "P4",
        "enabled": False,
        "conditions": {"field": "destination_port", "operator": "equals", "value": 9999},
    })

    ingest_resp = await admin_auth_client.post("/api/events", json={
        "source_ip": "198.51.100.88",
        "event_type": "system_alert",
        "severity": "Critical",
        "label": "Malware",
    })
    assert ingest_resp.status_code == 201

    async with app_db.async_session() as session:
        alerts = (
            await session.execute(select(Alert).where(Alert.org_id == org_a.id))
        ).scalars().all()
        assert len(alerts) == 1
        assert alerts[0].rule_id is None
        assert alerts[0].severity == "Critical"


# ---------------------------------------------------------------------------
# 2. Alert Deduplication, Severity Escalation & Tenant Isolation
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_alert_deduplication_escalates_severity_and_isolates_tenants(org_a, org_b):
    """
    Verify:
      - Deduplication increments dedup_count within window.
      - Higher-severity match escalates alert severity/priority and logs AlertHistory.
      - Lower-severity match does not downgrade an escalated alert.
      - Matching dedup_key in Org B creates a separate isolated alert.
    """
    async with app_db.async_session() as session:
        # 1. Initial Medium alert in Org A
        a1 = await create_or_dedup_alert(
            session=session,
            org_id=org_a.id,
            title="Repeated Auth Anomaly",
            severity="Medium",
            priority="P3",
            source="rule",
            rule_id=10,
            source_ip="203.0.113.50",
        )
        assert a1.dedup_count == 1
        assert a1.severity == "Medium"

        # 2. Higher-severity (Critical / P1) match -> escalates!
        a2 = await create_or_dedup_alert(
            session=session,
            org_id=org_a.id,
            title="Repeated Auth Anomaly",
            severity="Critical",
            priority="P1",
            source="rule",
            rule_id=10,
            source_ip="203.0.113.50",
            mitre_tactic="Credential Access",
            mitre_technique="T1110",
        )
        assert a2.id == a1.id
        assert a2.dedup_count == 2
        assert a2.severity == "Critical"
        assert a2.priority == "P1"
        assert a2.mitre_technique == "T1110"

        # 3. Lower-severity (Low) match -> must NOT downgrade from Critical
        a3 = await create_or_dedup_alert(
            session=session,
            org_id=org_a.id,
            title="Repeated Auth Anomaly",
            severity="Low",
            priority="P4",
            source="rule",
            rule_id=10,
            source_ip="203.0.113.50",
        )
        assert a3.id == a1.id
        assert a3.dedup_count == 3
        assert a3.severity == "Critical"

        # 4. Identical alert in Org B -> must NOT deduplicate into Org A's alert
        b1 = await create_or_dedup_alert(
            session=session,
            org_id=org_b.id,
            title="Repeated Auth Anomaly",
            severity="Medium",
            priority="P3",
            source="rule",
            rule_id=10,
            source_ip="203.0.113.50",
        )
        assert b1.id != a1.id
        assert b1.org_id == org_b.id
        assert b1.dedup_count == 1

        await session.commit()

        # Verify severity_escalated audit entry exists for Org A alert
        hist = (
            await session.execute(
                select(AlertHistory).where(
                    AlertHistory.alert_id == a1.id,
                    AlertHistory.action == "severity_escalated",
                )
            )
        ).scalars().all()
        assert len(hist) == 1
        assert hist[0].old_value == "Medium"
        assert hist[0].new_value == "Critical"


# ---------------------------------------------------------------------------
# 3. Correlation Engine 4-Hour Window & Single-Event Exclusion
# ---------------------------------------------------------------------------
def test_attack_correlation_four_hour_window_and_single_event_exclusion():
    """
    Verify:
      - Single suspicious event produces 0 multi-stage chains.
      - Events within 4 hours from same IP combine into 1 chain.
      - Events separated by > 4 hours split into separate chains.
    """
    # Single isolated event -> no chain
    single = [
        {"source_ip": "198.51.100.1", "label": "Port Scan", "timestamp": "2026-01-10 01:00:00", "severity": "Low"}
    ]
    assert correlate_events(single) == []

    # Two clusters from same IP separated by 4h 01m
    multi = [
        {"source_ip": "45.33.32.156", "label": "Port Scan", "timestamp": "2026-01-10 01:00:00", "severity": "Low"},
        {"source_ip": "45.33.32.156", "label": "Brute Force", "timestamp": "2026-01-10 03:30:00", "severity": "High"},
        # Gap > 4 hours -> starts new chain window
        {"source_ip": "45.33.32.156", "label": "Privilege Escalation", "timestamp": "2026-01-10 07:31:00", "severity": "Critical"},
        {"source_ip": "45.33.32.156", "label": "Data Exfiltration", "timestamp": "2026-01-10 08:00:00", "severity": "Critical"},
    ]
    chains = correlate_events(multi)
    assert len(chains) == 2
    assert len(chains[0]["stages"]) == 2
    assert chains[0]["severity"] == "High"
    assert len(chains[1]["stages"]) == 2
    assert chains[1]["severity"] == "Critical"


# ---------------------------------------------------------------------------
# 4. GET Read-Only Safety & Duplicate Chain Prevention
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_get_attack_chains_does_not_mutate_db(auth_client: AsyncClient, org_a):
    """GET /api/attack-chains on empty org must return [] without inserting fake demo chains."""
    resp = await auth_client.get("/api/attack-chains")
    assert resp.status_code == 200
    assert resp.json() == {"chains": [], "total": 0}

    async with app_db.async_session() as session:
        chain_cnt = await session.scalar(select(func.count(AttackChain.id)).where(AttackChain.org_id == org_a.id))
        stage_cnt = await session.scalar(select(func.count(AttackChainStage.id)).where(AttackChainStage.org_id == org_a.id))
        assert chain_cnt == 0
        assert stage_cnt == 0


@pytest.mark.asyncio
async def test_post_correlate_prevents_duplicate_attack_chains(admin_auth_client: AsyncClient, org_a):
    """Repeated calls to POST /api/attack-chains/correlate must not persist duplicate chains."""
    now = datetime.now(timezone.utc)
    async with app_db.async_session() as session:
        session.add_all([
            SecurityEvent(
                org_id=org_a.id,
                timestamp=now - timedelta(minutes=20),
                source_ip="185.220.101.99",
                destination_ip="10.0.0.5",
                event_type="network_connection",
                severity="Medium",
                label="Port Scan",
                risk_score=45.0,
            ),
            SecurityEvent(
                org_id=org_a.id,
                timestamp=now - timedelta(minutes=5),
                source_ip="185.220.101.99",
                destination_ip="10.0.0.5",
                event_type="login_failure",
                severity="High",
                label="Brute Force",
                risk_score=80.0,
            ),
        ])
        await session.commit()

    # First correlation call -> creates 1 chain
    resp1 = await admin_auth_client.post("/api/attack-chains/correlate")
    assert resp1.status_code == 201
    assert resp1.json()["total"] == 1

    # Second correlation call on unchanged events -> creates 0 duplicate chains
    resp2 = await admin_auth_client.post("/api/attack-chains/correlate")
    assert resp2.status_code == 201
    assert resp2.json()["total"] == 0

    async with app_db.async_session() as session:
        total_chains = await session.scalar(select(func.count(AttackChain.id)).where(AttackChain.org_id == org_a.id))
        assert total_chains == 1
