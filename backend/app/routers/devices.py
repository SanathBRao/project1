"""
Device & Hardware Telemetry REST Router
Exposes endpoints for device heartbeats, sensor readings, and live hardware statuses.
"""
from typing import Dict, Any, Optional, List
from pydantic import BaseModel, Field
from fastapi import APIRouter, HTTPException, status

from app.hardware.device_registry import device_registry

router = APIRouter(prefix="/api", tags=["devices"])


class HeartbeatPayload(BaseModel):
    deviceId: str = Field(..., example="ESP32-JUNCTION-01")
    deviceType: Optional[str] = Field("esp32", example="esp32")
    status: Optional[str] = Field("online", example="online")
    telemetry: Optional[Dict[str, Any]] = None


class IRReadingPayload(BaseModel):
    junctionId: str = Field("J1", example="J1")
    vehiclePresent: bool = Field(..., example=True)
    lane: Optional[str] = Field("Emergency Lane 1", example="Emergency Lane 1")


class SirenInferencePayload(BaseModel):
    junctionId: str = Field("J1", example="J1")
    sirenDetected: bool = Field(..., example=True)
    classification: Optional[str] = Field("Indian Ambulance Siren", example="Indian Ambulance Siren")
    confidence: float = Field(..., ge=0.0, le=100.0, example=98.5)
    direction: Optional[str] = Field("North-East", example="North-East")
    angle: Optional[float] = Field(38.4, example=38.4)


class CameraDetectionPayload(BaseModel):
    junctionId: str = Field("J1", example="J1")
    ambulanceDetected: bool = Field(..., example=True)
    confidence: float = Field(..., ge=0.0, le=100.0, example=94.2)
    bbox: Optional[List[float]] = None


class TrafficStatePayload(BaseModel):
    junctionId: str = Field("J1", example="J1")
    signal: str = Field(..., example="GREEN")
    direction: Optional[str] = Field("NORTH", example="NORTH")


@router.post("/devices/heartbeat")
def record_device_heartbeat(payload: HeartbeatPayload):
    """Heartbeat endpoint for ESP32, Camera, AI modules, and Signal Controllers."""
    res = device_registry.record_heartbeat(
        device_id=payload.deviceId,
        device_type=payload.deviceType or "esp32",
        status=payload.status or "online",
        payload=payload.telemetry
    )
    return {"status": "ok", "heartbeat": res}


@router.get("/system/status")
def get_system_connection_status():
    """Returns real hardware connection matrix and timeout evaluation."""
    return device_registry.get_system_status()


@router.get("/devices")
def get_registered_devices():
    """Lists all monitored hardware subsystems and their live statuses."""
    sys_status = device_registry.get_system_status()
    return list(sys_status["devices"].values())


@router.get("/sensors/live")
def get_live_sensors():
    """Returns verified real sensor readings or indicates no live data."""
    return device_registry.get_live_sensors()


@router.get("/traffic/live")
def get_live_traffic():
    """Returns verified physical traffic signal state or OFFLINE."""
    return device_registry.get_live_traffic()


@router.get("/events/live")
def get_live_events(limit: int = 50):
    """Returns actual real operational events."""
    return device_registry.get_live_events(limit=limit)


@router.post("/sensors/ir")
def ingest_ir_sensor(payload: IRReadingPayload):
    """Ingests real IR vehicle detection from ESP32."""
    res = device_registry.record_ir_reading(
        junction_id=payload.junctionId,
        vehicle_present=payload.vehiclePresent,
        lane=payload.lane
    )
    return {"status": "ok", "reading": res}


@router.post("/ai/siren")
def ingest_siren_detection(payload: SirenInferencePayload):
    """Ingests real siren classification from 2D Audio CNN engine."""
    res = device_registry.record_siren_detection(
        junction_id=payload.junctionId,
        siren_detected=payload.sirenDetected,
        classification=payload.classification or "Ambulance Siren",
        confidence=payload.confidence,
        direction=payload.direction or "Standby",
        angle=payload.angle or 0.0
    )
    return {"status": "ok", "detection": res}


@router.post("/ai/vehicle")
def ingest_camera_detection(payload: CameraDetectionPayload):
    """Ingests real camera / YOLO vehicle detection."""
    res = device_registry.record_camera_detection(
        junction_id=payload.junctionId,
        ambulance_detected=payload.ambulanceDetected,
        confidence=payload.confidence,
        vehicle_bbox=payload.bbox
    )
    return {"status": "ok", "detection": res}


@router.post("/traffic/state")
def ingest_traffic_state(payload: TrafficStatePayload):
    """Ingests real traffic signal state from ESP32 controller."""
    res = device_registry.record_signal_state(
        junction_id=payload.junctionId,
        signal_state=payload.signal,
        direction=payload.direction
    )
    return {"status": "ok", "state": res}
