"""Pydantic schemas for sensor logs and AI predictions."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel


# ─── Sensor Logs ──────────────────────────────────────────────────────────────

class SensorLogIngest(BaseModel):
    """Single sensor reading from an ESP32 or other device."""
    junction_id: uuid.UUID
    sensor_type: str          # microphone | ir | esp32 | gps
    sensor_index: int = 1
    raw_value: Dict[str, Any] = {}


class SensorLogResponse(BaseModel):
    id: int
    junction_id: uuid.UUID
    sensor_type: str
    sensor_index: int
    raw_value: Dict[str, Any]
    recorded_at: datetime

    class Config:
        from_attributes = True


# ─── AI Predictions ───────────────────────────────────────────────────────────

class AIPredictionIngest(BaseModel):
    """Output of the CNN-LSTM siren detection model."""
    model_config = {"protected_namespaces": ()}

    junction_id: uuid.UUID
    mission_id: Optional[uuid.UUID] = None
    model_version: str = "CNN-LSTM-v1.0"
    feature_type: str = "MFCC"
    siren_type: Optional[str] = None
    confidence: float
    tdoa_angle_deg: Optional[float] = None
    tdoa_direction: Optional[str] = None
    raw_audio_path: Optional[str] = None


class AIPredictionResponse(BaseModel):
    model_config = {"protected_namespaces": (), "from_attributes": True}

    id: uuid.UUID
    junction_id: uuid.UUID
    mission_id: Optional[uuid.UUID]
    model_version: str
    feature_type: str
    siren_type: Optional[str]
    confidence: float
    tdoa_angle_deg: Optional[float]
    tdoa_direction: Optional[str]
    is_false_positive: bool
    detected_at: datetime
    raw_audio_path: Optional[str]



class FalsePositiveUpdate(BaseModel):
    is_false_positive: bool
