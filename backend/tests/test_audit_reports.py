import csv
import io
from datetime import datetime, timedelta, timezone

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_audit_report_rbac_and_validation(
    client: AsyncClient,
    admin_auth_headers,
    manager_auth_headers,
    analyst_a_token,
):
    analyst_headers = {"Authorization": f"Bearer {analyst_a_token}"}

    # Unauthenticated rejected
    assert (await client.get("/api/reports/audit?report_type=security&format=pdf")).status_code in (401, 403)

    # Analyst forbidden (manager/admin only)
    assert (
        await client.get("/api/reports/audit?report_type=security&format=pdf", headers=analyst_headers)
    ).status_code == 403
    assert (
        await client.get("/api/reports/audit?report_type=system&format=csv", headers=analyst_headers)
    ).status_code == 403

    # Manager and Admin permitted
    assert (
        await client.get("/api/reports/audit?report_type=security&format=pdf", headers=manager_auth_headers)
    ).status_code == 200
    assert (
        await client.get("/api/reports/audit?report_type=system&format=csv", headers=admin_auth_headers)
    ).status_code == 200

    # Invalid report_type, format, and date ranges rejected with 422
    assert (
        await client.get("/api/reports/audit?report_type=invalid&format=pdf", headers=admin_auth_headers)
    ).status_code == 422
    assert (
        await client.get("/api/reports/audit?report_type=security&format=xlsx", headers=admin_auth_headers)
    ).status_code == 422
    assert (
        await client.get(
            "/api/reports/audit?report_type=security&format=csv&date_from=not-a-date",
            headers=admin_auth_headers,
        )
    ).status_code == 422
    assert (
        await client.get(
            "/api/reports/audit?report_type=security&format=csv&date_from=2026-12-10&date_to=2026-12-01",
            headers=admin_auth_headers,
        )
    ).status_code == 422


@pytest.mark.asyncio
async def test_security_and_system_pdf_csv_exports_empty_and_populated(
    client: AsyncClient,
    admin_a,
    admin_auth_headers,
    org_a,
):
    # 1. Empty dataset handling (valid PDF + header-only CSV)
    empty_sec_pdf = await client.get(
        "/api/reports/audit?report_type=security&format=pdf",
        headers=admin_auth_headers,
    )
    assert empty_sec_pdf.status_code == 200
    assert empty_sec_pdf.headers["content-type"].startswith("application/pdf")
    assert "sentrix_security_audit_" in empty_sec_pdf.headers["content-disposition"]
    assert empty_sec_pdf.content.startswith(b"%PDF-1.4")
    assert empty_sec_pdf.content.rstrip().endswith(b"%%EOF")
    assert b"SentriX Security Audit Report" in empty_sec_pdf.content

    empty_sec_csv = await client.get(
        "/api/reports/audit?report_type=security&format=csv",
        headers=admin_auth_headers,
    )
    assert empty_sec_csv.status_code == 200
    assert empty_sec_csv.headers["content-type"].startswith("text/csv")
    rows = list(csv.reader(io.StringIO(empty_sec_csv.text)))
    assert len(rows) == 1  # Header row only
    assert rows[0][0] == "report_id"

    # 2. Populate Org A security event + alert + lifecycle history
    ev_res = await client.post(
        "/api/events",
        json={
            "source_ip": "198.51.100.77",
            "destination_ip": "10.0.0.22",
            "event_type": "privilege_escalation",
            "severity": "Critical",
            "label": "Privilege Escalation",
            "country": "CN",
            "destination_port": 4444,
        },
        headers=admin_auth_headers,
    )
    assert ev_res.status_code == 201

    alerts_res = await client.get("/api/alerts", headers=admin_auth_headers)
    assert alerts_res.status_code == 200
    alert_id = alerts_res.json()["alerts"][0]["id"]
    ack_res = await client.post(f"/api/alerts/{alert_id}/acknowledge", headers=admin_auth_headers)
    assert ack_res.status_code == 200

    # 3. Security PDF & CSV with populated records
    sec_pdf = await client.get(
        "/api/reports/audit?report_type=security&format=pdf",
        headers=admin_auth_headers,
    )
    assert sec_pdf.status_code == 200
    assert sec_pdf.content.startswith(b"%PDF-1.4")
    assert b"198.51.100.77" in sec_pdf.content
    assert b"external_feed_verified=false" in sec_pdf.content

    sec_csv = await client.get(
        "/api/reports/audit?report_type=security&format=csv",
        headers=admin_auth_headers,
    )
    assert sec_csv.status_code == 200
    sec_rows = list(csv.reader(io.StringIO(sec_csv.text)))
    assert any(r[3] == "security_event" and r[8] == "198.51.100.77" for r in sec_rows[1:])
    assert any(r[3] == "alert" for r in sec_rows[1:])

    # 4. System PDF & CSV with populated records (no password_hash or secrets leaked)
    sys_pdf = await client.get(
        "/api/reports/audit?report_type=system&format=pdf",
        headers=admin_auth_headers,
    )
    assert sys_pdf.status_code == 200
    assert sys_pdf.content.startswith(b"%PDF-1.4")
    assert sys_pdf.content.rstrip().endswith(b"%%EOF")
    assert b"SentriX System Audit Report" in sys_pdf.content
    assert admin_a.username.encode("latin-1") in sys_pdf.content
    assert b"password_hash" not in sys_pdf.content
    assert b"$2b$" not in sys_pdf.content

    sys_csv = await client.get(
        "/api/reports/audit?report_type=system&format=csv",
        headers=admin_auth_headers,
    )
    assert sys_csv.status_code == 200
    assert "$2b$" not in sys_csv.text
    sys_rows = list(csv.reader(io.StringIO(sys_csv.text)))
    assert any(r[3] == "org_membership" and r[6] == admin_a.username for r in sys_rows[1:])
    assert any(
        r[3] == "alert_lifecycle" and r[7] == "status_changed" and "acknowledged" in r[9]
        for r in sys_rows[1:]
    )


@pytest.mark.asyncio
async def test_audit_reports_date_filtering_and_org_isolation(
    client: AsyncClient,
    admin_a,
    admin_auth_headers,
    admin_b,
    admin_b_headers,
    org_a,
    org_b,
):
    # Ingest distinct events in Org A and Org B
    res_a = await client.post(
        "/api/events",
        json={
            "source_ip": "192.0.2.10",
            "event_type": "port_scan",
            "severity": "High",
            "label": "Port Scan",
        },
        headers=admin_auth_headers,
    )
    assert res_a.status_code == 201

    res_b = await client.post(
        "/api/events",
        json={
            "source_ip": "203.0.113.99",
            "event_type": "malware",
            "severity": "Critical",
            "label": "Malware",
        },
        headers=admin_b_headers,
    )
    assert res_b.status_code == 201

    # Org A export (even if ?org_id=org_b.id is passed) must ONLY return Org A data
    iso_csv = await client.get(
        f"/api/reports/audit?report_type=security&format=csv&org_id={org_b.id}",
        headers=admin_auth_headers,
    )
    assert iso_csv.status_code == 200
    assert "192.0.2.10" in iso_csv.text
    assert "203.0.113.99" not in iso_csv.text

    iso_sys_csv = await client.get(
        f"/api/reports/audit?report_type=system&format=csv&org_id={org_b.id}",
        headers=admin_auth_headers,
    )
    assert iso_sys_csv.status_code == 200
    assert admin_a.username in iso_sys_csv.text
    assert admin_b.username not in iso_sys_csv.text

    # Future date filter returns empty security events
    future_date = (datetime.now(timezone.utc) + timedelta(days=5)).strftime("%Y-%m-%d")
    filtered_csv = await client.get(
        f"/api/reports/audit?report_type=security&format=csv&date_from={future_date}",
        headers=admin_auth_headers,
    )
    assert filtered_csv.status_code == 200
    filtered_rows = list(csv.reader(io.StringIO(filtered_csv.text)))
    assert not any(r[3] == "security_event" for r in filtered_rows[1:])


@pytest.mark.asyncio
async def test_csv_formula_injection_neutralized_across_entities(
    client: AsyncClient,
    admin_auth_headers,
    org_a,
):
    from app.database import async_session
    from app.models import User, OrganizationMembership
    from app.models.alert import Alert, AlertHistory, AlertComment
    from app.models.detection_rule import DetectionRule
    from app.auth import hash_password
    from app.services.audit_reports import _sanitize_csv_cell

    # Unit checks for _sanitize_csv_cell
    assert _sanitize_csv_cell("=CMD|' /C calc'!A0") == "'=CMD|' /C calc'!A0"
    assert _sanitize_csv_cell("+1+1") == "'+1+1"
    assert _sanitize_csv_cell("-2+3") == "'-2+3"
    assert _sanitize_csv_cell("@SUM(1,1)") == "'@SUM(1,1)"
    assert _sanitize_csv_cell("\t=1") == "'\t=1"
    assert _sanitize_csv_cell("\r=1") == "'\r=1"
    assert _sanitize_csv_cell("   +cmd") == "'   +cmd"
    assert _sanitize_csv_cell(42) == 42
    assert _sanitize_csv_cell(75.5) == 75.5
    assert _sanitize_csv_cell("Brute Force") == "Brute Force"

    # Seed malicious formula payloads into User, DetectionRule, Alert, AlertComment, AlertHistory
    async with async_session() as session:
        mal_user = User(username="=1+1_user", password_hash=hash_password("Pass123!"), role="analyst")
        session.add(mal_user)
        await session.flush()
        session.add(OrganizationMembership(user_id=mal_user.id, org_id=org_a.id, role="analyst"))

        mal_rule = DetectionRule(
            org_id=org_a.id,
            name="+cmd|'/C calc'!A0",
            description="Formula rule",
            severity="High",
            priority="P2",
            enabled=True,
            conditions={"field": "event_type", "operator": "equals", "value": "login_failure"},
            created_by=mal_user.id,
        )
        session.add(mal_rule)

        mal_alert = Alert(
            org_id=org_a.id,
            title="@SUM(1,1) alert",
            severity="High",
            priority="P2",
            status="new",
            source="rule",
        )
        session.add(mal_alert)
        await session.flush()

        session.add(AlertComment(alert_id=mal_alert.id, author_id=mal_user.id, content="=2+2 comment"))
        session.add(
            AlertHistory(
                alert_id=mal_alert.id,
                actor_id=mal_user.id,
                action="updated",
                old_value="-old",
                new_value="+new",
                details="\t=HYPERLINK(\"http://evil\")",
            )
        )
        await session.commit()

    # Ingest event with formula label
    ev_res = await client.post(
        "/api/events",
        json={"source_ip": "198.51.100.55", "event_type": "login_failure", "severity": "High", "label": "-2+3 label"},
        headers=admin_auth_headers,
    )
    assert ev_res.status_code == 201

    sec_csv = await client.get("/api/reports/audit?report_type=security&format=csv", headers=admin_auth_headers)
    assert sec_csv.status_code == 200
    sec_rows = list(csv.reader(io.StringIO(sec_csv.text)))
    assert any(r[3] == "security_event" and r[7] == "'-2+3 label" for r in sec_rows[1:])
    assert any(r[3] == "alert" and r[14] == "'@SUM(1,1) alert" for r in sec_rows[1:])

    sys_csv = await client.get("/api/reports/audit?report_type=system&format=csv", headers=admin_auth_headers)
    assert sys_csv.status_code == 200
    sys_rows = list(csv.reader(io.StringIO(sys_csv.text)))
    assert any(r[3] == "org_membership" and r[6] == "'=1+1_user" for r in sys_rows[1:])
    assert any(r[3] == "rule_configuration" and r[8] == "'+cmd|'/C calc'!A0" for r in sys_rows[1:])
    assert any(r[3] == "alert_lifecycle" and r[6] == "'=1+1_user" for r in sys_rows[1:])


@pytest.mark.asyncio
async def test_content_disposition_filename_sanitization(
    client: AsyncClient,
    admin_auth_headers,
    org_a,
):
    from app.database import async_session
    from app.models import Organization
    from app.services.audit_reports import _sanitize_filename_slug
    from sqlalchemy import update

    assert _sanitize_filename_slug("acme-corp_1", 1) == "acme-corp_1"
    assert _sanitize_filename_slug('evil"; filename="x.exe\r\n', 9) == "evil_filename_x_exe"
    assert _sanitize_filename_slug("///...", 7) == "org_7"

    async with async_session() as session:
        await session.execute(
            update(Organization)
            .where(Organization.id == org_a.id)
            .values(slug='acme"; evil=1\r\n/../../test')
        )
        await session.commit()

    res = await client.get("/api/reports/audit?report_type=security&format=pdf", headers=admin_auth_headers)
    assert res.status_code == 200
    disp = res.headers["content-disposition"]
    assert "\r" not in disp and "\n" not in disp
    assert "evil_1_test" in disp
    assert disp.count('"') == 2


@pytest.mark.asyncio
async def test_system_report_pdf_csv_rule_date_consistency(
    client: AsyncClient,
    admin_auth_headers,
    org_a,
):
    from app.database import async_session
    from app.models.detection_rule import DetectionRule

    in_window_ts = datetime(2026, 6, 15, 12, 0, 0)
    out_window_ts = datetime(2025, 1, 10, 12, 0, 0)

    async with async_session() as session:
        session.add_all([
            DetectionRule(
                org_id=org_a.id,
                name="In-Window Rule",
                severity="Medium",
                priority="P3",
                enabled=True,
                conditions={"field": "event_type", "operator": "equals", "value": "login_failure"},
                created_at=in_window_ts,
                updated_at=in_window_ts,
            ),
            DetectionRule(
                org_id=org_a.id,
                name="Out-Of-Window Rule",
                severity="Low",
                priority="P4",
                enabled=True,
                conditions={"field": "event_type", "operator": "equals", "value": "file_access"},
                created_at=out_window_ts,
                updated_at=out_window_ts,
            ),
        ])
        await session.commit()

    qs = "report_type=system&date_from=2026-06-01&date_to=2026-06-30"
    csv_res = await client.get(f"/api/reports/audit?{qs}&format=csv", headers=admin_auth_headers)
    assert csv_res.status_code == 200
    csv_rows = list(csv.reader(io.StringIO(csv_res.text)))
    rule_rows = [r for r in csv_rows[1:] if r[3] == "rule_configuration"]
    assert len(rule_rows) == 1
    assert rule_rows[0][8] == "In-Window Rule"

    pdf_res = await client.get(f"/api/reports/audit?{qs}&format=pdf", headers=admin_auth_headers)
    assert pdf_res.status_code == 200
    # PDF Executive Summary row for Configured Detection Rules must report 1 (matching CSV)
    assert b"(Configured Detection Rules) Tj" in pdf_res.content
    assert b"(1) Tj" in pdf_res.content
