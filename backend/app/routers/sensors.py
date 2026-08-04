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

@router.post("/ingest", response_model=SensorLogResponse, status_code=status.HTTP_201_CREATED)
async def ingest_sensor_log(body: SensorLogIngest, db: DbDep, _: CurrentUser):
    """
    Ingest a raw sensor reading (called by the MQTT bridge / ESP32 gateway).
    Does NOT require authentication in production — protect with API key middleware.
    """
    log = SensorLog(**body.model_dump())
    db.add(log)
    await db.commit()
    await db.refresh(log)
    return log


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
