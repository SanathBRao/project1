import enum
from datetime import datetime
import uuid

from sqlalchemy import Boolean, Column, DateTime, String

from app.database import Base
from app.models.types import GUID


class UserRole(str, enum.Enum):
    admin = "admin"
    ambulance = "ambulance"
    dispatch = "dispatch"
    # Legacy aliases
    driver = "driver"
    dispatcher = "dispatcher"


class User(Base):
    __tablename__ = "users"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, nullable=True)
    phone = Column(String(20), unique=True, nullable=True)
    password_hash = Column(String, nullable=False)
    role = Column(String(20), nullable=False, default=UserRole.ambulance.value)
    badge_id = Column(String(50), nullable=True)
    ambulance_id = Column(String(50), nullable=True)
    hospital_name = Column(String(150), nullable=True)
    department = Column(String(150), nullable=True)
    vehicle_model = Column(String(100), nullable=True)
    station_id = Column(String(50), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
