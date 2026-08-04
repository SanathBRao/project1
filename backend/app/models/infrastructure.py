import enum
from datetime import datetime
import uuid

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.types import GUID


class SignalState(str, enum.Enum):
    GREEN = "GREEN"
    RED = "RED"
    ORANGE = "ORANGE"


class SignalMode(str, enum.Enum):
    normal = "normal"
    priority = "priority"
    manual = "manual"


class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    name = Column(String(150), nullable=False)
    address = Column(Text)
    lat = Column(Numeric(10, 7), nullable=False)
    lng = Column(Numeric(10, 7), nullable=False)
    er_capacity = Column(Integer, default=10)
    er_available = Column(Integer, default=10)
    contact_phone = Column(String(20))
    is_active = Column(Boolean, nullable=False, default=True)


class Junction(Base):
    __tablename__ = "junctions"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    junction_code = Column(String(10), unique=True, nullable=False)
    name = Column(String(100), nullable=False)
    lat = Column(Numeric(10, 7), nullable=False)
    lng = Column(Numeric(10, 7), nullable=False)
    area = Column(String(100))
    microphone_count = Column(Integer, default=4)
    ir_sensor_count = Column(Integer, default=4)
    esp32_id = Column(String(50))
    is_active = Column(Boolean, nullable=False, default=True)

    signal = relationship("TrafficSignal", back_populates="junction", uselist=False)


class TrafficSignal(Base):
    __tablename__ = "traffic_signals"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    junction_id = Column(GUID(), ForeignKey("junctions.id", ondelete="CASCADE"), nullable=False)
    state = Column(String(10), nullable=False, default=SignalState.RED.value)
    mode = Column(String(10), nullable=False, default=SignalMode.normal.value)
    queue_count = Column(Integer, nullable=False, default=0)
    green_duration_s = Column(Integer, nullable=False, default=45)
    red_duration_s = Column(Integer, nullable=False, default=45)
    last_changed_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow)
    override_by = Column(GUID(), ForeignKey("users.id"))

    junction = relationship("Junction", back_populates="signal")
    overrider = relationship("User")
