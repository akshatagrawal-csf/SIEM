"""
SentriX Audit Report & Export Service.

Generates tenant-scoped Security Audit Reports and System Audit Reports
in PDF and CSV formats from persisted database records.
"""
import csv
import io
import re
import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional, Tuple, Dict, Any, List, Sequence

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    User,
    Organization,
    OrganizationMembership,
    SecurityEvent,
    AttackChain,
    ComplianceViolation,
    MLModelMetric,
)
from app.models.alert import Alert, AlertHistory, AlertComment
from app.models.detection_rule import DetectionRule
from app.models.rule_history import RuleExecutionHistory
from app.services.threat_intel import HIGH_RISK_COUNTRIES, MALICIOUS_PORTS
from app.utils.pdf_generator import SimpleAuditPDF

MAX_EXPORT_ROWS = 5000
PDF_TABLE_PREVIEW_ROWS = 40


def parse_date_bounds(
    date_from: Optional[str],
    date_to: Optional[str],
) -> Tuple[Optional[datetime], Optional[datetime]]:
    """
    Parse optional ISO-8601 date/datetime strings into UTC-naive datetimes
    (matching SQLite/SQLAlchemy stored timestamps) and validate range ordering.
    """
    def _parse_one(val: Optional[str], end_of_day: bool) -> Optional[datetime]:
        if not val or not val.strip():
            return None
        raw = val.strip()
        is_date_only = len(raw) == 10 and raw[4] == "-" and raw[7] == "-"
        if raw.endswith("Z"):
            raw = raw[:-1] + "+00:00"
        dt = datetime.fromisoformat(raw)
        if dt.tzinfo is not None:
            dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
        if is_date_only and end_of_day:
            dt = dt + timedelta(days=1) - timedelta(microseconds=1)
        return dt

    start_dt = _parse_one(date_from, end_of_day=False)
    end_dt = _parse_one(date_to, end_of_day=True)

    if start_dt and end_dt and start_dt > end_dt:
        raise ValueError("'date_from' must be earlier than or equal to 'date_to'.")

    return start_dt, end_dt


def _fmt_dt(dt: Optional[datetime]) -> str:
    if not dt:
        return "-"
    return dt.strftime("%Y-%m-%d %H:%M:%S")


_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r", "\n")


def _sanitize_csv_cell(value: Any) -> Any:
    """
    Neutralize CSV/spreadsheet formula injection while preserving legitimate
    numeric values and without mutating database or PDF contents.
    """
    if value is None:
        return ""
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return value
    text = str(value)
    if not text:
        return ""
    stripped = text.lstrip(" \t\r\n\v\f")
    if (
        text[0] in _FORMULA_PREFIXES
        or ord(text[0]) < 32
        or (stripped and stripped[0] in ("=", "+", "-", "@"))
    ):
        return "'" + text
    return text


def _sanitize_csv_row(row: Sequence[Any]) -> List[Any]:
    return [_sanitize_csv_cell(cell) for cell in row]


def _sanitize_filename_slug(slug: Optional[str], org_id: int) -> str:
    """Restrict filename slug to [A-Za-z0-9_-] to prevent Content-Disposition injection."""
    cleaned = re.sub(r"[^A-Za-z0-9_-]+", "_", str(slug or "")).strip("_")
    return cleaned or f"org_{org_id}"


async def _get_org_context(db: AsyncSession, org_id: int) -> Dict[str, Any]:
    org = await db.scalar(select(Organization).where(Organization.id == org_id))
    raw_slug = org.slug if org else f"org-{org_id}"
    return {
        "org_id": org_id,
        "org_name": org.name if org else f"Organization #{org_id}",
        "org_slug": raw_slug,
        "safe_slug": _sanitize_filename_slug(raw_slug, org_id),
    }


async def generate_security_audit_report(
    db: AsyncSession,
    *,
    org_id: int,
    requested_by: str,
    export_format: str,
    start_dt: Optional[datetime],
    end_dt: Optional[datetime],
) -> Tuple[bytes, str, str]:
    """Build a tenant-scoped Security Audit Report in PDF or CSV."""
    org = await _get_org_context(db, org_id)
    now_utc = datetime.now(timezone.utc)
    generated_at = now_utc.strftime("%Y-%m-%d %H:%M:%S UTC")
    report_id = f"SEC-{org_id}-{now_utc.strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6].upper()}"

    # 1. Security Events (scoped to org_id + date range)
    ev_filters = [SecurityEvent.org_id == org_id]
    if start_dt:
        ev_filters.append(SecurityEvent.timestamp >= start_dt)
    if end_dt:
        ev_filters.append(SecurityEvent.timestamp <= end_dt)

    total_events = await db.scalar(select(func.count(SecurityEvent.id)).where(*ev_filters)) or 0
    events = (
        await db.execute(
            select(SecurityEvent)
            .where(*ev_filters)
            .order_by(SecurityEvent.timestamp.desc())
            .limit(MAX_EXPORT_ROWS)
        )
    ).scalars().all()

    high_risk_country_hits = await db.scalar(
        select(func.count(SecurityEvent.id)).where(
            *ev_filters,
            SecurityEvent.country.in_(list(HIGH_RISK_COUNTRIES.keys())),
        )
    ) or 0
    malicious_port_hits = await db.scalar(
        select(func.count(SecurityEvent.id)).where(
            *ev_filters,
            SecurityEvent.destination_port.in_(list(MALICIOUS_PORTS.keys())),
        )
    ) or 0

    # 2. Alerts (scoped to org_id + date range)
    al_filters = [Alert.org_id == org_id]
    if start_dt:
        al_filters.append(Alert.created_at >= start_dt)
    if end_dt:
        al_filters.append(Alert.created_at <= end_dt)

    total_alerts = await db.scalar(select(func.count(Alert.id)).where(*al_filters)) or 0
    alerts = (
        await db.execute(
            select(Alert)
            .where(*al_filters)
            .order_by(Alert.created_at.desc())
            .limit(MAX_EXPORT_ROWS)
        )
    ).scalars().all()

    # 3. Detection Rules & Execution History
    total_rules = await db.scalar(
        select(func.count(DetectionRule.id)).where(DetectionRule.org_id == org_id)
    ) or 0
    enabled_rules = await db.scalar(
        select(func.count(DetectionRule.id)).where(
            DetectionRule.org_id == org_id, DetectionRule.enabled.is_(True)
        )
    ) or 0

    rh_filters = [RuleExecutionHistory.org_id == org_id]
    if start_dt:
        rh_filters.append(RuleExecutionHistory.execution_timestamp >= start_dt)
    if end_dt:
        rh_filters.append(RuleExecutionHistory.execution_timestamp <= end_dt)
    rule_evals = await db.scalar(select(func.count(RuleExecutionHistory.id)).where(*rh_filters)) or 0
    rule_matches = await db.scalar(
        select(func.count(RuleExecutionHistory.id)).where(*rh_filters, RuleExecutionHistory.matched.is_(True))
    ) or 0

    # 4. Attack Chains & Compliance Violations
    ch_filters = [AttackChain.org_id == org_id]
    if start_dt:
        ch_filters.append(AttackChain.created_at >= start_dt)
    if end_dt:
        ch_filters.append(AttackChain.created_at <= end_dt)
    chains = (
        await db.execute(select(AttackChain).where(*ch_filters).order_by(AttackChain.created_at.desc()).limit(MAX_EXPORT_ROWS))
    ).scalars().all()

    cv_filters = [ComplianceViolation.org_id == org_id]
    if start_dt:
        cv_filters.append(ComplianceViolation.timestamp >= start_dt)
    if end_dt:
        cv_filters.append(ComplianceViolation.timestamp <= end_dt)
    violations_count = await db.scalar(select(func.count(ComplianceViolation.id)).where(*cv_filters)) or 0

    # MITRE summary from persisted alerts
    mitre_counts: Dict[Tuple[str, str], int] = {}
    for al in alerts:
        if al.mitre_tactic or al.mitre_technique:
            key = (al.mitre_tactic or "Unmapped", al.mitre_technique or "Unmapped")
            mitre_counts[key] = mitre_counts.get(key, 0) + 1

    truncated_events = total_events > len(events)
    truncated_alerts = total_alerts > len(alerts)

    if export_format == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "report_id",
            "org_id",
            "org_name",
            "record_type",
            "record_id",
            "timestamp",
            "severity",
            "status_or_label",
            "source_ip",
            "destination_ip",
            "event_or_rule_type",
            "mitre_tactic",
            "mitre_technique",
            "risk_score_or_dedup",
            "summary",
        ])

        for ev in events:
            writer.writerow(_sanitize_csv_row([
                report_id,
                org["org_id"],
                org["org_name"],
                "security_event",
                ev.id,
                _fmt_dt(ev.timestamp),
                ev.severity or "",
                ev.label or "",
                ev.source_ip,
                ev.destination_ip or "",
                ev.event_type,
                "",
                "",
                ev.risk_score,
                f"ml={ev.ml_prediction or 'n/a'} port={ev.destination_port or ''} country={ev.country or ''}".strip(),
            ]))

        for al in alerts:
            writer.writerow(_sanitize_csv_row([
                report_id,
                org["org_id"],
                org["org_name"],
                "alert",
                al.id,
                _fmt_dt(al.created_at),
                al.severity,
                al.status,
                al.source_ip or "",
                al.destination_ip or "",
                al.source,
                al.mitre_tactic or "",
                al.mitre_technique or "",
                f"dedup_x{al.dedup_count or 1}",
                al.title,
            ]))

        for ch in chains:
            writer.writerow(_sanitize_csv_row([
                report_id,
                org["org_id"],
                org["org_name"],
                "attack_chain",
                ch.id,
                _fmt_dt(ch.start_time or ch.created_at),
                ch.severity or "",
                ch.status,
                ch.source_ip or "",
                ch.target_system or "",
                "attack_chain",
                "",
                "",
                ch.risk_score or 0.0,
                ch.name or f"Chain #{ch.id}",
            ]))

        filename = f"sentrix_security_audit_{org['safe_slug']}_{now_utc.strftime('%Y%m%d_%H%M%S')}.csv"
        return buf.getvalue().encode("utf-8"), "text/csv; charset=utf-8", filename

    # PDF generation
    pdf = SimpleAuditPDF(
        title="SentriX Security Audit Report",
        subtitle=f"Organization: {org['org_name']} ({org['org_slug']})  |  ID: {org['org_id']}",
        report_id=report_id,
        generated_at=generated_at,
    )
    date_window = f"{start_dt.strftime('%Y-%m-%d') if start_dt else 'Beginning'} to {end_dt.strftime('%Y-%m-%d') if end_dt else 'Present'}"
    pdf.add_metadata_grid([
        ("Report ID", report_id),
        ("Organization", f"{org['org_name']} (org_id={org['org_id']}, slug={org['org_slug']})"),
        ("Requested By", requested_by),
        ("Date Range (UTC)", date_window),
        ("Generated At", generated_at),
    ])

    pdf.add_section_heading("Executive Security Summary")
    pdf.add_table(
        headers=["Metric", "Value", "Notes"],
        rows=[
            ["Persisted Security Events", str(total_events), "Tenant-scoped SecurityEvent records"],
            ["Alerts Generated", str(total_alerts), "Deduplicated & rule/auto-generated alerts"],
            ["Detection Rules (Enabled/Total)", f"{enabled_rules} / {total_rules}", f"Evaluations: {rule_evals}, Matches: {rule_matches}"],
            ["Correlated Attack Chains", str(len(chains)), "Persisted multi-stage AttackChain records"],
            ["Compliance Violations", str(violations_count), "Persisted ComplianceViolation records"],
            ["Static Threat Intel Hits", f"Geo:{high_risk_country_hits} / Port:{malicious_port_hits}", "Internal static indicators (external_feed_verified=false)"],
        ],
        col_widths=[190, 120, 214],
    )

    pdf.add_section_heading("MITRE ATT&CK Mappings (Observed Alerts)")
    mitre_rows = [
        [tactic, tech, str(cnt)]
        for (tactic, tech), cnt in sorted(mitre_counts.items(), key=lambda x: x[1], reverse=True)[:PDF_TABLE_PREVIEW_ROWS]
    ]
    pdf.add_table(
        headers=["MITRE Tactic", "Technique", "Alert Count"],
        rows=mitre_rows,
        col_widths=[180, 224, 120],
        empty_message="No MITRE ATT&CK mapped alerts recorded in the selected date range.",
    )

    pdf.add_section_heading(f"Recent Alerts (Showing {min(len(alerts), PDF_TABLE_PREVIEW_ROWS)} of {total_alerts})")
    pdf.add_table(
        headers=["ID", "Timestamp", "Severity", "Status", "Source IP", "Title"],
        rows=[
            [str(a.id), _fmt_dt(a.created_at), a.severity, a.status, a.source_ip or "-", a.title]
            for a in alerts[:PDF_TABLE_PREVIEW_ROWS]
        ],
        col_widths=[34, 102, 58, 66, 92, 172],
        empty_message="No alerts recorded in the selected date range.",
    )

    pdf.add_section_heading(f"Recent Security Events (Showing {min(len(events), PDF_TABLE_PREVIEW_ROWS)} of {total_events})")
    pdf.add_table(
        headers=["ID", "Timestamp", "Severity", "Event Type", "Source IP", "Risk"],
        rows=[
            [str(e.id), _fmt_dt(e.timestamp), e.severity or "-", e.event_type, e.source_ip, f"{e.risk_score:.1f}"]
            for e in events[:PDF_TABLE_PREVIEW_ROWS]
        ],
        col_widths=[36, 108, 60, 140, 118, 62],
        empty_message="No security events recorded in the selected date range.",
    )

    pdf.add_section_heading("Report Scope & Known Limitations")
    pdf.add_paragraph(
        "1. Threat intelligence enrichment uses internal static indicators only (external_feed_verified=false). "
        "2. Ephemeral WebSocket synthetic demo frames are excluded; only persisted tenant records are exported. "
        f"3. PDF tables preview up to {PDF_TABLE_PREVIEW_ROWS} recent rows per section; CSV exports up to {MAX_EXPORT_ROWS} rows per entity"
        + (" (export truncated at row cap)." if (truncated_events or truncated_alerts) else ".")
    )

    filename = f"sentrix_security_audit_{org['safe_slug']}_{now_utc.strftime('%Y%m%d_%H%M%S')}.pdf"
    return pdf.build(), "application/pdf", filename


async def generate_system_audit_report(
    db: AsyncSession,
    *,
    org_id: int,
    requested_by: str,
    export_format: str,
    start_dt: Optional[datetime],
    end_dt: Optional[datetime],
) -> Tuple[bytes, str, str]:
    """Build a tenant-scoped System Audit Report in PDF or CSV from persisted audit trails."""
    org = await _get_org_context(db, org_id)
    now_utc = datetime.now(timezone.utc)
    generated_at = now_utc.strftime("%Y-%m-%d %H:%M:%S UTC")
    report_id = f"SYS-{org_id}-{now_utc.strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6].upper()}"

    # 1. Organization Users & Memberships (NO password_hash or secrets)
    member_rows = (
        await db.execute(
            select(User.id, User.username, OrganizationMembership.role, OrganizationMembership.joined_at)
            .join(OrganizationMembership, User.id == OrganizationMembership.user_id)
            .where(OrganizationMembership.org_id == org_id)
            .order_by(User.id.asc())
        )
    ).all()
    user_map = {r.id: r.username for r in member_rows}

    # 2. Alert Lifecycle Actions (AlertHistory joined via Alert.org_id)
    ah_filters = [Alert.org_id == org_id]
    if start_dt:
        ah_filters.append(AlertHistory.created_at >= start_dt)
    if end_dt:
        ah_filters.append(AlertHistory.created_at <= end_dt)

    total_alert_actions = await db.scalar(
        select(func.count(AlertHistory.id))
        .join(Alert, AlertHistory.alert_id == Alert.id)
        .where(*ah_filters)
    ) or 0

    alert_history = (
        await db.execute(
            select(AlertHistory)
            .join(Alert, AlertHistory.alert_id == Alert.id)
            .where(*ah_filters)
            .order_by(AlertHistory.created_at.desc())
            .limit(MAX_EXPORT_ROWS)
        )
    ).scalars().all()

    # 3. Analyst Comments (AlertComment joined via Alert.org_id)
    ac_filters = [Alert.org_id == org_id]
    if start_dt:
        ac_filters.append(AlertComment.created_at >= start_dt)
    if end_dt:
        ac_filters.append(AlertComment.created_at <= end_dt)
    total_comments = await db.scalar(
        select(func.count(AlertComment.id))
        .join(Alert, AlertComment.alert_id == Alert.id)
        .where(*ac_filters)
    ) or 0

    # 4. Detection Rule Configuration State & Execution Audit (date-filtered consistently for PDF & CSV)
    rule_ts_expr = func.coalesce(DetectionRule.updated_at, DetectionRule.created_at)
    rule_filters = [DetectionRule.org_id == org_id]
    if start_dt:
        rule_filters.append(rule_ts_expr >= start_dt)
    if end_dt:
        rule_filters.append(rule_ts_expr <= end_dt)

    rules = (
        await db.execute(
            select(DetectionRule)
            .where(*rule_filters)
            .order_by(rule_ts_expr.desc())
            .limit(MAX_EXPORT_ROWS)
        )
    ).scalars().all()

    rh_filters = [RuleExecutionHistory.org_id == org_id]
    if start_dt:
        rh_filters.append(RuleExecutionHistory.execution_timestamp >= start_dt)
    if end_dt:
        rh_filters.append(RuleExecutionHistory.execution_timestamp <= end_dt)
    total_rule_execs = await db.scalar(select(func.count(RuleExecutionHistory.id)).where(*rh_filters)) or 0
    failed_rule_execs = await db.scalar(
        select(func.count(RuleExecutionHistory.id)).where(*rh_filters, RuleExecutionHistory.status == "failed")
    ) or 0

    # 5. Global ML Model Snapshots (non-sensitive model metadata)
    ml_metrics = (
        await db.execute(select(MLModelMetric).order_by(MLModelMetric.trained_at.desc()).limit(10))
    ).scalars().all()

    if export_format == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "report_id",
            "org_id",
            "org_name",
            "audit_category",
            "record_id",
            "timestamp",
            "actor",
            "action",
            "target",
            "details",
        ])

        for m in member_rows:
            writer.writerow(_sanitize_csv_row([
                report_id,
                org["org_id"],
                org["org_name"],
                "org_membership",
                m.id,
                _fmt_dt(m.joined_at),
                m.username,
                "member_active",
                f"role={m.role}",
                "Persisted OrganizationMembership",
            ]))

        for h in alert_history:
            actor_name = user_map.get(h.actor_id, f"user#{h.actor_id}") if h.actor_id else "System"
            writer.writerow(_sanitize_csv_row([
                report_id,
                org["org_id"],
                org["org_name"],
                "alert_lifecycle",
                h.id,
                _fmt_dt(h.created_at),
                actor_name,
                h.action,
                f"alert#{h.alert_id}",
                f"old={h.old_value or ''} new={h.new_value or ''} {h.details or ''}".strip(),
            ]))

        for r in rules:
            creator = user_map.get(r.created_by, "System") if r.created_by else "System"
            writer.writerow(_sanitize_csv_row([
                report_id,
                org["org_id"],
                org["org_name"],
                "rule_configuration",
                r.id,
                _fmt_dt(r.updated_at or r.created_at),
                creator,
                "rule_enabled" if r.enabled else "rule_disabled",
                r.name,
                f"severity={r.severity} priority={r.priority} mitre={r.mitre_technique or '-'}",
            ]))

        filename = f"sentrix_system_audit_{org['safe_slug']}_{now_utc.strftime('%Y%m%d_%H%M%S')}.csv"
        return buf.getvalue().encode("utf-8"), "text/csv; charset=utf-8", filename

    # PDF generation
    pdf = SimpleAuditPDF(
        title="SentriX System Audit Report",
        subtitle=f"Organization: {org['org_name']} ({org['org_slug']})  |  ID: {org['org_id']}",
        report_id=report_id,
        generated_at=generated_at,
    )
    date_window = f"{start_dt.strftime('%Y-%m-%d') if start_dt else 'Beginning'} to {end_dt.strftime('%Y-%m-%d') if end_dt else 'Present'}"
    pdf.add_metadata_grid([
        ("Report ID", report_id),
        ("Organization", f"{org['org_name']} (org_id={org['org_id']}, slug={org['org_slug']})"),
        ("Requested By", requested_by),
        ("Date Range (UTC)", date_window),
        ("Generated At", generated_at),
    ])

    pdf.add_section_heading("Executive System Audit Summary")
    pdf.add_table(
        headers=["Subsystem", "Count / State", "Source Table"],
        rows=[
            ["Organization Members", str(len(member_rows)), "users + organization_memberships"],
            ["Alert Lifecycle Actions", str(total_alert_actions), "alert_history (org-scoped)"],
            ["Analyst Investigation Notes", str(total_comments), "alert_comments (org-scoped)"],
            ["Configured Detection Rules", str(len(rules)), "detection_rules (org-scoped)"],
            ["Rule Executions (Failed)", f"{total_rule_execs} ({failed_rule_execs} failed)", "rule_execution_history"],
            ["ML Model Snapshots (Global)", str(len(ml_metrics)), "ml_model_metrics (system-wide)"],
        ],
        col_widths=[190, 120, 214],
    )

    pdf.add_section_heading("Organization Users & Roles")
    pdf.add_table(
        headers=["User ID", "Username", "Role", "Joined At"],
        rows=[[str(m.id), m.username, m.role, _fmt_dt(m.joined_at)] for m in member_rows[:PDF_TABLE_PREVIEW_ROWS]],
        col_widths=[60, 210, 110, 144],
        empty_message="No organization members found.",
    )

    pdf.add_section_heading(f"Alert Lifecycle & Administrative Audit Trail (Showing {min(len(alert_history), PDF_TABLE_PREVIEW_ROWS)} of {total_alert_actions})")
    pdf.add_table(
        headers=["Timestamp", "Actor", "Action", "Alert", "Transition / Details"],
        rows=[
            [
                _fmt_dt(h.created_at),
                user_map.get(h.actor_id, f"user#{h.actor_id}") if h.actor_id else "System",
                h.action,
                f"#{h.alert_id}",
                f"{h.old_value or '-'} -> {h.new_value or '-'}",
            ]
            for h in alert_history[:PDF_TABLE_PREVIEW_ROWS]
        ],
        col_widths=[104, 108, 86, 54, 172],
        empty_message="No alert lifecycle audit records in the selected date range.",
    )

    pdf.add_section_heading("Audit Coverage & Known Limitations")
    pdf.add_paragraph(
        "1. Persisted system audit records cover organization memberships, alert lifecycle transitions (AlertHistory), "
        "analyst comments, detection rule configurations, and rule execution telemetry. "
        "2. Individual login/logout events, failed authentication attempts, and rate-limiter counters are NOT persisted "
        "in a database login-audit table in this version (they are emitted to application logs / in-memory limiters only). "
        "3. Password hashes, JWTs, API secrets, and internal keys are strictly excluded from all exports."
    )

    filename = f"sentrix_system_audit_{org['safe_slug']}_{now_utc.strftime('%Y%m%d_%H%M%S')}.pdf"
    return pdf.build(), "application/pdf", filename
