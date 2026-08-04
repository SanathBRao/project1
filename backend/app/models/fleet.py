import enum
from datetime import datetime
import uuid

from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.types import GUID


class DriverStatus(str, enum.Enum):
    available = "available"
    on_mission = "on_mission"
    off_duty = "off_duty"


class AmbulanceType(str, enum.Enum):
    ALS = "ALS"
    BLS = "BLS"
    neonatal = "neonatal"


class AmbulanceStatus(str, enum.Enum):
    idle = "idle"
    dispatched = "dispatched"
    maintenance = "maintenance"


class Driver(Base):
    __tablename__ = "drivers"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    user_id = Column(GUID(), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    driver_code = Column(String(20), unique=True, nullable=False)
    licence_number = Column(String(30))
    licence_type = Column(String(20))
    station = Column(String(100))
    status = Column(String(20), nullable=False, default=DriverStatus.available.value)
    total_missions = Column(Integer, nullable=False, default=0)
    avg_response_min = Column(Numeric(5, 2))

    user = relationship("User")


class Ambulance(Base):
    __tablename__ = "ambulances"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    unit_code = Column(String(20), unique=True, nullable=False)
    registration = Column(String(30))
    type = Column(String(20), nullable=False, default=AmbulanceType.ALS.value)
    status = Column(String(20), nullable=False, default=AmbulanceStatus.idle.value)
    current_driver_id = Column(GUID(), ForeignKey("drivers.id"))
    last_lat = Column(Numeric(10, 7))
    last_lng = Column(Numeric(10, 7))
    last_gps_at = Column(DateTime(timezone=True))
    last_service_date = Column(Date)

    driver = relationship("Driver")
