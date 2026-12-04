"""
SIEM Analytics System - Audit Report & Export Routes

Endpoints:
  GET /api/reports/audit  → Download Security or System Audit Report (PDF or CSV)
"""
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import require_role
from app.database import get_db
from app.services.audit_reports import (
    generate_security_audit_report,
    generate_system_audit_report,
    parse_date_bounds,
)

router = APIRouter()


@router.get(
    "/audit",
    summary="Export Security or System Audit Report",
    description=(
        "Generates an organization-scoped Security Audit Report or System Audit Report "
        "in PDF or CSV format. Restricted to manager and admin roles."
    ),
)
async def export_audit_report(
    report_type: Literal["security", "system"] = Query(
        ..., description="Audit report category: 'security' or 'system'"
    ),
    format: Literal["pdf", "csv"] = Query(
        "pdf", description="Export format: 'pdf' or 'csv'"
    ),
    date_from: Optional[str] = Query(
        None, description="Optional start date/datetime (ISO 8601, e.g. 2026-01-01)"
    ),
    date_to: Optional[str] = Query(
        None, description="Optional end date/datetime (ISO 8601, e.g. 2026-12-31)"
    ),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("manager", "admin")),
):
    try:
        start_dt, end_dt = parse_date_bounds(date_from, date_to)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid date range: {exc}",
        )

    org_id = current_user["org_id"]
    requested_by = current_user["sub"]

    if report_type == "security":
        content, media_type, filename = await generate_security_audit_report(
            db,
            org_id=org_id,
            requested_by=requested_by,
            export_format=format,
            start_dt=start_dt,
            end_dt=end_dt,
        )
    else:
        content, media_type, filename = await generate_system_audit_report(
            db,
            org_id=org_id,
            requested_by=requested_by,
            export_format=format,
            start_dt=start_dt,
            end_dt=end_dt,
        )

    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )
