"""
Driver WebSocket Hub  —  ws/driver/{ambulance_id}

Each ambulance driver connects here. The hub:
- Keeps a per-driver connection registry (ambulance_id → WebSocket)
- Receives GPS position updates from the driver
- Allows the backend to push mission assignments and corridor events to a specific driver
"""
from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import Dict

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.database import AsyncSessionLocal
from app.models.fleet import Ambulance

logger = logging.getLogger(__name__)
router = APIRouter(tags=["websocket"])


class DriverConnectionManager:
    """Maps ambulance_id (str) → WebSocket for targeted messaging."""

    def __init__(self) -> None:
        self._connections: Dict[str, WebSocket] = {}

    async def connect(self, ambulance_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        # Disconnect any existing stale session for this ambulance
        if ambulance_id in self._connections:
            try:
                await self._connections[ambulance_id].close()
            except Exception:
                pass
        self._connections[ambulance_id] = websocket
        logger.info("Driver connected: %s  (total: %d)", ambulance_id, len(self._connections))

    def disconnect(self, ambulance_id: str) -> None:
        self._connections.pop(ambulance_id, None)
        logger.info("Driver disconnected: %s  (total: %d)", ambulance_id, len(self._connections))

    async def send_to_driver(self, ambulance_id: str, message: dict) -> None:
        ws = self._connections.get(ambulance_id)
        if ws:
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                self.disconnect(ambulance_id)

    async def broadcast(self, message: dict) -> None:
        """Broadcast to ALL connected drivers (e.g. system-wide alerts)."""
        dead: list[str] = []
        for amb_id, ws in self._connections.items():
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                dead.append(amb_id)
        for amb_id in dead:
            self.disconnect(amb_id)

    @property
    def online_count(self) -> int:
        return len(self._connections)


driver_manager = DriverConnectionManager()


@router.websocket("/ws/driver/{ambulance_id}")
async def driver_websocket(websocket: WebSocket, ambulance_id: str):
    """
    Persistent WebSocket connection for a single ambulance driver.

    Client → Server messages (JSON):
      { "type": "gps_update", "lat": 12.971, "lng": 77.594 }
      { "type": "ping" }

    Server → Client messages (JSON):
      { "event": "mission_assigned", "mission": {...} }
      { "event": "corridor_activated", "junction_sequence": [...] }
      { "event": "pong" }
    """
    await driver_manager.connect(ambulance_id, websocket)
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                continue

            msg_type = data.get("type")

            if msg_type == "ping":
                await websocket.send_text(json.dumps({"event": "pong"}))

            elif msg_type == "gps_update":
                lat = data.get("lat")
                lng = data.get("lng")
                speed = data.get("speed", 60)
                heading = data.get("heading", 90)
                if lat is not None and lng is not None:
                    # Update live state feed
                    try:
                        from app.simulation.live_feed import live_feed
                        live_feed.set_driver_telemetry(ambulance_id, lat, lng, speed, heading)
                    except Exception:
                        pass

                    # Persist GPS position to ambulance record
                    async with AsyncSessionLocal() as db:
                        result = await db.execute(
                            select(Ambulance).where(Ambulance.unit_code == ambulance_id)
                        )
                        ambulance = result.scalar_one_or_none()
                        if ambulance:
                            ambulance.last_lat = lat
                            ambulance.last_lng = lng
                            ambulance.last_gps_at = datetime.now(timezone.utc)
                            await db.commit()

                await websocket.send_text(json.dumps({"event": "gps_ack", "lat": lat, "lng": lng}))

            elif msg_type == "siren_event":
                siren_active = data.get("siren_active", False)
                try:
                    from app.simulation.live_feed import live_feed
                    live_feed.set_siren_trigger(ambulance_id, siren_active)
                except Exception:
                    pass
                await websocket.send_text(json.dumps({"event": "siren_ack", "siren_active": siren_active}))

    except WebSocketDisconnect:
        driver_manager.disconnect(ambulance_id)
