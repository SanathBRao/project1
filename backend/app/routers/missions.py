"""Router: emergency missions — CRUD + status transitions."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Annotated, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user, require_role
from app.models.fleet import Ambulance, AmbulanceStatus, Driver, DriverStatus
from app.models.mission import EmergencyMission, MissionStatus
from app.models.user import User
from app.schemas.missions import MissionCreate, MissionList, MissionResponse, MissionUpdate
from app.websocket.dispatch_hub import dispatch_manager
from app.websocket.driver_hub import driver_manager

router = APIRouter(prefix="/missions", tags=["missions"])

DbDep = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


def _generate_mission_code(seq: int) -> str:
    return f"EM-{seq + 2000}"


# ─── Helpers ──────────────────────────────────────────────────────────────────

async def _get_mission_or_404(mission_id: uuid.UUID, db: AsyncSession) -> EmergencyMission:
    result = await db.execute(select(EmergencyMission).where(EmergencyMission.id == mission_id))
    mission = result.scalar_one_or_none()
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found")
    return mission


# ─── Routes ───────────────────────────────────────────────────────────────────

@router.get("", response_model=MissionList)
async def list_missions(
    db: DbDep,
    _: CurrentUser,
    status_filter: Optional[str] = Query(None, alias="status"),
    priority: Optional[str] = None,
    limit: int = Query(50, le=200),
    offset: int = 0,
):
    """List missions with optional status/priority filters."""
    stmt = select(EmergencyMission).order_by(EmergencyMission.dispatched_at.desc())
    if status_filter:
        stmt = stmt.where(EmergencyMission.status == status_filter)
    if priority:
        stmt = stmt.where(EmergencyMission.priority == priority)

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = stmt.limit(limit).offset(offset)
    rows = (await db.execute(stmt)).scalars().all()

    return MissionList(total=total, items=list(rows))


@router.post("", response_model=MissionResponse, status_code=status.HTTP_201_CREATED)
async def create_mission(
    body: MissionCreate,
    db: DbDep,
    current_user: CurrentUser,
):
    """Dispatchers / admins create a new emergency mission."""
    # Count total missions to generate code
    count = (await db.execute(select(func.count()).select_from(EmergencyMission))).scalar_one()

    mission = EmergencyMission(
        mission_code=_generate_mission_code(count),
        dispatched_by=current_user.id,
        **body.model_dump(),
    )
    db.add(mission)
    await db.commit()
    await db.refresh(mission)

    # Notify dispatch dashboard via WebSocket
    await dispatch_manager.broadcast({
        "event": "mission_created",
        "mission": MissionResponse.model_validate(mission).model_dump(mode="json"),
    })
    return mission


@router.get("/{mission_id}", response_model=MissionResponse)
async def get_mission(mission_id: uuid.UUID, db: DbDep, _: CurrentUser):
    return await _get_mission_or_404(mission_id, db)


@router.patch("/{mission_id}", response_model=MissionResponse)
async def update_mission(
    mission_id: uuid.UUID,
    body: MissionUpdate,
    db: DbDep,
    _: Annotated[User, Depends(require_role("admin", "dispatcher"))],
):
    """Update editable fields on a mission (dispatcher / admin only)."""
    mission = await _get_mission_or_404(mission_id, db)
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(mission, field, value)
    await db.commit()
    await db.refresh(mission)
    return mission


# ─── Status Transitions ───────────────────────────────────────────────────────

@router.post("/{mission_id}/accept", response_model=MissionResponse)
async def accept_mission(
    mission_id: uuid.UUID,
    db: DbDep,
    current_user: CurrentUser,
):
    """Driver accepts an assigned mission."""
    mission = await _get_mission_or_404(mission_id, db)
    if mission.status != MissionStatus.pending.value:
        raise HTTPException(400, "Mission is not in pending state")
    mission.status = MissionStatus.accepted.value
    mission.accepted_at = datetime.now(timezone.utc)

    # Mark driver as on_mission
    if mission.driver_id:
        driver_result = await db.execute(select(Driver).where(Driver.id == mission.driver_id))
        driver = driver_result.scalar_one_or_none()
        if driver:
            driver.status = DriverStatus.on_mission.value
    # Mark ambulance as dispatched
    if mission.ambulance_id:
        amb_result = await db.execute(select(Ambulance).where(Ambulance.id == mission.ambulance_id))
        ambulance = amb_result.scalar_one_or_none()
        if ambulance:
            ambulance.status = AmbulanceStatus.dispatched.value

    await db.commit()
    await db.refresh(mission)

    await dispatch_manager.broadcast({
        "event": "mission_accepted",
        "mission_id": str(mission_id),
        "driver_id": str(mission.driver_id),
    })
    return mission


@router.post("/{mission_id}/reject", response_model=MissionResponse)
async def reject_mission(
    mission_id: uuid.UUID,
    db: DbDep,
    _: CurrentUser,
):
    """Driver rejects a mission — returns to pending for reassignment."""
    mission = await _get_mission_or_404(mission_id, db)
    if mission.status not in (MissionStatus.pending.value, MissionStatus.accepted.value):
        raise HTTPException(400, "Cannot reject mission in its current state")
    mission.status = MissionStatus.pending.value
    mission.driver_id = None
    mission.ambulance_id = None
    await db.commit()
    await db.refresh(mission)
    await dispatch_manager.broadcast({"event": "mission_needs_reassignment", "mission_id": str(mission_id)})
    return mission


@router.post("/{mission_id}/en-route", response_model=MissionResponse)
async def mission_en_route(mission_id: uuid.UUID, db: DbDep, _: CurrentUser):
    """Driver has departed — mission is en_route."""
    mission = await _get_mission_or_404(mission_id, db)
    if mission.status != MissionStatus.accepted.value:
        raise HTTPException(400, "Mission must be accepted before going en-route")
    mission.status = MissionStatus.en_route.value
    mission.pickup_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(mission)
    await dispatch_manager.broadcast({"event": "mission_en_route", "mission_id": str(mission_id)})
    return mission


@router.post("/{mission_id}/arrived", response_model=MissionResponse)
async def mission_arrived(mission_id: uuid.UUID, db: DbDep, _: CurrentUser):
    """Ambulance arrived at hospital — calculate response time."""
    mission = await _get_mission_or_404(mission_id, db)
    if mission.status != MissionStatus.en_route.value:
        raise HTTPException(400, "Mission must be en_route before arriving")
    now = datetime.now(timezone.utc)
    mission.status = MissionStatus.arrived.value
    mission.arrived_at = now

    # Calculate response time from dispatch to arrival
    if mission.dispatched_at:
        dispatched = mission.dispatched_at.replace(tzinfo=timezone.utc) if mission.dispatched_at.tzinfo is None else mission.dispatched_at
        delta = now - dispatched
        mission.response_time_min = round(delta.total_seconds() / 60, 2)

    await db.commit()
    await db.refresh(mission)
    return mission


@router.post("/{mission_id}/complete", response_model=MissionResponse)
async def complete_mission(mission_id: uuid.UUID, db: DbDep, _: CurrentUser):
    """Mark mission complete and free up driver/ambulance."""
    mission = await _get_mission_or_404(mission_id, db)
    if mission.status != MissionStatus.arrived.value:
        raise HTTPException(400, "Mission must be in arrived state to complete")
    mission.status = MissionStatus.complete.value

    # Free driver
    if mission.driver_id:
        driver_result = await db.execute(select(Driver).where(Driver.id == mission.driver_id))
        driver = driver_result.scalar_one_or_none()
        if driver:
            driver.status = DriverStatus.available.value
            driver.total_missions = (driver.total_missions or 0) + 1
            if mission.response_time_min:
                prev_avg = float(driver.avg_response_min or 0)
                n = driver.total_missions
                driver.avg_response_min = round(
                    (prev_avg * (n - 1) + float(mission.response_time_min)) / n, 2
                )

    # Free ambulance
    if mission.ambulance_id:
        amb_result = await db.execute(select(Ambulance).where(Ambulance.id == mission.ambulance_id))
        ambulance = amb_result.scalar_one_or_none()
        if ambulance:
            ambulance.status = AmbulanceStatus.idle.value

    await db.commit()
    await db.refresh(mission)

    await dispatch_manager.broadcast({
        "event": "mission_complete",
        "mission_id": str(mission_id),
        "response_time_min": float(mission.response_time_min or 0),
    })
    return mission


@router.post("/{mission_id}/cancel", response_model=MissionResponse)
async def cancel_mission(
    mission_id: uuid.UUID,
    db: DbDep,
    _: Annotated[User, Depends(require_role("admin", "dispatcher"))],
):
    """Cancel a mission (dispatcher / admin only)."""
    mission = await _get_mission_or_404(mission_id, db)
    if mission.status in (MissionStatus.complete.value, MissionStatus.cancelled.value):
        raise HTTPException(400, "Mission is already closed")
    mission.status = MissionStatus.cancelled.value

    # Free resources
    if mission.driver_id:
        driver_result = await db.execute(select(Driver).where(Driver.id == mission.driver_id))
        driver = driver_result.scalar_one_or_none()
        if driver:
            driver.status = DriverStatus.available.value
    if mission.ambulance_id:
        amb_result = await db.execute(select(Ambulance).where(Ambulance.id == mission.ambulance_id))
        ambulance = amb_result.scalar_one_or_none()
        if ambulance:
            ambulance.status = AmbulanceStatus.idle.value

    await db.commit()
    await db.refresh(mission)
    return mission
