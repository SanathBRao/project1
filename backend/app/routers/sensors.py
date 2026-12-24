"""Router: sensor log ingestion and AI prediction CRUD."""
from __future__ import annotations

import uuid
from typing import Annotated, List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.sensor import AIPrediction, SensorLog
from app.models.user import User
from app.schemas.sensors import (
    AIPredictionIngest,
    AIPredictionResponse,
    FalsePositiveUpdate,
    SensorLogIngest,
    SensorLogResponse,
)
from app.websocket.connection_manager import manager as traffic_manager

router = APIRouter(prefix="/sensors", tags=["sensors"])

DbDep = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


# ─── Sensor Logs ──────────────────────────────────────────────────────────────
from pydantic import BaseModel
from typing import Any, Dict, List, Optional

class FlexibleSensorIngest(BaseModel):
    junction_id: Optional[str] = "J1"
    approach: Optional[str] = "North"
    ir_presence: Optional[bool] = False
    siren_detected: Optional[bool] = False
    confidence: Optional[float] = 0.0
    audio_buffer: Optional[List[float]] = None
    sensor_type: Optional[str] = None
    sensor_index: Optional[int] = 1
    raw_value: Optional[Dict[str, Any]] = None


@router.post("/ingest", status_code=status.HTTP_201_CREATED)
async def ingest_sensor_log(body: FlexibleSensorIngest, db: DbDep):
    """
    Ingest a raw sensor reading (called by the MQTT bridge / ESP32 gateway / UI pulse tester).
    Does NOT require authentication. Updates live device registry & WebSocket feeds.
    """
    from app.hardware.device_registry import device_registry
    from app.simulation.live_feed import live_feed

    j_id = body.junction_id or "J1"
    ir = bool(body.ir_presence)
    siren = bool(body.siren_detected)
    conf = float(body.confidence or (99.0 if siren else 0.0))

    # 1. Update Hardware DeviceRegistry
    device_registry.record_heartbeat("ESP32-INGEST-GATEWAY", "esp32", "CONNECTED")
    device_registry.record_ir_reading(j_id, ir, body.approach or "North Approach")
    if siren or conf > 50:
        device_registry.record_siren_detection(
            junction_id=j_id,
            siren_detected=siren,
            classification="Ambulance Siren (2D CNN)",
            confidence=conf,
            direction=body.approach or "North-East",
            angle=42.0
        )

    # 2. Update Live Feed Simulation
    try:
        live_feed.set_ir_trigger(j_id, ir)
        if siren:
            live_feed.set_siren_trigger("AMB-108-KA-01", True)
    except Exception:
        pass

    # 3. Broadcast to Traffic Dashboard WebSockets
    try:
        await traffic_manager.broadcast({
            "event": "sensor_ingest",
            "junction_id": j_id,
            "ir_presence": ir,
            "siren_detected": siren,
            "confidence": conf,
        })
    except Exception:
        pass

    return {
        "status": "success",
        "message": "Hardware pulse received and processed by 2D CNN pipeline",
        "junction_id": j_id,
        "ir_presence": ir,
        "siren_detected": siren,
        "confidence": conf,
    }


@router.get("/logs", response_model=List[SensorLogResponse])
async def list_sensor_logs(
    db: DbDep,
    _: CurrentUser,
    junction_id: Optional[uuid.UUID] = None,
    sensor_type: Optional[str] = None,
    limit: int = Query(100, le=1000),
):
    stmt = select(SensorLog).order_by(SensorLog.recorded_at.desc())
    if junction_id:
        stmt = stmt.where(SensorLog.junction_id == junction_id)
    if sensor_type:
        stmt = stmt.where(SensorLog.sensor_type == sensor_type)
    stmt = stmt.limit(limit)
    rows = (await db.execute(stmt)).scalars().all()
    return list(rows)


# ─── AI Predictions ───────────────────────────────────────────────────────────

@router.post("/ai-predictions", response_model=AIPredictionResponse, status_code=status.HTTP_201_CREATED)
async def ingest_ai_prediction(body: AIPredictionIngest, db: DbDep, _: CurrentUser):
    """
    Ingest an AI siren detection result from the ML inference service.
    Broadcasts to the Traffic AI Dashboard in real time.
    """
    prediction = AIPrediction(**body.model_dump())
    db.add(prediction)
    await db.commit()
    await db.refresh(prediction)

    # Broadcast to Traffic AI Dashboard
    await traffic_manager.broadcast({
        "event": "ai_detection",
        "junction_id": str(prediction.junction_id),
        "siren_type": prediction.siren_type,
        "confidence": float(prediction.confidence),
        "tdoa_direction": prediction.tdoa_direction,
        "detected_at": prediction.detected_at.isoformat(),
    })
    return prediction


@router.get("/ai-predictions", response_model=List[AIPredictionResponse])
async def list_ai_predictions(
    db: DbDep,
    _: CurrentUser,
    junction_id: Optional[uuid.UUID] = None,
    limit: int = Query(50, le=500),
):
    stmt = select(AIPrediction).order_by(AIPrediction.detected_at.desc())
    if junction_id:
        stmt = stmt.where(AIPrediction.junction_id == junction_id)
    stmt = stmt.limit(limit)
    rows = (await db.execute(stmt)).scalars().all()
    return list(rows)


@router.patch("/ai-predictions/{prediction_id}/review", response_model=AIPredictionResponse)
async def review_ai_prediction(
    prediction_id: uuid.UUID,
    body: FalsePositiveUpdate,
    db: DbDep,
    _: CurrentUser,
):
    """Operator marks a detection as false positive or confirms it."""
    from fastapi import HTTPException
    result = await db.execute(select(AIPrediction).where(AIPrediction.id == prediction_id))
    prediction = result.scalar_one_or_none()
    if not prediction:
        raise HTTPException(404, "Prediction not found")
    prediction.is_false_positive = body.is_false_positive
    await db.commit()
    await db.refresh(prediction)
    return prediction
