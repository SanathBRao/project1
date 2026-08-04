"""
Dispatch WebSocket Hub  —  ws/dispatch

All Dispatch Dashboard browser tabs connect here.
The hub:
- Maintains a list of active dispatch connections
- Broadcasts mission lifecycle events (created, accepted, en-route, complete, etc.)
- Broadcasts corridor activations and signal override events
- Accepts "subscribe" messages from clients to filter by event type (future)
"""
from __future__ import annotations

import asyncio
import json
import logging
from typing import List

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import func, select

from app.database import AsyncSessionLocal
from app.models.fleet import Ambulance, AmbulanceStatus, Driver, DriverStatus
from app.models.mission import EmergencyMission, MissionStatus

logger = logging.getLogger(__name__)
router = APIRouter(tags=["websocket"])


class DispatchConnectionManager:
    def __init__(self) -> None:
        self._connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections.append(websocket)
        logger.info("Dispatch client connected  (total: %d)", len(self._connections))

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self._connections:
            self._connections.remove(websocket)
        logger.info("Dispatch client disconnected  (total: %d)", len(self._connections))

    async def broadcast(self, message: dict) -> None:
        dead: list[WebSocket] = []
        text = json.dumps(message)
        for ws in self._connections:
            try:
                await ws.send_text(text)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)

    @property
    def online_count(self) -> int:
        return len(self._connections)


dispatch_manager = DispatchConnectionManager()


async def _build_dashboard_snapshot() -> dict:
    """
    Build a lightweight snapshot pushed to dispatch clients every 5 s.
    Contains fleet counts and active mission counts.
    """
    async with AsyncSessionLocal() as db:
        active_missions = (await db.execute(
            select(func.count(EmergencyMission.id)).where(
                EmergencyMission.status.in_([
                    MissionStatus.accepted.value,
                    MissionStatus.en_route.value,
                    MissionStatus.arrived.value,
                ])
            )
        )).scalar_one() or 0

        pending_missions = (await db.execute(
            select(func.count(EmergencyMission.id)).where(
                EmergencyMission.status == MissionStatus.pending.value
            )
        )).scalar_one() or 0

        total_ambulances = (await db.execute(
            select(func.count(Ambulance.id))
        )).scalar_one() or 0

        available_ambulances = (await db.execute(
            select(func.count(Ambulance.id)).where(
                Ambulance.status == AmbulanceStatus.idle.value
            )
        )).scalar_one() or 0

        available_drivers = (await db.execute(
            select(func.count(Driver.id)).where(
                Driver.status == DriverStatus.available.value
            )
        )).scalar_one() or 0

    return {
        "event": "dashboard_snapshot",
        "active_missions": active_missions,
        "pending_missions": pending_missions,
        "total_ambulances": total_ambulances,
        "available_ambulances": available_ambulances,
        "available_drivers": available_drivers,
    }


@router.websocket("/ws/dispatch")
async def dispatch_websocket(websocket: WebSocket):
    """
    Persistent WebSocket for the Dispatch Control Dashboard.

    Server → Client push events (JSON):
      { "event": "dashboard_snapshot", "active_missions": 2, ... }   — every 5 s
      { "event": "mission_created", "mission": {...} }
      { "event": "mission_accepted", "mission_id": "...", "driver_id": "..." }
      { "event": "mission_en_route", "mission_id": "..." }
      { "event": "mission_complete", "mission_id": "...", "response_time_min": 4.2 }
      { "event": "mission_needs_reassignment", "mission_id": "..." }
      { "event": "corridor_activated", "corridor_id": "...", ... }
      { "event": "corridor_completed", "corridor_id": "...", ... }

    Client → Server messages:
      { "type": "ping" }
    """
    await dispatch_manager.connect(websocket)

    # Send an immediate snapshot on connect
    try:
        snapshot = await _build_dashboard_snapshot()
        await websocket.send_text(json.dumps(snapshot))
    except Exception:
        pass

    try:
        while True:
            # Use wait_for so we can also run the 5-second periodic push
            try:
                raw = await asyncio.wait_for(websocket.receive_text(), timeout=5.0)
                data = json.loads(raw)
                if data.get("type") == "ping":
                    await websocket.send_text(json.dumps({"event": "pong"}))
            except asyncio.TimeoutError:
                # Periodic snapshot push
                snapshot = await _build_dashboard_snapshot()
                await websocket.send_text(json.dumps(snapshot))

    except WebSocketDisconnect:
        dispatch_manager.disconnect(websocket)
    except Exception as exc:
        logger.warning("Dispatch WS error: %s", exc)
        dispatch_manager.disconnect(websocket)
