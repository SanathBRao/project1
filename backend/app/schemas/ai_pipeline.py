"""Pydantic Schemas for AI Engine & 3-Intersection Sensor Fusion API."""
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class MFFCExtractRequest(BaseModel):
    audio_samples: List[float] = Field(..., description="Raw audio waveform samples")
    sample_rate: int = Field(22050, description="Sample rate in Hz")


class MFCCClassificationResponse(BaseModel):
    is_ambulance: bool
    confidence: float
    siren_type: str
    mfcc_vector: List[float]


class TDOARequest(BaseModel):
    mic_arrival_times_us: Dict[str, float] = Field(
        ...,
        example={"mic_n": 0.0, "mic_e": 120.0, "mic_s": 240.0, "mic_w": 120.0},
        description="Arrival times in microseconds across 4 MEMS mic array (N, E, S, W)",
    )


class TDOAResponse(BaseModel):
    approach_angle_deg: float
    approach_direction: str
    tdoa_delay_ns_us: float
    tdoa_delay_ew_us: float


class SensorEventProcessingRequest(BaseModel):
    junction_id: str
    audio_samples: Optional[List[float]] = None
    mic_arrival_times_us: Optional[Dict[str, float]] = None
    ir_entrance_triggered: bool = True
    ir_exit_triggered: bool = False
    ambulance_id: Optional[str] = None
    full_route_junction_ids: Optional[List[str]] = None


class ThreeIntersectionPreemptionResponse(BaseModel):
    junction_id: str
    verified_arrival: bool
    verified_departure: bool
    action: str
    siren_confidence: float
    approach_direction: str
    three_intersection_window: List[str]
    preemption_states: List[Dict[str, Any]]
    esp32_ack: Dict[str, Any]

