"""Pydantic schemas for analytics / reporting API."""
from __future__ import annotations

from datetime import date
from typing import List, Optional

from pydantic import BaseModel


class DailyMissionCount(BaseModel):
    day: date
    total: int
    completed: int
    cancelled: int


class DriverStat(BaseModel):
    driver_code: str
    driver_name: str
    total_missions: int
    avg_response_min: Optional[float]


class AnalyticsSummary(BaseModel):
    total_missions: int
    completed_missions: int
    avg_response_min: Optional[float]
    total_ai_detections: int
    false_positives: int
    active_corridors: int
    daily_breakdown: List[DailyMissionCount]
    top_drivers: List[DriverStat]
