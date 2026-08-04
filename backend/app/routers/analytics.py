"""Router: analytics and reports."""
from __future__ import annotations

from datetime import date, timedelta
from typing import Annotated, List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_role
from app.models.fleet import Driver
from app.models.mission import EmergencyMission, GreenCorridorSession, MissionStatus, CorridorStatus
from app.models.sensor import AIPrediction
from app.models.user import User
from app.schemas.analytics import AnalyticsSummary, DailyMissionCount, DriverStat

router = APIRouter(prefix="/analytics", tags=["analytics"])

DbDep = Annotated[AsyncSession, Depends(get_db)]
AdminOrDispatcher = Annotated[User, Depends(require_role("admin", "dispatcher"))]


@router.get("/summary", response_model=AnalyticsSummary)
async def get_analytics_summary(
    db: DbDep,
    _: AdminOrDispatcher,
    days: int = Query(7, ge=1, le=90, description="Number of days to look back"),
):
    """
    Aggregated analytics summary for the Dispatch Dashboard reports page.
    Returns total missions, completion rate, avg response time,
    AI detection stats, active corridors, daily breakdown, and top drivers.
    """
    since = date.today() - timedelta(days=days)
    since_dt = f"{since.isoformat()}T00:00:00Z"

    # ── Total missions in window ──────────────────────────────────────────────
    total_missions = (await db.execute(
        select(func.count(EmergencyMission.id)).where(
            EmergencyMission.dispatched_at >= since_dt
        )
    )).scalar_one() or 0

    completed_missions = (await db.execute(
        select(func.count(EmergencyMission.id)).where(
            EmergencyMission.dispatched_at >= since_dt,
            EmergencyMission.status == MissionStatus.complete.value,
        )
    )).scalar_one() or 0

    avg_response = (await db.execute(
        select(func.avg(EmergencyMission.response_time_min)).where(
            EmergencyMission.dispatched_at >= since_dt,
            EmergencyMission.status == MissionStatus.complete.value,
        )
    )).scalar_one()

    # ── AI Predictions ────────────────────────────────────────────────────────
    total_ai = (await db.execute(
        select(func.count(AIPrediction.id)).where(
            AIPrediction.detected_at >= since_dt
        )
    )).scalar_one() or 0

    false_positives = (await db.execute(
        select(func.count(AIPrediction.id)).where(
            AIPrediction.detected_at >= since_dt,
            AIPrediction.is_false_positive == True,  # noqa: E712
        )
    )).scalar_one() or 0

    # ── Active Corridors ──────────────────────────────────────────────────────
    active_corridors = (await db.execute(
        select(func.count(GreenCorridorSession.id)).where(
            GreenCorridorSession.status == CorridorStatus.active.value
        )
    )).scalar_one() or 0

    # ── Daily breakdown ───────────────────────────────────────────────────────
    daily_breakdown: List[DailyMissionCount] = []
    for i in range(days):
        day = since + timedelta(days=i)
        day_start = f"{day.isoformat()}T00:00:00Z"
        day_end = f"{(day + timedelta(days=1)).isoformat()}T00:00:00Z"

        day_total = (await db.execute(
            select(func.count(EmergencyMission.id)).where(
                EmergencyMission.dispatched_at >= day_start,
                EmergencyMission.dispatched_at < day_end,
            )
        )).scalar_one() or 0

        day_completed = (await db.execute(
            select(func.count(EmergencyMission.id)).where(
                EmergencyMission.dispatched_at >= day_start,
                EmergencyMission.dispatched_at < day_end,
                EmergencyMission.status == MissionStatus.complete.value,
            )
        )).scalar_one() or 0

        day_cancelled = (await db.execute(
            select(func.count(EmergencyMission.id)).where(
                EmergencyMission.dispatched_at >= day_start,
                EmergencyMission.dispatched_at < day_end,
                EmergencyMission.status == MissionStatus.cancelled.value,
            )
        )).scalar_one() or 0

        daily_breakdown.append(DailyMissionCount(
            day=day,
            total=day_total,
            completed=day_completed,
            cancelled=day_cancelled,
        ))

    # ── Top Drivers ───────────────────────────────────────────────────────────
    from app.models.user import User as UserModel
    drv_rows = (await db.execute(
        select(Driver, UserModel.name)
        .join(UserModel, Driver.user_id == UserModel.id)
        .order_by(Driver.total_missions.desc())
        .limit(10)
    )).all()

    top_drivers: List[DriverStat] = [
        DriverStat(
            driver_code=drv.driver_code,
            driver_name=name,
            total_missions=drv.total_missions,
            avg_response_min=float(drv.avg_response_min) if drv.avg_response_min else None,
        )
        for drv, name in drv_rows
    ]

    return AnalyticsSummary(
        total_missions=total_missions,
        completed_missions=completed_missions,
        avg_response_min=float(avg_response) if avg_response else None,
        total_ai_detections=total_ai,
        false_positives=false_positives,
        active_corridors=active_corridors,
        daily_breakdown=daily_breakdown,
        top_drivers=top_drivers,
    )
