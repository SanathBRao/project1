"""Router: traffic signals and junctions."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.dependencies import get_current_user, require_role
from app.models.infrastructure import Junction, SignalMode, SignalState, TrafficSignal
from app.models.user import User
from app.schemas.signals import JunctionWithSignal, SignalResponse, SignalUpdate
from app.websocket.connection_manager import manager as traffic_manager

router = APIRouter(prefix="/signals", tags=["signals"])

DbDep = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


# ─── Junctions ────────────────────────────────────────────────────────────────

@router.get("/junctions", response_model=List[JunctionWithSignal])
async def list_junctions(db: DbDep, _: CurrentUser):
    """Return all junctions with their current signal state."""
    stmt = (
        select(Junction)
        .options(selectinload(Junction.signal))
        .order_by(Junction.junction_code)
    )
    rows = (await db.execute(stmt)).scalars().all()
    return list(rows)


@router.get("/junctions/{junction_id}", response_model=JunctionWithSignal)
async def get_junction(junction_id: uuid.UUID, db: DbDep, _: CurrentUser):
    stmt = (
        select(Junction)
        .options(selectinload(Junction.signal))
        .where(Junction.id == junction_id)
    )
    junction = (await db.execute(stmt)).scalar_one_or_none()
    if not junction:
        raise HTTPException(404, "Junction not found")
    return junction


# ─── Signals ──────────────────────────────────────────────────────────────────

@router.get("", response_model=List[SignalResponse])
async def list_signals(db: DbDep, _: CurrentUser):
    """Return all current signal states."""
    rows = (await db.execute(select(TrafficSignal))).scalars().all()
    return list(rows)


@router.get("/{signal_id}", response_model=SignalResponse)
async def get_signal(signal_id: uuid.UUID, db: DbDep, _: CurrentUser):
    result = await db.execute(select(TrafficSignal).where(TrafficSignal.id == signal_id))
    signal = result.scalar_one_or_none()
    if not signal:
        raise HTTPException(404, "Signal not found")
    return signal


@router.patch("/{signal_id}", response_model=SignalResponse)
async def update_signal(
    signal_id: uuid.UUID,
    body: SignalUpdate,
    db: DbDep,
    current_user: Annotated[User, Depends(require_role("admin", "dispatcher"))],
):
    """
    Manually override a signal state (admin / dispatcher).
    Sets mode=manual and records who overrode it.
    """
    result = await db.execute(select(TrafficSignal).where(TrafficSignal.id == signal_id))
    signal = result.scalar_one_or_none()
    if not signal:
        raise HTTPException(404, "Signal not found")

    updates = body.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(signal, field, value)

    # Mark as manual override
    signal.mode = SignalMode.manual.value
    signal.override_by = current_user.id
    signal.last_changed_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(signal)

    # Push updated state to Traffic AI Dashboard via WebSocket
    await traffic_manager.broadcast({
        "event": "signal_updated",
        "signal_id": str(signal_id),
        "junction_id": str(signal.junction_id),
        "state": signal.state,
        "mode": signal.mode,
    })
    return signal


@router.post("/{signal_id}/priority", response_model=SignalResponse)
async def set_priority_mode(
    signal_id: uuid.UUID,
    db: DbDep,
    _: CurrentUser,
):
    """
    Set a signal to priority (GREEN) mode for corridor activation.
    Called internally by the corridor router.
    """
    result = await db.execute(select(TrafficSignal).where(TrafficSignal.id == signal_id))
    signal = result.scalar_one_or_none()
    if not signal:
        raise HTTPException(404, "Signal not found")

    signal.state = SignalState.GREEN.value
    signal.mode = SignalMode.priority.value
    signal.last_changed_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(signal)

    await traffic_manager.broadcast({
        "event": "signal_priority",
        "signal_id": str(signal_id),
        "junction_id": str(signal.junction_id),
        "state": signal.state,
    })
    return signal


@router.post("/{signal_id}/restore", response_model=SignalResponse)
async def restore_signal(
    signal_id: uuid.UUID,
    db: DbDep,
    _: CurrentUser,
):
    """Restore a signal to normal mode after corridor is cleared."""
    result = await db.execute(select(TrafficSignal).where(TrafficSignal.id == signal_id))
    signal = result.scalar_one_or_none()
    if not signal:
        raise HTTPException(404, "Signal not found")

    signal.mode = SignalMode.normal.value
    signal.override_by = None
    signal.last_changed_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(signal)

    await traffic_manager.broadcast({
        "event": "signal_restored",
        "signal_id": str(signal_id),
        "junction_id": str(signal.junction_id),
        "mode": signal.mode,
    })
    return signal
