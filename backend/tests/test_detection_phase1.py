"""
SIEM Analytics System - Detection Engineering Phase 1 Tests

Tests cover:
  1. Default detection rules (ensure_default_rules): valid ASTs, matching & non-matching events for all 5 rules
  2. Rule statistics endpoint (GET /api/rules/{id}/stats) + cross-tenant isolation
  3. Extended rule operators (gte/>=, lte/<=, not_in, starts_with, ends_with, bounded regex, symbolic aliases)
  4. MITRE ATT&CK mapping corrections & propagation to generated alerts + static rules metadata
  5. Cross-tenant alert assignment protection (404 for user outside caller's org, 200 for same-org user)
"""
from datetime import datetime, timezone
import pytest
from httpx import AsyncClient
from sqlalchemy import select

import app.database as app_db
from app.models import SecurityEvent, DetectionRule, Alert
from app.services.rule_execution_engine import (
    validate_logic_structure,
    evaluate_logic,
    execute_rules_for_event,
)
from app.services.rule_engine import get_all_rules


# ---------------------------------------------------------------------------
# 1. Default Detection Rules Validation & Matching Tests
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_default_rules_valid_ast_and_match_non_match(auth_client: AsyncClient, org_a):
    """
    Verify all 5 default rules seeded by GET /api/rules:
      - Pass validate_logic_structure()
      - Match their intended threat events and do NOT match benign events
      - Have accurate MITRE ATT&CK mappings (SSH Brute Force -> Credential Access / T1110)
    """
    resp = await auth_client.get("/api/rules")
    assert resp.status_code == 200
    rules = resp.json()["rules"]
    assert len(rules) == 5

    rules_by_prefix = {}
    for r in rules:
        assert validate_logic_structure(r["conditions"]), f"Invalid AST for default rule: {r['name']}"
        prefix = r["name"].split(" (Org #")[0]
        rules_by_prefix[prefix] = r

    # Verify corrected SSH Brute Force MITRE mapping
    ssh_rule = rules_by_prefix["SSH Brute Force Detection"]
    assert ssh_rule["mitre_tactic"] == "Credential Access"
    assert ssh_rule["mitre_technique"] == "T1110"

    # Helper to construct ephemeral SecurityEvent for AST evaluation
    def make_event(**kwargs):
        defaults = {
            "org_id": org_a.id,
            "timestamp": datetime.now(timezone.utc),
            "source_ip": "203.0.113.10",
            "destination_ip": "10.0.0.5",
            "event_type": "login_success",
            "failed_attempts": 0,
            "destination_port": 443,
            "bytes_transferred": 1024,
            "country": "US",
            "label": "Normal",
            "severity": "Low",
        }
        defaults.update(kwargs)
        return SecurityEvent(**defaults)

    # 1. SSH Brute Force Detection
    assert evaluate_logic(make_event(event_type="login_failure", failed_attempts=5), ssh_rule["conditions"], ssh_rule["id"]) is True
    assert evaluate_logic(make_event(event_type="login_failure", failed_attempts=2), ssh_rule["conditions"], ssh_rule["id"]) is False

    # 2. Port Scanning Sweep
    port_rule = rules_by_prefix["Port Scanning Sweep"]
    assert evaluate_logic(make_event(event_type="network_connection", destination_port=4444), port_rule["conditions"], port_rule["id"]) is True
    assert evaluate_logic(make_event(event_type="network_connection", destination_port=443), port_rule["conditions"], port_rule["id"]) is False

    # 3. Data Exfiltration Burst
    exfil_rule = rules_by_prefix["Data Exfiltration Burst"]
    assert evaluate_logic(make_event(event_type="data_transfer", bytes_transferred=60_000_000), exfil_rule["conditions"], exfil_rule["id"]) is True
    assert evaluate_logic(make_event(event_type="data_transfer", bytes_transferred=5_000), exfil_rule["conditions"], exfil_rule["id"]) is False

    # 4. Privilege Escalation Attempt
    priv_rule = rules_by_prefix["Privilege Escalation Attempt"]
    assert evaluate_logic(make_event(event_type="privilege_change"), priv_rule["conditions"], priv_rule["id"]) is True
    assert evaluate_logic(make_event(event_type="login_success"), priv_rule["conditions"], priv_rule["id"]) is False

    # 5. High-Risk Geography Access
    geo_rule = rules_by_prefix["High-Risk Geography Access"]
    assert evaluate_logic(make_event(country="RU"), geo_rule["conditions"], geo_rule["id"]) is True
    assert evaluate_logic(make_event(country="US"), geo_rule["conditions"], geo_rule["id"]) is False


# ---------------------------------------------------------------------------
# 2. Rule Statistics Endpoint & Tenant Isolation Tests
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_rule_stats_endpoint_and_tenant_isolation(
    admin_auth_client: AsyncClient,
    admin_b_client: AsyncClient,
    org_a,
):
    """
    Verify GET /api/rules/{id}/stats returns accurate execution counts
    without NameError and enforces cross-tenant 404 isolation.
    """
    rule_resp = await admin_auth_client.post("/api/rules", json={
        "name": "Stats Verification Rule",
        "severity": "High",
        "priority": "P2",
        "enabled": True,
        "conditions": {"field": "failed_attempts", "operator": "gte", "value": 5},
        "mitre_tactic": "Credential Access",
        "mitre_technique": "T1110",
    })
    assert rule_resp.status_code == 201
    rule_id = rule_resp.json()["id"]

    # Trigger execution via event ingestion (1 match, 1 non-match)
    await admin_auth_client.post("/api/events", json={
        "source_ip": "198.51.100.1",
        "event_type": "login_failure",
        "failed_attempts": 6,
    })
    await admin_auth_client.post("/api/events", json={
        "source_ip": "198.51.100.2",
        "event_type": "login_success",
        "failed_attempts": 0,
    })

    stats_resp = await admin_auth_client.get(f"/api/rules/{rule_id}/stats")
    assert stats_resp.status_code == 200
    stats = stats_resp.json()
    assert stats["rule_id"] == rule_id
    assert stats["total_executions"] == 2
    assert stats["total_matches"] == 1
    assert stats["match_rate"] == 0.5
    assert stats["failed_executions"] == 0

    # Org B cannot view Org A's rule stats
    stats_b = await admin_b_client.get(f"/api/rules/{rule_id}/stats")
    assert stats_b.status_code == 404


# ---------------------------------------------------------------------------
# 3. Extended Rule Operators & Bounded Regex Tests
# ---------------------------------------------------------------------------
def test_extended_rule_operators_and_validation():
    """Verify gte/>=, lte/<=, not_in, starts_with, ends_with, symbolic aliases, and bounded regex."""
    evt = SecurityEvent(
        org_id=1,
        timestamp=datetime.now(timezone.utc),
        source_ip="185.220.101.42",
        username="svc_backup_prod",
        event_type="login_failure",
        failed_attempts=5,
        destination_port=22,
        country="RU",
    )

    assert evaluate_logic(evt, {"field": "failed_attempts", "operator": "gte", "value": 5}, 1) is True
    assert evaluate_logic(evt, {"field": "failed_attempts", "operator": ">=", "value": 5}, 1) is True
    assert evaluate_logic(evt, {"field": "failed_attempts", "operator": "lte", "value": 5}, 1) is True
    assert evaluate_logic(evt, {"field": "failed_attempts", "operator": "<=", "value": 4}, 1) is False
    assert evaluate_logic(evt, {"field": "destination_port", "operator": "not_in", "value": [80, 443]}, 1) is True
    assert evaluate_logic(evt, {"field": "destination_port", "operator": "not_in", "value": [22, 443]}, 1) is False
    assert evaluate_logic(evt, {"field": "username", "operator": "starts_with", "value": "svc_"}, 1) is True
    assert evaluate_logic(evt, {"field": "username", "operator": "ends_with", "value": "_prod"}, 1) is True
    assert evaluate_logic(evt, {"field": "source_ip", "operator": "==", "value": "185.220.101.42"}, 1) is True
    assert evaluate_logic(evt, {"field": "country", "operator": "!=", "value": "US"}, 1) is True

    # Regex operator is intentionally disabled to prevent ReDoS (catastrophic backtracking)
    import time
    assert validate_logic_structure({"field": "source_ip", "operator": "regex", "value": r"^185\.220\.\d+\.\d+$"}) is False
    assert evaluate_logic(evt, {"field": "source_ip", "operator": "regex", "value": r"^185\.220\.\d+\.\d+$"}, 1) is False

    # Malformed patterns, oversized inputs, and pathological ReDoS patterns must be rejected immediately
    assert evaluate_logic(evt, {"field": "source_ip", "operator": "regex", "value": "[unclosed"}, 1) is False
    assert evaluate_logic(evt, {"field": "source_ip", "operator": "regex", "value": "a" * 500}, 1) is False

    redos_evt = SecurityEvent(
        org_id=1,
        timestamp=datetime.now(timezone.utc),
        source_ip="1.2.3.4",
        username="a" * 30 + "!",
        event_type="login_failure",
    )
    t0 = time.perf_counter()
    assert evaluate_logic(redos_evt, {"field": "username", "operator": "regex", "value": "^(a+)+$"}, 1) is False
    elapsed_ms = (time.perf_counter() - t0) * 1000
    assert elapsed_ms < 50.0, f"Pathological regex check took too long: {elapsed_ms:.2f}ms"

    # Validation consistency checks
    assert validate_logic_structure({"field": "failed_attempts", "operator": "gte", "value": 5}) is True
    assert validate_logic_structure({"field": "nonexistent_field", "operator": "equals", "value": 1}) is False
    assert validate_logic_structure({"field": "failed_attempts", "operator": "unsupported_op", "value": 1}) is False


@pytest.mark.asyncio
async def test_legacy_default_rules_repaired_while_custom_rules_preserved(
    auth_client: AsyncClient,
    org_a,
    admin_a,
):
    """
    Verify existing installations with old invalid default rules:
      - Unmodified system-seeded default rules (created_by=None, legacy conditions) are repaired.
      - User-created or customized rules are NEVER overwritten.
    """
    custom_conditions = {"field": "destination_port", "operator": "equals", "value": 9999}
    async with app_db.async_session() as session:
        legacy_ssh = DetectionRule(
            org_id=org_a.id,
            name=f"SSH Brute Force Detection (Org #{org_a.id})",
            severity="Critical",
            priority="P1",
            category="Authentication",
            enabled=True,
            conditions={"event_type": "ssh_brute_force", "failed_attempts": 5},
            mitre_tactic="Initial Access",
            mitre_technique="T1078",
            created_by=None,
        )
        # Customized system rule (admin modified conditions) -> must NOT be overwritten
        customized_geo = DetectionRule(
            org_id=org_a.id,
            name=f"High-Risk Geography Access (Org #{org_a.id})",
            severity="Medium",
            priority="P3",
            category="Anomaly",
            enabled=True,
            conditions={"field": "country", "operator": "equals", "value": "KP"},
            mitre_tactic="Initial Access",
            mitre_technique="T1078",
            created_by=None,
        )
        # User-created rule -> must NOT be overwritten
        user_rule = DetectionRule(
            org_id=org_a.id,
            name="Custom Admin Rule",
            severity="High",
            priority="P2",
            category="Network",
            enabled=True,
            conditions=custom_conditions,
            created_by=admin_a.id,
        )
        session.add_all([legacy_ssh, customized_geo, user_rule])
        await session.commit()
        legacy_ssh_id = legacy_ssh.id
        customized_geo_id = customized_geo.id
        user_rule_id = user_rule.id

    # Calling GET /api/rules triggers ensure_default_rules() repair
    resp = await auth_client.get("/api/rules")
    assert resp.status_code == 200

    async with app_db.async_session() as session:
        repaired_ssh = await session.get(DetectionRule, legacy_ssh_id)
        assert validate_logic_structure(repaired_ssh.conditions) is True
        assert repaired_ssh.mitre_tactic == "Credential Access"
        assert repaired_ssh.mitre_technique == "T1110"

        preserved_geo = await session.get(DetectionRule, customized_geo_id)
        assert preserved_geo.conditions == {"field": "country", "operator": "equals", "value": "KP"}

        preserved_user = await session.get(DetectionRule, user_rule_id)
        assert preserved_user.conditions == custom_conditions


# ---------------------------------------------------------------------------
# 4. MITRE ATT&CK Propagation & Static Rule Metadata Tests
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_mitre_metadata_propagated_to_generated_alerts(org_a, admin_a):
    """Verify rule.mitre_tactic and rule.mitre_technique are persisted on generated alerts."""
    async with app_db.async_session() as session:
        rule = DetectionRule(
            org_id=org_a.id,
            name="MITRE Propagation Rule",
            severity="High",
            priority="P2",
            enabled=True,
            conditions={"field": "event_type", "operator": "equals", "value": "privilege_change"},
            mitre_tactic="Privilege Escalation",
            mitre_technique="T1548",
            created_by=admin_a.id,
        )
        session.add(rule)

        event = SecurityEvent(
            org_id=org_a.id,
            timestamp=datetime.now(timezone.utc),
            source_ip="10.0.0.99",
            event_type="privilege_change",
            severity="High",
        )
        session.add(event)
        await session.commit()
        await session.refresh(rule)
        await session.refresh(event)

        await execute_rules_for_event(session=session, event=event)

        alert = await session.scalar(
            select(Alert).where(Alert.org_id == org_a.id, Alert.rule_id == rule.id)
        )
        assert alert is not None
        assert alert.mitre_tactic == "Privilege Escalation"
        assert alert.mitre_technique == "T1548"


def test_static_rules_include_mitre_metadata():
    """Verify all static rules in rule_engine.py carry MITRE ATT&CK tactic & technique fields."""
    static_rules = get_all_rules()
    assert len(static_rules) == 7
    for rule in static_rules:
        assert rule.get("mitre_tactic"), f"Missing mitre_tactic in {rule['rule_id']}"
        assert rule.get("mitre_technique"), f"Missing mitre_technique in {rule['rule_id']}"


# ---------------------------------------------------------------------------
# 5. Cross-Tenant Alert Assignment Isolation Tests
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_alert_assignment_enforces_same_org_membership(
    admin_auth_client: AsyncClient,
    analyst_a,
    analyst_b,
):
    """
    Verify:
      - Assigning an alert to a user within the same organization succeeds (200 OK).
      - Assigning an alert to a user from a different organization is rejected (404 Not Found).
    """
    create_resp = await admin_auth_client.post("/api/alerts", json={
        "title": "Assignment Isolation Alert",
        "severity": "High",
        "priority": "P2",
    })
    assert create_resp.status_code == 201
    alert_id = create_resp.json()["id"]

    # Same-org user assignment -> 200 OK
    same_org_resp = await admin_auth_client.post(
        f"/api/alerts/{alert_id}/assign",
        json={"user_id": analyst_a.id},
    )
    assert same_org_resp.status_code == 200
    assert same_org_resp.json()["assigned_to"] == analyst_a.id

    # Cross-org user assignment -> 404 Not Found
    cross_org_resp = await admin_auth_client.post(
        f"/api/alerts/{alert_id}/assign",
        json={"user_id": analyst_b.id},
    )
    assert cross_org_resp.status_code == 404
    assert "organization" in cross_org_resp.json()["detail"].lower()
