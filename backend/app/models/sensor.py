import enum
from datetime import datetime
import uuid

from sqlalchemy import BigInteger, Boolean, Column, DateTime, ForeignKey, Numeric, SmallInteger, String, Text, JSON

from app.database import Base
from app.models.types import GUID


class SensorType(str, enum.Enum):
    microphone = "microphone"
    ir = "ir"
    esp32 = "esp32"
    gps = "gps"


class SensorLog(Base):
    __tablename__ = "sensor_logs"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    junction_id = Column(GUID(), ForeignKey("junctions.id"), nullable=False)
    sensor_type = Column(String(20), nullable=False)
    sensor_index = Column(SmallInteger, default=1)
    raw_value = Column(JSON, nullable=False, default=dict)
    recorded_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow)


class AIPrediction(Base):
    __tablename__ = "ai_predictions"

    id = Column(GUID(), primary_key=True, default=uuid.uuid4)
    junction_id = Column(GUID(), ForeignKey("junctions.id"), nullable=False)
    mission_id = Column(GUID(), ForeignKey("emergency_missions.id"))
    model_version = Column(String(30), nullable=False, default="CNN-LSTM-v1.0")
    feature_type = Column(String(20), nullable=False, default="MFCC")
    siren_type = Column(String(50))
    confidence = Column(Numeric(5, 2), nullable=False)
    tdoa_angle_deg = Column(Numeric(6, 2))
    tdoa_direction = Column(String(20))
    is_false_positive = Column(Boolean, nullable=False, default=False)
    detected_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow)
    raw_audio_path = Column(Text)
