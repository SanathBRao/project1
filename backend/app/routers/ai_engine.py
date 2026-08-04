"""
FastAPI Router: AI Engine & Multi-Modal Sensor Fusion Endpoints.
Exposes endpoints for MFCC siren classification, TDOA direction estimation,
IR sensor verification, 3-intersection preemption windows, and ESP32 hardware bridge.
"""
from typing import Annotated, Dict, List, Optional
from fastapi import APIRouter, Depends, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.ai.siren_analyzer import siren_analyzer
from app.ai.sensor_fusion import sensor_fusion_engine
from app.ai.corridor_router import corridor_router
from app.hardware.esp32_bridge import esp32_bridge
from app.schemas.ai_pipeline import (
    MFFCExtractRequest,
    MFCCClassificationResponse,
    TDOARequest,
    TDOAResponse,
    SensorEventProcessingRequest,
    ThreeIntersectionPreemptionResponse,
)
from app.websocket.connection_manager import manager as traffic_manager
from app.websocket.dispatch_hub import dispatch_manager

router = APIRouter(prefix="/ai", tags=["ai_engine"])

DbDep = Annotated[AsyncSession, Depends(get_db)]


@router.post("/mfcc-classify", response_model=MFCCClassificationResponse)
async def classify_audio_mfcc(body: MFFCExtractRequest):
    """Extracts MFCC features and classifies siren sound waveform."""
    mfccs = siren_analyzer.extract_mfcc(body.audio_samples, sample_rate=body.sample_rate)
    result = siren_analyzer.classify_siren(mfccs)
    return result


@router.post("/tdoa-direction", response_model=TDOAResponse)
async def calculate_tdoa_direction(body: TDOARequest):
    """Calculates TDOA arrival angle and cardinal approach direction from 4-mic array."""
    return siren_analyzer.calculate_tdoa_angle(body.mic_arrival_times_us)


@router.post("/process-sensor-event", response_model=ThreeIntersectionPreemptionResponse)
async def process_sensor_event(body: SensorEventProcessingRequest):
    """
    Full STMS Sensor Fusion Pipeline:
    1. MFCC Classification of acoustic siren sound
    2. TDOA direction calculation (North, East, South, West approach)
    3. IR Entrance sensor physical presence verification
    4. 3-Intersection Window Calculation [N, N+1, N+2]
    5. ESP32 hardware preemption command generation
    6. Real-time WebSocket event broadcast to all dashboards
    """
    # 1. MFCC Classification
    audio_samples = body.audio_samples or []
    mfccs = siren_analyzer.extract_mfcc(audio_samples)
    classification = siren_analyzer.classify_siren(mfccs)

    # 2. TDOA Direction
    mic_delays = body.mic_arrival_times_us or {"mic_n": 0.0, "mic_e": 120.0, "mic_s": 240.0, "mic_w": 120.0}
    tdoa_result = siren_analyzer.calculate_tdoa_angle(mic_delays)
    approach_direction = tdoa_result["approach_direction"]

    # 3. Sensor Fusion Verification
    fusion_result = sensor_fusion_engine.process_sensor_event(
        junction_id=body.junction_id,
        siren_confidence=classification["confidence"],
        approach_direction=approach_direction,
        ir_entrance_triggered=body.ir_entrance_triggered,
        ir_exit_triggered=body.ir_exit_triggered,
        ambulance_id=body.ambulance_id,
    )

    # 4. 3-Intersection Window Calculation (N, N+1, N+2)
    route_ids = body.full_route_junction_ids or [body.junction_id]
    window = corridor_router.compute_3_intersection_window(body.junction_id, route_ids)

    # 5. Preemption Generation & ESP32 Broadcast
    preemption_states = corridor_router.compute_window_preemptions(
        current_junction_id=body.junction_id,
        full_route_junction_ids=route_ids,
        approach_directions={j_id: approach_direction for j_id in window},
    )

    current_preempt = preemption_states[0] if preemption_states else {}
    esp32_ack = esp32_bridge.send_esp32_command(
        junction_id=body.junction_id,
        signal_states=current_preempt.get("signal_states", {}),
        override=fusion_result["verified_arrival"],
    )

    # 6. WebSocket Live Event Broadcast
    event_payload = {
        "event": "sensor_fusion_update",
        "junction_id": body.junction_id,
        "ambulance_id": body.ambulance_id,
        "mfcc_confidence": classification["confidence"],
        "siren_type": classification["siren_type"],
        "tdoa_angle_deg": tdoa_result["approach_angle_deg"],
        "approach_direction": approach_direction,
        "verified_arrival": fusion_result["verified_arrival"],
        "verified_departure": fusion_result["verified_departure"],
        "three_intersection_window": window,
        "action": fusion_result["action"],
    }
    await traffic_manager.broadcast(event_payload)
    await dispatch_manager.broadcast(event_payload)

    return {
        "junction_id": body.junction_id,
        "verified_arrival": fusion_result["verified_arrival"],
        "verified_departure": fusion_result["verified_departure"],
        "action": fusion_result["action"],
        "siren_confidence": classification["confidence"],
        "approach_direction": approach_direction,
        "three_intersection_window": window,
        "preemption_states": preemption_states,
        "esp32_ack": esp32_ack,
    }


@router.post("/verify-departure")
async def verify_junction_departure(junction_id: str):
    """
    Processes IR Exit sensor beam reset upon ambulance departure.
    Restores normal traffic light cycle for junction N and resets fusion verification.
    """
    sensor_fusion_engine.reset_junction_verification(junction_id)
    esp32_ack = esp32_bridge.send_esp32_command(
        junction_id=junction_id,
        signal_states={"NORTH": "GREEN", "EAST": "RED", "SOUTH": "RED", "WEST": "RED"},
        override=False,
    )

    event_payload = {
        "event": "departure_restored",
        "junction_id": junction_id,
        "status": "NORMAL_CYCLE_RESTORED",
    }
    await traffic_manager.broadcast(event_payload)
    await dispatch_manager.broadcast(event_payload)

    return {
        "junction_id": junction_id,
        "status": "RESTORED",
        "esp32_ack": esp32_ack,
    }
