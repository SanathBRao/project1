"""Pydantic schemas for green corridor sessions."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class CorridorActivate(BaseModel):
    """Body for POST /corridor/activate."""
    mission_id: uuid.UUID
    ambulance_id: uuid.UUID
    junction_sequence: List[str] = []   # e.g. ["J2", "J3", "J5"]


class CorridorComplete(BaseModel):
    """Body for POST /corridor/{id}/complete."""
    delay_saved_min: Optional[float] = None


class CorridorResponse(BaseModel):
    id: uuid.UUID
    mission_id: uuid.UUID
    ambulance_id: uuid.UUID
    junction_sequence: List[str]
    status: str
    activated_at: datetime
    completed_at: Optional[datetime]
    total_duration_s: Optional[int]
    delay_saved_min: Optional[float]
    signals_overridden: int

    class Config:
        from_attributes = True
