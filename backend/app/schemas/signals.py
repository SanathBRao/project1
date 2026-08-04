"""Pydantic schemas for traffic signals and junctions."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


# ─── Signal ───────────────────────────────────────────────────────────────────

class SignalUpdate(BaseModel):
    """Payload for PATCH /signals/{id} — partial update."""
    state: Optional[str] = None         # GREEN | RED | ORANGE
    mode: Optional[str] = None          # normal | priority | manual
    queue_count: Optional[int] = None
    green_duration_s: Optional[int] = None
    red_duration_s: Optional[int] = None


class SignalResponse(BaseModel):
    id: uuid.UUID
    junction_id: uuid.UUID
    state: str
    mode: str
    queue_count: int
    green_duration_s: int
    red_duration_s: int
    last_changed_at: datetime
    override_by: Optional[uuid.UUID]

    class Config:
        from_attributes = True


# ─── Junction ─────────────────────────────────────────────────────────────────

class JunctionResponse(BaseModel):
    id: uuid.UUID
    junction_code: str
    name: str
    lat: float
    lng: float
    area: Optional[str]
    microphone_count: int
    ir_sensor_count: int
    esp32_id: Optional[str]
    is_active: bool

    class Config:
        from_attributes = True


class JunctionWithSignal(JunctionResponse):
    signal: Optional[SignalResponse] = None
