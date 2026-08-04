"""Router: green corridor sessions — activate, complete, abort."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.infrastructure import Junction, SignalMode, SignalState, TrafficSignal
from app.models.mission import CorridorStatus, GreenCorridorSession
from app.models.user import User
from app.schemas.corridor import CorridorActivate, CorridorComplete, CorridorResponse
from app.websocket.connection_manager import manager as traffic_manager
from app.websocket.dispatch_hub import dispatch_manager
from app.websocket.driver_hub import driver_manager

router = APIRouter(prefix="/corridor", tags=["corridor"])

DbDep = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


async def _set_signals_for_corridor(
    junction_codes: List[str], target_state: str, target_mode: str, db: AsyncSession
) -> int:
    """
    Bulk-update signal state for a list of junction codes.
    Returns the count of signals actually changed.
    """
    changed = 0
    for code in junction_codes:
        # Look up junction by code
        j_result = await db.execute(
            select(Junction).where(Junction.junction_code == code)
        )
        junction = j_result.scalar_one_or_none()
        if not junction:
            continue
        # Update its signal
        s_result = await db.execute(
            select(TrafficSignal).where(TrafficSignal.junction_id == junction.id)
        )
        signal = s_result.scalar_one_or_none()
        if not signal:
            continue
        signal.state = target_state
        signal.mode = target_mode
        signal.last_changed_at = datetime.now(timezone.utc)
        changed += 1
    return changed


# ─── List ─────────────────────────────────────────────────────────────────────

@router.get("", response_model=List[CorridorResponse])
async def list_corridors(db: DbDep, _: CurrentUser):
    rows = (await db.execute(
        select(GreenCorridorSession).order_by(GreenCorridorSession.activated_at.desc())
    )).scalars().all()
    return list(rows)


@router.get("/active", response_model=List[CorridorResponse])
async def list_active_corridors(db: DbDep, _: CurrentUser):
    rows = (await db.execute(
        select(GreenCorridorSession).where(
            GreenCorridorSession.status == CorridorStatus.active.value
        )
    )).scalars().all()
    return list(rows)


@router.get("/{corridor_id}", response_model=CorridorResponse)
async def get_corridor(corridor_id: uuid.UUID, db: DbDep, _: CurrentUser):
    result = await db.execute(
        select(GreenCorridorSession).where(GreenCorridorSession.id == corridor_id)
    )
    corridor = result.scalar_one_or_none()
    if not corridor:
        raise HTTPException(404, "Corridor session not found")
    return corridor


# ─── Activate ─────────────────────────────────────────────────────────────────

@router.post("/activate", response_model=CorridorResponse, status_code=status.HTTP_201_CREATED)
async def activate_corridor(body: CorridorActivate, db: DbDep, _: CurrentUser):
    """
    Activate a green corridor for a mission:
    1. Creates a GreenCorridorSession record
    2. Sets all junctions in the sequence to GREEN + priority mode
    3. Broadcasts to Traffic AI and Dispatch dashboards
    """
    # Block duplicate active corridors for same mission
    existing = (await db.execute(
        select(GreenCorridorSession).where(
            GreenCorridorSession.mission_id == body.mission_id,
            GreenCorridorSession.status == CorridorStatus.active.value,
        )
    )).scalar_one_or_none()
    if existing:
        raise HTTPException(409, "An active corridor already exists for this mission")

    # Override signals
    changed = await _set_signals_for_corridor(
        body.junction_sequence, SignalState.GREEN.value, SignalMode.priority.value, db
    )

    corridor = GreenCorridorSession(
        mission_id=body.mission_id,
        ambulance_id=body.ambulance_id,
        junction_sequence=body.junction_sequence,
        status=CorridorStatus.active.value,
        signals_overridden=changed,
    )
    db.add(corridor)
    await db.commit()
    await db.refresh(corridor)

    payload = {
        "event": "corridor_activated",
        "corridor_id": str(corridor.id),
        "mission_id": str(body.mission_id),
        "junction_sequence": body.junction_sequence,
        "signals_overridden": changed,
    }
    await traffic_manager.broadcast(payload)
    await dispatch_manager.broadcast(payload)

    if body.ambulance_id:
        await driver_manager.send_to_driver(str(body.ambulance_id), {
            "event": "corridor_activated",
            "junction_sequence": body.junction_sequence,
        })

    return corridor


# ─── Complete ─────────────────────────────────────────────────────────────────

@router.post("/{corridor_id}/complete", response_model=CorridorResponse)
async def complete_corridor(
    corridor_id: uuid.UUID, body: CorridorComplete, db: DbDep, _: CurrentUser
):
    """Mark corridor complete and restore all signals to normal mode."""
    result = await db.execute(
        select(GreenCorridorSession).where(GreenCorridorSession.id == corridor_id)
    )
    corridor = result.scalar_one_or_none()
    if not corridor:
        raise HTTPException(404, "Corridor not found")
    if corridor.status != CorridorStatus.active.value:
        raise HTTPException(400, "Corridor is not active")

    now = datetime.now(timezone.utc)
    activated = corridor.activated_at.replace(tzinfo=timezone.utc) if corridor.activated_at.tzinfo is None else corridor.activated_at
    duration_s = int((now - activated).total_seconds())

    corridor.status = CorridorStatus.completed.value
    corridor.completed_at = now
    corridor.total_duration_s = duration_s
    if body.delay_saved_min is not None:
        corridor.delay_saved_min = body.delay_saved_min

    # Restore signals
    await _set_signals_for_corridor(
        corridor.junction_sequence, SignalState.RED.value, SignalMode.normal.value, db
    )

    await db.commit()
    await db.refresh(corridor)

    payload = {
        "event": "corridor_completed",
        "corridor_id": str(corridor_id),
        "mission_id": str(corridor.mission_id),
        "total_duration_s": duration_s,
    }
    await traffic_manager.broadcast(payload)
    await dispatch_manager.broadcast(payload)
    return corridor


# ─── Abort ────────────────────────────────────────────────────────────────────

@router.post("/{corridor_id}/abort", response_model=CorridorResponse)
async def abort_corridor(corridor_id: uuid.UUID, db: DbDep, _: CurrentUser):
    """Emergency abort — immediately restores all signals."""
    result = await db.execute(
        select(GreenCorridorSession).where(GreenCorridorSession.id == corridor_id)
    )
    corridor = result.scalar_one_or_none()
    if not corridor:
        raise HTTPException(404, "Corridor not found")
    if corridor.status != CorridorStatus.active.value:
        raise HTTPException(400, "Corridor is not active")

    corridor.status = CorridorStatus.aborted.value
    corridor.completed_at = datetime.now(timezone.utc)

    await _set_signals_for_corridor(
        corridor.junction_sequence, SignalState.RED.value, SignalMode.normal.value, db
    )

    await db.commit()
    await db.refresh(corridor)

    await traffic_manager.broadcast({
        "event": "corridor_aborted",
        "corridor_id": str(corridor_id),
        "mission_id": str(corridor.mission_id),
    })
    return corridor
