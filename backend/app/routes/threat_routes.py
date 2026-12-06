"""
SIEM Analytics System - Threat Analytics Routes

Endpoints:
  GET /api/threats/by-severity  → Severity distribution [{name, count, color}]
  GET /api/threats/by-type      → Attack type distribution [{name, count}]
  GET /api/threats/top-ips      → Top 10 attacking IPs [{ip, count, country}]
  GET /api/threats/timeline     → Events by date [{date, count, critical, high, medium, low}]
"""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case, cast, String
from typing import Optional
from datetime import timedelta

from app.database import get_db
from app.utils.time_utils import utc_now
from app.models import SecurityEvent, Alert
from app.schemas import PortTargetItem
from app.auth import get_current_user, require_role
from app.services.threat_intel import (
    COMMON_PORT_NAMES,
    HIGH_RISK_COUNTRIES,
    MALICIOUS_PORTS,
    lookup_ip,
    lookup_port,
    lookup_country,
    enrich_event,
    get_intel_summary,
)

router = APIRouter()

SEVERITY_COLORS = {
    "Critical": "#FF2255",
    "High": "#FF7700",
    "Medium": "#FFB800",
    "Low": "#00FF9D",
}



@router.get(
    "/by-severity",
    dependencies=[Depends(require_role("viewer", "analyst", "manager", "admin"))],
    summary="Severity distribution",
    description="Returns count of events grouped by severity level with color codes.",
)
async def threats_by_severity(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(
            SecurityEvent.severity,
            func.count(SecurityEvent.id).label("count"),
        )
        .where(
            SecurityEvent.severity.isnot(None),
            SecurityEvent.org_id == current_user["org_id"]
        )
        .group_by(SecurityEvent.severity)
    )
    rows = result.all()

    return [
        {
            "name": row.severity,
            "count": row.count,
            "color": SEVERITY_COLORS.get(row.severity, "#71717A"),
        }
        for row in rows
    ]


@router.get(
    "/by-type",
    dependencies=[Depends(require_role("viewer", "analyst", "manager", "admin"))],
    summary="Attack type distribution",
    description="Returns count of events grouped by event type (excluding 'Normal' label).",
)
async def threats_by_type(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(
            SecurityEvent.event_type,
            func.count(SecurityEvent.id).label("count"),
        )
        .where(
            SecurityEvent.label != "Normal",
            SecurityEvent.org_id == current_user["org_id"]
        )
        .group_by(SecurityEvent.event_type)
        .order_by(func.count(SecurityEvent.id).desc())
    )
    rows = result.all()

    return [
        {"name": row.event_type, "count": row.count}
        for row in rows
    ]


@router.get(
    "/top-ips",
    dependencies=[Depends(require_role("viewer", "analyst", "manager", "admin"))],
    summary="Top attacking IPs",
    description="Returns the top N source IPs with the most threat-flagged events.",
)
async def threats_top_ips(
    limit: int = Query(10, ge=1, le=50, description="Number of top IPs to return"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(
            SecurityEvent.source_ip,
            func.count(SecurityEvent.id).label("count"),
            SecurityEvent.country,
        )
        .where(
            SecurityEvent.label != "Normal",
            SecurityEvent.org_id == current_user["org_id"]
        )
        .group_by(SecurityEvent.source_ip, SecurityEvent.country)
        .order_by(func.count(SecurityEvent.id).desc())
        .limit(limit)
    )
    rows = result.all()

    return [
        {"ip": row.source_ip, "count": row.count, "country": row.country}
        for row in rows
    ]


@router.get(
    "/timeline",
    dependencies=[Depends(require_role("viewer", "analyst", "manager", "admin"))],
    summary="Events timeline",
    description="Returns event counts grouped by date with severity breakdown. Useful for area/bar charts.",
)
async def threats_timeline(
    days: int = Query(30, ge=1, le=365, description="Number of days to look back"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    # Group by date (extract date part from timestamp)
    # SQLite uses date() function, PostgreSQL uses DATE()
    from app.database import USE_SQLITE

    if USE_SQLITE:
        date_expr = func.date(SecurityEvent.timestamp)
    else:
        date_expr = cast(SecurityEvent.timestamp, String).op("::date")(None)
        # Fallback: use func.date for broader compatibility
        date_expr = func.date(SecurityEvent.timestamp)

    # Calculate cutoff timestamp based on the requested days lookback window
    # to filter only security events occurring within the requested time boundary.
    cutoff = utc_now() - timedelta(days=days)

    result = await db.execute(
        select(
            date_expr.label("event_date"),
            func.count(SecurityEvent.id).label("total"),
            func.sum(case((SecurityEvent.severity == "Critical", 1), else_=0)).label("critical"),
            func.sum(case((SecurityEvent.severity == "High", 1), else_=0)).label("high"),
            func.sum(case((SecurityEvent.severity == "Medium", 1), else_=0)).label("medium"),
            func.sum(case((SecurityEvent.severity == "Low", 1), else_=0)).label("low"),
        )
        .where(
            SecurityEvent.timestamp.isnot(None),
            SecurityEvent.timestamp >= cutoff,
            SecurityEvent.org_id == current_user["org_id"]
        )
        .group_by(date_expr)
        .order_by(date_expr)
    )
    rows = result.all()

    return [
        {
            "date": str(row.event_date),
            "count": row.total,
            "critical": row.critical or 0,
            "high": row.high or 0,
            "medium": row.medium or 0,
            "low": row.low or 0,
        }
        for row in rows
    ]


@router.get(
    "/top-ports",
    response_model=list[PortTargetItem],
    dependencies=[Depends(require_role("viewer", "analyst", "manager", "admin"))],
    summary="Top targeted ports",
    description="Returns the top N destination ports targeted by security events.",
)
async def threats_top_ports(
    limit: int = Query(10, ge=1, le=50, description="Number of top ports to return"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(
            SecurityEvent.destination_port,
            func.count(SecurityEvent.id).label("count"),
        )
        .where(
            SecurityEvent.destination_port.isnot(None),
            SecurityEvent.org_id == current_user["org_id"]
        )
        .group_by(SecurityEvent.destination_port)
        .order_by(func.count(SecurityEvent.id).desc())
        .limit(limit)
    )
    rows = result.all()

    return [
        PortTargetItem(
            port=row.destination_port,
            count=row.count,
            service=COMMON_PORT_NAMES.get(row.destination_port, "Unknown"),
        )
        for row in rows
    ]


# ═══════════════════════════════════════════════════════════════════════════
# CENTRALIZED THREAT INTELLIGENCE ENDPOINTS (Read-Only, Tenant-Scoped)
# ═══════════════════════════════════════════════════════════════════════════

@router.get(
    "/intel/summary",
    dependencies=[Depends(require_role("viewer", "analyst", "manager", "admin"))],
    summary="Threat intelligence indicator summary",
    description="Returns configured static threat indicators and tenant-scoped observed indicator counts.",
)
async def threat_intel_summary(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    summary = get_intel_summary()
    org_id = current_user["org_id"]

    high_risk_country_events = await db.scalar(
        select(func.count(SecurityEvent.id)).where(
            SecurityEvent.org_id == org_id,
            SecurityEvent.country.in_(list(HIGH_RISK_COUNTRIES.keys())),
        )
    ) or 0

    malicious_port_events = await db.scalar(
        select(func.count(SecurityEvent.id)).where(
            SecurityEvent.org_id == org_id,
            SecurityEvent.destination_port.in_(list(MALICIOUS_PORTS.keys())),
        )
    ) or 0

    distinct_threat_ips = await db.scalar(
        select(func.count(func.distinct(SecurityEvent.source_ip))).where(
            SecurityEvent.org_id == org_id,
            SecurityEvent.label != "Normal",
        )
    ) or 0

    return {
        **summary,
        "tenant_observed_telemetry": {
            "org_id": org_id,
            "high_risk_country_events": int(high_risk_country_events),
            "malicious_port_events": int(malicious_port_events),
            "distinct_threat_source_ips": int(distinct_threat_ips),
        },
    }


@router.get(
    "/intel/lookup",
    dependencies=[Depends(require_role("viewer", "analyst", "manager", "admin"))],
    summary="Threat intelligence indicator lookup",
    description="Evaluate an IP, destination port, and/or country code against centralized static indicators and tenant-observed telemetry.",
)
async def threat_intel_lookup(
    ip: Optional[str] = Query(None, description="IPv4 or IPv6 address to inspect"),
    port: Optional[int] = Query(None, ge=1, le=65535, description="TCP/UDP port number (1-65535)"),
    country: Optional[str] = Query(None, min_length=2, max_length=2, description="ISO 3166-1 alpha-2 country code"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if ip is None and port is None and country is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide at least one indicator parameter: 'ip', 'port', or 'country'.",
        )

    results = []
    org_id = current_user["org_id"]

    if ip is not None:
        try:
            ip_res = lookup_ip(ip)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))

        # Supplement static IP classification with tenant-scoped observed event/alert counts
        observed_events = await db.scalar(
            select(func.count(SecurityEvent.id)).where(
                SecurityEvent.org_id == org_id,
                SecurityEvent.source_ip == ip_res["matched_value"],
            )
        ) or 0
        observed_alerts = await db.scalar(
            select(func.count(Alert.id)).where(
                Alert.org_id == org_id,
                Alert.source_ip == ip_res["matched_value"],
            )
        ) or 0
        ip_res["tenant_observations"] = {
            "observed_events": int(observed_events),
            "observed_alerts": int(observed_alerts),
        }
        results.append(ip_res)

    if port is not None:
        try:
            results.append(lookup_port(port))
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))

    if country is not None:
        try:
            results.append(lookup_country(country))
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))

    return {
        "indicators": results,
        "source_type": "static_indicator",
        "external_feed_verified": False,
    }


@router.get(
    "/intel/enrich/{event_id}",
    dependencies=[Depends(require_role("viewer", "analyst", "manager", "admin"))],
    summary="Enrich a security event with threat intelligence indicators",
    description="Runs centralized static threat intelligence enrichment on a tenant-scoped SecurityEvent.",
)
async def enrich_event_intel(
    event_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    event = await db.scalar(
        select(SecurityEvent).where(
            SecurityEvent.id == event_id,
            SecurityEvent.org_id == current_user["org_id"],
        )
    )
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Security event not found")

    enrichment = enrich_event({
        "source_ip": event.source_ip,
        "destination_ip": event.destination_ip,
        "destination_port": event.destination_port,
        "country": event.country,
    })

    return {
        "event_id": event.id,
        "source_ip": event.source_ip,
        "destination_port": event.destination_port,
        "country": event.country,
        **enrichment,
    }

