"""
SIEM Analytics System - Attack Chain Routes

Endpoints:
  GET /api/attack-chains       → List detected attack chains
  GET /api/attack-chains/{id}  → Get single attack chain details with stages
"""
import asyncio
from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Optional, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.auth import require_role, get_current_user
from app.models import AttackChain, AttackChainStage, SecurityEvent
from app.schemas import AttackChainResponse, AttackChainListResponse, AttackChainStatusUpdate
from app.services.attack_correlation import correlate_events

router = APIRouter()
_org_chain_locks: Dict[int, asyncio.Lock] = {}



@router.get(
    "",
    response_model=AttackChainListResponse,
    dependencies=[Depends(require_role("viewer", "analyst", "manager", "admin"))],
    summary="List attack chains",
    description="Returns detected multi-stage attack chains with timeline stages.",
)
async def get_attack_chains(
    search: Optional[str] = Query(None, description="Search by chain name, source IP, or target"),
    severity: Optional[str] = Query(None, description="Filter by severity"),
    status: Optional[str] = Query(None, description="Filter by status (active, contained, resolved)"),
    limit: int = Query(50, ge=1, le=100, description="Max chains to return"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    query = (
        select(AttackChain)
        .options(selectinload(AttackChain.stages))
        .where(AttackChain.org_id == current_user["org_id"])
    )

    if severity:
        query = query.where(AttackChain.severity.ilike(severity))
    if status:
        query = query.where(AttackChain.status.ilike(status))
    if search:
        from sqlalchemy import or_
        query = query.where(
            or_(
                AttackChain.name.ilike(f"%{search}%"),
                AttackChain.source_ip.ilike(f"%{search}%"),
                AttackChain.target_system.ilike(f"%{search}%"),
                AttackChain.username.ilike(f"%{search}%"),
            )
        )

    query = query.order_by(AttackChain.risk_score.desc()).limit(limit)

    result = await db.execute(query)
    chains = result.scalars().all()

    # Pure read-only retrieval: never mutate the database or insert synthetic chains on GET
    return AttackChainListResponse(
        chains=[AttackChainResponse.model_validate(c) for c in chains],
        total=len(chains),
    )


@router.get(
    "/{chain_id}",
    response_model=AttackChainResponse,
    dependencies=[Depends(require_role("viewer", "analyst", "manager", "admin"))],
    summary="Get single attack chain details",
    description="Returns full details of an attack chain including all chronological stages.",
)
async def get_attack_chain_by_id(
    chain_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(AttackChain)
        .options(selectinload(AttackChain.stages))
        .where(
            AttackChain.id == chain_id,
            AttackChain.org_id == current_user["org_id"]
        )
    )
    chain = result.scalar_one_or_none()

    if not chain:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Attack chain with id={chain_id} not found",
        )

    return AttackChainResponse.model_validate(chain)


@router.patch(
    "/{chain_id}/status",
    response_model=AttackChainResponse,
    dependencies=[Depends(require_role("manager", "admin"))],
    summary="Update attack chain status",
    description="Updates the lifecycle status of an attack chain (e.g., active, contained, resolved).",
)
async def update_attack_chain_status(
    chain_id: int,
    status_update: AttackChainStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    allowed_statuses = {"active", "contained", "resolved"}
    new_status = status_update.status.lower()
    if new_status not in allowed_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status '{status_update.status}'. Allowed: {', '.join(allowed_statuses)}",
        )

    result = await db.execute(
        select(AttackChain)
        .options(selectinload(AttackChain.stages))
        .where(
            AttackChain.id == chain_id,
            AttackChain.org_id == current_user["org_id"]
        )
    )
    chain = result.scalar_one_or_none()

    if not chain:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Attack chain with id={chain_id} not found",
        )

    chain.status = new_status
    try:
        await db.commit()
        await db.refresh(chain)
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update attack chain status: {str(e)}",
        )

    try:
        from app.routes.websocket import broadcast_event
        await broadcast_event({"type": "CHAIN_UPDATED", "data": chain.id}, org_id=current_user["org_id"])
    except Exception:
        pass

    return AttackChainResponse.model_validate(chain)


async def sync_attack_chains_for_org(db: AsyncSession, org_id: int) -> list[int]:
    """Correlate qualifying suspicious events for an organization and persist/extend AttackChain records."""
    lock = _org_chain_locks.setdefault(org_id, asyncio.Lock())
    async with lock:
        evt_result = await db.execute(
            select(SecurityEvent)
            .where(
                SecurityEvent.label != "Normal",
                SecurityEvent.org_id == org_id,
            )
            .order_by(SecurityEvent.timestamp.asc())
        )
        events = evt_result.scalars().all()

        event_dicts = [
            {
                "id": e.id,
                "timestamp": e.timestamp,
                "source_ip": e.source_ip,
                "destination_ip": e.destination_ip,
                "device_type": e.device_type,
                "username": e.username,
                "event_type": e.event_type,
                "severity": e.severity,
                "label": e.label,
                "risk_score": e.risk_score,
                "rule_triggered": e.rule_triggered,
                "ml_prediction": e.ml_prediction,
            }
            for e in events
        ]

        correlated_chains = correlate_events(event_dicts)
        persisted_chain_ids: list[int] = []

        for chain_data in correlated_chains:
            stages_data = chain_data.pop("stages", [])

            existing_res = await db.execute(
                select(AttackChain)
                .options(selectinload(AttackChain.stages))
                .where(
                    AttackChain.org_id == org_id,
                    AttackChain.source_ip == chain_data["source_ip"],
                    AttackChain.start_time == chain_data["start_time"],
                )
            )
            existing_chain = existing_res.scalar_one_or_none()

            if existing_chain is not None:
                existing_event_ids = {s.event_id for s in existing_chain.stages if s.event_id is not None}
                existing_stage_nums = {s.stage_number for s in existing_chain.stages}
                if existing_chain.end_time == chain_data["end_time"] and len(existing_chain.stages) >= len(stages_data):
                    continue

                existing_chain.name = chain_data["name"]
                existing_chain.end_time = chain_data["end_time"]
                existing_chain.severity = chain_data["severity"]
                existing_chain.risk_score = chain_data["risk_score"]
                for stage_info in stages_data:
                    ev_id = stage_info.get("event_id")
                    if stage_info["stage_number"] not in existing_stage_nums and (ev_id is None or ev_id not in existing_event_ids):
                        db.add(
                            AttackChainStage(
                                org_id=org_id,
                                chain_id=existing_chain.id,
                                stage_number=stage_info["stage_number"],
                                attack_type=stage_info["attack_type"],
                                timestamp=stage_info["timestamp"],
                                description=stage_info["description"],
                                severity=stage_info["severity"],
                                event_id=ev_id,
                            )
                        )
                persisted_chain_ids.append(existing_chain.id)
                continue

            new_chain = AttackChain(org_id=org_id, **chain_data)
            db.add(new_chain)
            await db.flush()

            for stage_info in stages_data:
                db.add(
                    AttackChainStage(
                        org_id=org_id,
                        chain_id=new_chain.id,
                        stage_number=stage_info["stage_number"],
                        attack_type=stage_info["attack_type"],
                        timestamp=stage_info["timestamp"],
                        description=stage_info["description"],
                        severity=stage_info["severity"],
                        event_id=stage_info.get("event_id"),
                    )
                )
            persisted_chain_ids.append(new_chain.id)

        await db.commit()

    if persisted_chain_ids:
        try:
            from app.routes.websocket import broadcast_event
            await broadcast_event({"type": "CHAIN_UPDATED", "data": persisted_chain_ids}, org_id=org_id)
        except Exception:
            pass

    return persisted_chain_ids


@router.post(
    "/correlate",
    response_model=AttackChainListResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_role("admin"))],
    summary="Trigger attack chain correlation",
    description="Analyzes security events in the database to detect and correlate new multi-stage attack chains.",
)
async def trigger_correlation(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    try:
        persisted_chain_ids = await sync_attack_chains_for_org(db, current_user["org_id"])
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save correlated attack chains: {str(e)}",
        )

    result_chains = []
    if persisted_chain_ids:
        res = await db.execute(
            select(AttackChain)
            .options(selectinload(AttackChain.stages))
            .where(
                AttackChain.id.in_(persisted_chain_ids),
                AttackChain.org_id == current_user["org_id"]
            )
        )
        result_chains = res.scalars().all()

    return AttackChainListResponse(
        chains=[AttackChainResponse.model_validate(c) for c in result_chains],
        total=len(result_chains),
    )

