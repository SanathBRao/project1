"""Pydantic schemas for emergency missions and green corridor sessions."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


# ─── Mission ──────────────────────────────────────────────────────────────────

class MissionCreate(BaseModel):
    ambulance_id: Optional[uuid.UUID] = None
    driver_id: Optional[uuid.UUID] = None
    hospital_id: Optional[uuid.UUID] = None
    priority: str = "high"
    patient_condition: Optional[str] = None
    pickup_lat: Optional[float] = None
    pickup_lng: Optional[float] = None
    pickup_address: Optional[str] = None
    ai_confidence: Optional[float] = None
    notes: Optional[str] = None


class MissionUpdate(BaseModel):
    ambulance_id: Optional[uuid.UUID] = None
    driver_id: Optional[uuid.UUID] = None
    hospital_id: Optional[uuid.UUID] = None
    priority: Optional[str] = None
    patient_condition: Optional[str] = None
    pickup_lat: Optional[float] = None
    pickup_lng: Optional[float] = None
    pickup_address: Optional[str] = None
    notes: Optional[str] = None


class MissionResponse(BaseModel):
    id: uuid.UUID
    mission_code: str
    ambulance_id: Optional[uuid.UUID]
    driver_id: Optional[uuid.UUID]
    hospital_id: Optional[uuid.UUID]
    dispatched_by: Optional[uuid.UUID]
    status: str
    priority: str
    patient_condition: Optional[str]
    pickup_lat: Optional[float]
    pickup_lng: Optional[float]
    pickup_address: Optional[str]
    dispatched_at: datetime
    accepted_at: Optional[datetime]
    pickup_at: Optional[datetime]
    arrived_at: Optional[datetime]
    response_time_min: Optional[float]
    ai_confidence: Optional[float]
    notes: Optional[str]

    class Config:
        from_attributes = True


class MissionList(BaseModel):
    total: int
    items: List[MissionResponse]
