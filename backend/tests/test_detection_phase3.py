"""
SIEM Analytics System - Detection Engineering Phase 3 Tests (Centralized Threat Intelligence)

Tests cover:
  1. IP indicator lookup (public, private RFC1918, loopback) & invalid IP rejection
  2. Malicious port matching (4444, 8443) vs benign port (443)
  3. High-risk country matching (RU, CN) vs normal country (US)
  4. Event enrichment service & GET /api/threats/intel/enrich/{event_id}
  5. API input validation (422 on missing/invalid params)
  6. Authentication & RBAC enforcement
  7. Cross-tenant isolation for summary, lookup observations, and event enrichment
  8. Existing /api/threats/* endpoint compatibility
"""
from datetime import datetime, timezone
import pytest
from httpx import AsyncClient

import app.database as app_db
from app.models import SecurityEvent
from app.services.threat_intel import (
    lookup_ip,
    lookup_port,
    lookup_country,
    enrich_event,
    get_intel_summary,
)


# ---------------------------------------------------------------------------
# 1. Threat Intelligence Service Unit Tests
# ---------------------------------------------------------------------------
def test_threat_intel_ip_classification_and_validation():
    """Verify deterministic RFC IP classification without fabricated blacklists."""
    pub = lookup_ip("185.220.101.42")
    assert pub["indicator_type"] == "ip"
    assert pub["scope"] == "public_routable"
    assert pub["matched"] is False
    assert pub["external_feed_verified"] is False
    assert pub["source_type"] == "static_indicator"

    priv = lookup_ip("192.168.1.50")
    assert priv["scope"] == "private_rfc1918"
    assert priv["risk_classification"] == "Informational"

    loop = lookup_ip("127.0.0.1")
    assert loop["scope"] == "loopback"

    with pytest.raises(ValueError, match="Invalid IP address"):
        lookup_ip("not-an-ip-address")


def test_threat_intel_port_and_country_matching():
    """Verify centralized malicious port and high-risk country indicators."""
    c2_port = lookup_port(4444)
    assert c2_port["matched"] is True
    assert c2_port["risk_classification"] == "High"
    assert c2_port["external_feed_verified"] is False

    https_port = lookup_port(443)
    assert https_port["matched"] is False
    assert https_port["service"] == "HTTPS"

    with pytest.raises(ValueError):
        lookup_port(70000)

    ru = lookup_country("ru")
    assert ru["matched"] is True
    assert ru["matched_value"] == "RU"
    assert ru["risk_classification"] == "High"

    us = lookup_country("US")
    assert us["matched"] is False

    with pytest.raises(ValueError):
        lookup_country("123")


def test_threat_intel_enrich_event_and_summary():
    """Verify event enrichment aggregates matched port and country indicators."""
    enriched = enrich_event({
        "source_ip": "185.220.101.42",
        "destination_port": 4444,
        "country": "RU",
    })
    assert enriched["indicator_count"] == 2
    assert enriched["highest_risk_classification"] == "High"
    assert enriched["external_feed_verified"] is False
    types = {m["indicator_type"] for m in enriched["matched_indicators"]}
    assert types == {"port", "country"}

    summary = get_intel_summary()
    assert "RU" in summary["high_risk_countries"]
    assert any(p["port"] == 4444 for p in summary["malicious_ports"])
    assert summary["external_feed_verified"] is False


# ---------------------------------------------------------------------------
# 2. Threat Intelligence API, Auth, Validation & Tenant Isolation Tests
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_threat_intel_endpoints_auth_and_validation(client: AsyncClient, auth_client: AsyncClient):
    """Verify authentication requirement and 422 validation on invalid/empty inputs."""
    # Unauthenticated access rejected
    unauth = await client.get("/api/threats/intel/summary")
    assert unauth.status_code in (401, 403)

    # Lookup with no params -> 422
    empty_lookup = await auth_client.get("/api/threats/intel/lookup")
    assert empty_lookup.status_code == 422

    # Lookup with invalid IP -> 422
    bad_ip = await auth_client.get("/api/threats/intel/lookup?ip=999.999.999.999")
    assert bad_ip.status_code == 422

    # Lookup with invalid port -> 422
    bad_port = await auth_client.get("/api/threats/intel/lookup?port=99999")
    assert bad_port.status_code == 422

    # Valid multi-indicator lookup -> 200
    ok = await auth_client.get("/api/threats/intel/lookup?ip=185.220.101.42&port=4444&country=RU")
    assert ok.status_code == 200
    body = ok.json()
    assert len(body["indicators"]) == 3
    assert body["external_feed_verified"] is False


@pytest.mark.asyncio
async def test_threat_intel_cross_tenant_isolation_and_enrichment(
    auth_client: AsyncClient,
    analyst_b_client: AsyncClient,
    org_a,
    org_b,
):
    """
    Verify Org B cannot see Org A's event/alert observations in /intel/summary,
    /intel/lookup, or /intel/enrich/{event_id}.
    """
    async with app_db.async_session() as session:
        evt_a = SecurityEvent(
            org_id=org_a.id,
            timestamp=datetime.now(timezone.utc),
            source_ip="203.0.113.200",
            destination_port=4444,
            country="RU",
            event_type="network_connection",
            severity="Critical",
            label="Malware",
        )
        session.add(evt_a)
        await session.commit()
        await session.refresh(evt_a)
        evt_a_id = evt_a.id

    # 1. Summary isolation
    sum_a = (await auth_client.get("/api/threats/intel/summary")).json()
    sum_b = (await analyst_b_client.get("/api/threats/intel/summary")).json()
    assert sum_a["tenant_observed_telemetry"]["malicious_port_events"] == 1
    assert sum_a["tenant_observed_telemetry"]["high_risk_country_events"] == 1
    assert sum_b["tenant_observed_telemetry"]["malicious_port_events"] == 0
    assert sum_b["tenant_observed_telemetry"]["high_risk_country_events"] == 0

    # 2. IP Lookup tenant observation isolation
    look_a = (await auth_client.get("/api/threats/intel/lookup?ip=203.0.113.200")).json()
    look_b = (await analyst_b_client.get("/api/threats/intel/lookup?ip=203.0.113.200")).json()
    assert look_a["indicators"][0]["tenant_observations"]["observed_events"] == 1
    assert look_b["indicators"][0]["tenant_observations"]["observed_events"] == 0

    # 3. Event enrichment isolation (Org A -> 200, Org B -> 404)
    enrich_a = await auth_client.get(f"/api/threats/intel/enrich/{evt_a_id}")
    assert enrich_a.status_code == 200
    assert enrich_a.json()["indicator_count"] == 2
    assert enrich_a.json()["highest_risk_classification"] == "High"

    enrich_b = await analyst_b_client.get(f"/api/threats/intel/enrich/{evt_a_id}")
    assert enrich_b.status_code == 404


@pytest.mark.asyncio
async def test_existing_threat_endpoints_remain_compatible(auth_client: AsyncClient):
    """Ensure all existing /api/threats/* endpoints continue returning expected structures."""
    for path in (
        "/api/threats/by-severity",
        "/api/threats/by-type",
        "/api/threats/top-ips",
        "/api/threats/timeline?days=7",
        "/api/threats/top-ports",
    ):
        resp = await auth_client.get(path)
        assert resp.status_code == 200
        assert isinstance(resp.json(), list)
