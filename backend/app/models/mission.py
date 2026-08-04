import enum
from datetime import datetime
import uuid

from sqlalchemy import Column, DateTime, ForeignKey, Integer, Numeric, String, Text, JSON

from app.database import Base
from app.models.types import GUID


class MissionStatus(str, enum.Enum):
    pending = "pending"
    accepted = "accepted"
    en_route = "en_route"
    arrived = "arrived"
    complete = "complete"
    cancelled = "cancelled"


class MissionPriority(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class CorridorStatus(str, enum.Enum):
    active = "active"
    completed = "completed"
    aborted = "aborted"


class EmergencyMission(Base):
    __tablename__ = "emergency_missions"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    mission_code = Column(String(20), unique=True, nullable=False)
    ambulance_id = Column(GUID(), ForeignKey("ambulances.id"))
    driver_id = Column(GUID(), ForeignKey("drivers.id"))
    hospital_id = Column(GUID(), ForeignKey("hospitals.id"))
    dispatched_by = Column(GUID(), ForeignKey("users.id"))
    status = Column(String(20), nullable=False, default=MissionStatus.pending.value)
    priority = Column(String(20), nullable=False, default=MissionPriority.high.value)
    patient_condition = Column(Text)
    pickup_lat = Column(Numeric(10, 7))
    pickup_lng = Column(Numeric(10, 7))
    pickup_address = Column(Text)
    dispatched_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow)
    accepted_at = Column(DateTime(timezone=True))
    pickup_at = Column(DateTime(timezone=True))
    arrived_at = Column(DateTime(timezone=True))
    response_time_min = Column(Numeric(5, 2))
    ai_confidence = Column(Numeric(5, 2))
    notes = Column(Text)


class GreenCorridorSession(Base):
    __tablename__ = "green_corridor_sessions"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    mission_id = Column(GUID(), ForeignKey("emergency_missions.id"), nullable=False)
    ambulance_id = Column(GUID(), ForeignKey("ambulances.id"), nullable=False)
    junction_sequence = Column(JSON, nullable=False, default=list)
    status = Column(String(20), nullable=False, default=CorridorStatus.active.value)
    activated_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow)
    completed_at = Column(DateTime(timezone=True))
    total_duration_s = Column(Integer)
    delay_saved_min = Column(Numeric(5, 2))
    signals_overridden = Column(Integer, nullable=False, default=0)
