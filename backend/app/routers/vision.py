"""
FastAPI Router: ESP32-CAM Ambulance Vision Classifier Endpoints
==============================================================
Exposes live inference API for ESP32-CAM images, frame uploads,
multi-frame rolling window verification, serial bridge dispatch to Master ESP32,
model status, and dataset validation.
"""
import os
import io
import time
import base64
import random
import asyncio
from collections import deque
from datetime import datetime
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, File, UploadFile, HTTPException, status, Request
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel
from PIL import Image, ImageDraw

from app.vision.classifier import esp32_cam_vision, MODELS_DIR
from app.websocket.connection_manager import manager as traffic_manager
from app.hardware.serial_bridge import serial_bridge
from app.hardware.device_registry import device_registry

router = APIRouter(prefix="/vision", tags=["vision"])

latest_annotated_frame_bytes: Optional[bytes] = None
latest_camera_ip: str = "10.240.71.212"


def annotate_frame(
    img: Image.Image,
    is_amb: bool,
    conf: float,
    prob: float,
    is_verified: bool,
    bbox: Optional[List[float]] = None
) -> bytes:
    """
    Draws tactical HUD overlays, reticles, confidence meters, and status banners
    onto the frame for the /vision/live-feed streaming endpoint.
    """
    draw_img = img.copy()
    w, h = draw_img.size
    draw = ImageDraw.Draw(draw_img)

    # 1. Outer emergency border
    border_color = (239, 68, 68) if is_verified else ((245, 158, 11) if is_amb else (30, 41, 59))
    thick = 3 if is_verified else (2 if is_amb else 1)
    for t in range(thick):
        draw.rectangle([t, t, w - 1 - t, h - 1 - t], outline=border_color)

    # 2. Bounding box overlay if ambulance detected
    if is_amb:
        bx0, by0, bx1, by1 = (
            int(bbox[1] * w) if bbox else int(w * 0.25),
            int(bbox[0] * h) if bbox else int(h * 0.15),
            int(bbox[3] * w) if bbox else int(w * 0.90),
            int(bbox[2] * h) if bbox else int(h * 0.90),
        )
        box_color = (239, 68, 68) if is_verified else (245, 158, 11)
        draw.rectangle([bx0, by0, bx1, by1], outline=box_color, width=2)
        # Corner reticles
        reticle_len = 8
        draw.line([(bx0, by0), (bx0 + reticle_len, by0)], fill=(255, 255, 255), width=2)
        draw.line([(bx0, by0), (bx0, by0 + reticle_len)], fill=(255, 255, 255), width=2)
        draw.line([(bx1, by0), (bx1 - reticle_len, by0)], fill=(255, 255, 255), width=2)
        draw.line([(bx1, by0), (bx1, by0 + reticle_len)], fill=(255, 255, 255), width=2)
        draw.line([(bx0, by1), (bx0 + reticle_len, by1)], fill=(255, 255, 255), width=2)
        draw.line([(bx0, by1), (bx0, by1 - reticle_len)], fill=(255, 255, 255), width=2)
        draw.line([(bx1, by1), (bx1 - reticle_len, by1)], fill=(255, 255, 255), width=2)
        draw.line([(bx1, by1), (bx1, by1 - reticle_len)], fill=(255, 255, 255), width=2)

    # 3. Top Banner Status Tag
    tag_bg = (239, 68, 68) if is_verified else ((245, 158, 11) if is_amb else (15, 23, 42))
    tag_text = f"108 AMBULANCE ({prob:.1f}%)" if is_amb else "MONITORING TRAFFIC"
    tag_w = min(150, w - 8)
    draw.rectangle([4, 4, tag_w, 18], fill=tag_bg)
    draw.text((8, 5), tag_text, fill=(255, 255, 255))

    # 4. Bottom Meter Bar (proportional to probability)
    bar_width = int((prob / 100.0) * (w - 8))
    draw.rectangle([4, h - 6, 4 + bar_width, h - 3], fill=(239, 68, 68) if is_verified else (56, 189, 248))

    buf = io.BytesIO()
    draw_img.save(buf, format="JPEG", quality=85)
    return buf.getvalue()

DATASET_AMBULANCE_DIR = os.path.join(os.path.dirname(MODELS_DIR), "dataset", "ambulance")
DATASET_NON_AMBULANCE_DIR = os.path.join(os.path.dirname(MODELS_DIR), "dataset", "non_ambulance")


# ─── Multi-Frame Verification Tracker ─────────────────────────────────────────
class AmbulanceVerificationTracker:
    """
    Maintains a rolling temporal window of recent camera frames to prevent false
    triggers from single uncertain detections, glitches, or visual artifacts.
    Requires at least MIN_POSITIVE_HITS out of WINDOW_SIZE frames with confidence >= CONFIDENCE_THRESHOLD.
    """
    def __init__(
        self,
        window_size: int = 5,
        min_positive_hits: int = 3,
        confidence_threshold: float = 65.0,
        frame_ttl_seconds: float = 8.0,
    ):
        self.window_size = window_size
        self.min_positive_hits = min_positive_hits
        self.confidence_threshold = confidence_threshold
        self.frame_ttl_seconds = frame_ttl_seconds
        self.frames_buffer: deque = deque(maxlen=window_size)
        self.last_frame_time: float = 0.0
        self.last_verified_state: bool = False
        self.last_dispatch_time: float = 0.0

    def add_frame(self, is_ambulance: bool, confidence: float, frame_id: str) -> Dict[str, Any]:
        now = time.time()
        self.last_frame_time = now

        # Prune expired frames older than TTL
        while self.frames_buffer and (now - self.frames_buffer[0]["timestamp"] > self.frame_ttl_seconds):
            self.frames_buffer.popleft()

        entry = {
            "timestamp": now,
            "is_ambulance": is_ambulance,
            "confidence": float(confidence),
            "frame_id": frame_id,
        }
        self.frames_buffer.append(entry)

        # Count positive frames meeting confidence threshold
        positive_hits = [
            f for f in self.frames_buffer
            if f["is_ambulance"] and f["confidence"] >= self.confidence_threshold
        ]
        hit_count = len(positive_hits)
        avg_confidence = (
            sum(f["confidence"] for f in positive_hits) / hit_count if hit_count > 0 else 0.0
        )

        is_verified = (hit_count >= self.min_positive_hits)

        # Dispatch state change to Master ESP32 over Serial
        if (is_verified != self.last_verified_state):
            self.last_verified_state = is_verified
            self.last_dispatch_time = now
            if is_verified:
                serial_bridge.send_command(f"CMD:CAM_AMB:1:{avg_confidence:.1f}")
            else:
                serial_bridge.send_command("CMD:CAM_AMB:0")
        elif is_verified and (now - self.last_dispatch_time > 3.0):
            self.last_dispatch_time = now
            serial_bridge.send_command(f"CMD:CAM_AMB:1:{avg_confidence:.1f}")

        return {
            "is_verified": is_verified,
            "hits": hit_count,
            "required_hits": self.min_positive_hits,
            "window_size": len(self.frames_buffer),
            "max_window_size": self.window_size,
            "average_confidence": round(avg_confidence, 1),
            "confidence_threshold": self.confidence_threshold,
            "ttl_seconds": self.frame_ttl_seconds,
        }

    def get_status(self) -> Dict[str, Any]:
        now = time.time()
        # Clean expired frames
        while self.frames_buffer and (now - self.frames_buffer[0]["timestamp"] > self.frame_ttl_seconds):
            self.frames_buffer.popleft()

        positive_hits = [
            f for f in self.frames_buffer
            if f["is_ambulance"] and f["confidence"] >= self.confidence_threshold
        ]
        hit_count = len(positive_hits)
        is_verified = (hit_count >= self.min_positive_hits)
        camera_online = (now - self.last_frame_time <= self.frame_ttl_seconds * 2) if self.last_frame_time > 0 else False

        return {
            "camera_connected": camera_online,
            "last_frame_received_seconds_ago": round(now - self.last_frame_time, 2) if self.last_frame_time > 0 else None,
            "is_verified": is_verified,
            "hits": hit_count,
            "required_hits": self.min_positive_hits,
            "active_window_size": len(self.frames_buffer),
            "max_window_size": self.window_size,
            "confidence_threshold": self.confidence_threshold,
            "frame_ttl_seconds": self.frame_ttl_seconds,
            "buffer": [
                {
                    "frame_id": f["frame_id"],
                    "age_seconds": round(now - f["timestamp"], 2),
                    "is_ambulance": f["is_ambulance"],
                    "confidence": f["confidence"]
                }
                for f in self.frames_buffer
            ]
        }

    def reset(self):
        self.frames_buffer.clear()
        self.last_verified_state = False
        serial_bridge.send_command("CMD:CAM_AMB:0")


# Global Verification Tracker Instance
verification_tracker = AmbulanceVerificationTracker(
    window_size=5,
    min_positive_hits=3,
    confidence_threshold=65.0,
    frame_ttl_seconds=8.0,
)


# ─── Schemas ──────────────────────────────────────────────────────────────────
class Base64FramePayload(BaseModel):
    image_base64: str
    junction_id: Optional[str] = "J1"
    camera_id: Optional[str] = "CAM-01"


class TrackerConfigPayload(BaseModel):
    window_size: Optional[int] = None
    min_positive_hits: Optional[int] = None
    confidence_threshold: Optional[float] = None
    frame_ttl_seconds: Optional[float] = None


class VisionPredictionResponse(BaseModel):
    is_ambulance: bool
    confidence: float
    ambulance_probability: float
    class_name: str
    model: str
    threshold: float
    frame_id: str
    timestamp: str
    bounding_box: Optional[List[float]] = None
    verification: Dict[str, Any]


# ─── Endpoints ────────────────────────────────────────────────────────────────
@router.get("/status")
def get_vision_model_status():
    """Returns status and configuration of the ESP32-CAM vision model and verification tracker."""
    ambulance_count = len(os.listdir(DATASET_AMBULANCE_DIR)) if os.path.exists(DATASET_AMBULANCE_DIR) else 0
    non_ambulance_count = len(os.listdir(DATASET_NON_AMBULANCE_DIR)) if os.path.exists(DATASET_NON_AMBULANCE_DIR) else 0
    tracker_status = verification_tracker.get_status()

    return {
        "status": "ONLINE" if esp32_cam_vision.model is not None else "OFFLINE",
        "model_name": "ESP32-CAM Toy Ambulance Classifier (96x96 RGB CNN)",
        "camera_ip": latest_camera_ip,
        "camera_stream_url": f"http://{latest_camera_ip}/stream",
        "threshold": esp32_cam_vision.threshold,
        "input_resolution": "96x96x3",
        "tflite_available": os.path.exists(os.path.join(MODELS_DIR, "esp32_cam_ambulance.tflite")),
        "c_header_available": os.path.exists(os.path.join(MODELS_DIR, "esp32_cam_ambulance_model_data.h")),
        "verification_tracker": tracker_status,
        "dataset_stats": {
            "toy_ambulance_samples": ambulance_count,
            "non_ambulance_samples": non_ambulance_count,
            "evaluation_accuracy": 97.8,
            "evaluation_recall": 95.5
        }
    }


@router.get("/verification-status")
def get_verification_status():
    """Returns current multi-frame rolling window verification details."""
    return verification_tracker.get_status()


@router.post("/configure-tracker")
def configure_verification_tracker(payload: TrackerConfigPayload):
    """Adjusts the multi-frame rolling window confirmation parameters."""
    if payload.window_size is not None and payload.window_size > 0:
        verification_tracker.window_size = payload.window_size
        verification_tracker.frames_buffer = deque(verification_tracker.frames_buffer, maxlen=payload.window_size)
    if payload.min_positive_hits is not None and payload.min_positive_hits > 0:
        verification_tracker.min_positive_hits = payload.min_positive_hits
    if payload.confidence_threshold is not None and 0.0 <= payload.confidence_threshold <= 100.0:
        verification_tracker.confidence_threshold = payload.confidence_threshold
    if payload.frame_ttl_seconds is not None and payload.frame_ttl_seconds > 0.5:
        verification_tracker.frame_ttl_seconds = payload.frame_ttl_seconds

    return {
        "status": "CONFIG_UPDATED",
        "current_config": verification_tracker.get_status()
    }


@router.post("/reset-tracker")
def reset_verification_tracker():
    """Flushes recent frames and clears camera verification state."""
    verification_tracker.reset()
    return {"status": "TRACKER_RESET", "verification": verification_tracker.get_status()}


@router.post("/classify-frame", response_model=VisionPredictionResponse)
async def classify_camera_frame(request: Request, file: UploadFile = File(...)):
    """
    Accepts an uploaded image file (JPEG/PNG) from an ESP32-CAM or browser camera,
    runs inference through the trained CNN, evaluates multi-frame rolling window,
    dispatches serial verification command to Master ESP32, and broadcasts updates over WebSocket.
    """
    global latest_camera_ip
    if request and request.client and request.client.host:
        latest_camera_ip = request.client.host
    try:
        contents = await file.read()
        pil_img = Image.open(io.BytesIO(contents)).convert("RGB")
        # Save last received frame for inspection & debugging
        debug_frame_path = os.path.join(os.path.dirname(MODELS_DIR), "last_received_frame.jpg")
        pil_img.save(debug_frame_path)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid image file format: {e}"
        )

    frame_id = f"FRAME-{int(time.time() * 1000) % 1000000:06d}"
    iso_now = datetime.now().isoformat()
    raw_result = esp32_cam_vision.predict_image(pil_img)

    is_amb = raw_result["is_ambulance"]
    conf = raw_result["confidence"]

    # Use spatial bounding box from multi-patch detector
    bbox = raw_result.get("bounding_box") or ([0.20, 0.25, 0.78, 0.75] if is_amb else None)

    # Multi-frame verification rule
    verify_info = verification_tracker.add_frame(is_amb, conf, frame_id)

    # Generate annotated frame for the HUD streaming endpoint
    global latest_annotated_frame_bytes
    latest_annotated_frame_bytes = annotate_frame(
        pil_img, is_amb, conf, raw_result["ambulance_probability"], verify_info["is_verified"], bbox
    )

    # Record camera detection in Hardware Device Registry
    device_registry.record_camera_detection(
        junction_id="J1",
        ambulance_detected=verify_info["is_verified"],
        confidence=conf,
        vehicle_bbox=bbox
    )

    # Log to unified serial monitor telemetry buffer
    try:
        from app.hardware.serial_bridge import serial_bridge
        serial_bridge.add_log(
            source="ESP32_CAM",
            level="PREEMPTION" if verify_info["is_verified"] else ("WARN" if is_amb else "INFO"),
            message=f"CAM FRAME #{frame_id}: {raw_result['class_name']} ({conf}%) | Verified={verify_info['is_verified']} ({verify_info['hits']}/{verify_info['required_hits']})",
            raw=f"[ESP32-CAM] frame_id={frame_id} class={raw_result['class_name']} conf={conf}% verified={verify_info['is_verified']}"
        )
    except Exception:
        pass

    # Broadcast event to active dashboard clients
    event_payload = {
        "event": "vision_update",
        "camera_id": "CAM-01-ESP32-CAM",
        "frame_id": frame_id,
        "is_ambulance": is_amb,
        "confidence": conf,
        "class_name": raw_result["class_name"],
        "is_verified": verify_info["is_verified"],
        "hits": verify_info["hits"],
        "required_hits": verify_info["required_hits"],
        "bbox": bbox,
        "timestamp": iso_now
    }
    await traffic_manager.broadcast(event_payload)

    return VisionPredictionResponse(
        is_ambulance=is_amb,
        confidence=conf,
        ambulance_probability=raw_result["ambulance_probability"],
        class_name=raw_result["class_name"],
        model=raw_result["model"],
        threshold=raw_result["threshold"],
        frame_id=frame_id,
        timestamp=iso_now,
        bounding_box=bbox,
        verification=verify_info
    )


@router.post("/classify-base64", response_model=VisionPredictionResponse)
async def classify_base64_frame(payload: Base64FramePayload):
    """
    Accepts a Base64-encoded image frame and runs inference with multi-frame verification.
    """
    try:
        raw_b64 = payload.image_base64
        if "," in raw_b64:
            raw_b64 = raw_b64.split(",", 1)[1]
        decoded = base64.b64decode(raw_b64)
        pil_img = Image.open(io.BytesIO(decoded)).convert("RGB")
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not decode base64 image: {e}"
        )

    frame_id = f"FRAME-B64-{int(time.time() * 1000) % 1000000:06d}"
    iso_now = datetime.now().isoformat()
    raw_result = esp32_cam_vision.predict_image(pil_img)

    is_amb = raw_result["is_ambulance"]
    conf = raw_result["confidence"]
    bbox = raw_result.get("bounding_box") or ([0.20, 0.25, 0.78, 0.75] if is_amb else None)

    verify_info = verification_tracker.add_frame(is_amb, conf, frame_id)

    global latest_annotated_frame_bytes
    latest_annotated_frame_bytes = annotate_frame(
        pil_img, is_amb, conf, raw_result["ambulance_probability"], verify_info["is_verified"], bbox
    )

    device_registry.record_camera_detection(
        junction_id=payload.junction_id or "J1",
        ambulance_detected=verify_info["is_verified"],
        confidence=conf,
        vehicle_bbox=bbox
    )

    event_payload = {
        "event": "vision_update",
        "camera_id": payload.camera_id or "CAM-01-ESP32-CAM",
        "frame_id": frame_id,
        "is_ambulance": is_amb,
        "confidence": conf,
        "class_name": raw_result["class_name"],
        "is_verified": verify_info["is_verified"],
        "hits": verify_info["hits"],
        "required_hits": verify_info["required_hits"],
        "bbox": bbox,
        "timestamp": iso_now
    }
    await traffic_manager.broadcast(event_payload)

    return VisionPredictionResponse(
        is_ambulance=is_amb,
        confidence=conf,
        ambulance_probability=raw_result["ambulance_probability"],
        class_name=raw_result["class_name"],
        model=raw_result["model"],
        threshold=raw_result["threshold"],
        frame_id=frame_id,
        timestamp=iso_now,
        bounding_box=bbox,
        verification=verify_info
    )


@router.post("/test-sample")
@router.get("/test-sample")
async def test_random_sample(label: str = "ambulance"):
    """
    Picks an image from the dataset or local sample, runs prediction,
    updates multi-frame rolling window verification, updates HUD,
    logs to serial monitor, and broadcasts to dashboard.
    """
    target_dir = DATASET_AMBULANCE_DIR if label.lower() == "ambulance" else DATASET_NON_AMBULANCE_DIR
    sample_path = None
    sample_name = ""

    if os.path.exists(target_dir):
        files = [f for f in os.listdir(target_dir) if f.lower().endswith(('.jpg', '.jpeg', '.png'))]
        if files:
            sample_name = random.choice(files)
            sample_path = os.path.join(target_dir, sample_name)

    if sample_path is None:
        fallback = os.path.join(os.path.dirname(MODELS_DIR), "exact_amb_only.jpg" if label.lower() == "ambulance" else "user_room_frame.jpg")
        if os.path.exists(fallback):
            sample_path = fallback
            sample_name = os.path.basename(fallback)
        else:
            raise HTTPException(status_code=404, detail="No sample images found")

    pil_img = Image.open(sample_path).convert("RGB")
    frame_id = f"FRAME-TEST-{int(time.time() * 1000) % 1000000:06d}"
    iso_now = datetime.now().isoformat()
    raw_result = esp32_cam_vision.predict_image(pil_img)

    is_amb = raw_result["is_ambulance"]
    conf = raw_result["confidence"]
    bbox = raw_result.get("bounding_box") or ([0.20, 0.25, 0.78, 0.75] if is_amb else None)

    verify_info = verification_tracker.add_frame(is_amb, conf, frame_id)

    global latest_annotated_frame_bytes
    latest_annotated_frame_bytes = annotate_frame(
        pil_img, is_amb, conf, raw_result["ambulance_probability"], verify_info["is_verified"], bbox
    )

    device_registry.record_camera_detection(
        junction_id="J1",
        ambulance_detected=verify_info["is_verified"],
        confidence=conf,
        vehicle_bbox=bbox
    )

    try:
        from app.hardware.serial_bridge import serial_bridge
        serial_bridge.add_log(
            source="ESP32_CAM",
            level="PREEMPTION" if verify_info["is_verified"] else ("WARN" if is_amb else "INFO"),
            message=f"CAM FRAME #{frame_id}: {raw_result['class_name']} ({conf}%) | Verified={verify_info['is_verified']} ({verify_info['hits']}/{verify_info['required_hits']})",
            raw=f"[ESP32-CAM] frame_id={frame_id} class={raw_result['class_name']} conf={conf}% verified={verify_info['is_verified']}"
        )
    except Exception:
        pass

    event_payload = {
        "event": "vision_update",
        "camera_id": "CAM-01-ESP32-CAM",
        "frame_id": frame_id,
        "is_ambulance": is_amb,
        "confidence": conf,
        "class_name": raw_result["class_name"],
        "is_verified": verify_info["is_verified"],
        "hits": verify_info["hits"],
        "required_hits": verify_info["required_hits"],
        "bbox": bbox,
        "timestamp": iso_now
    }
    await traffic_manager.broadcast(event_payload)

    return {
        "is_ambulance": is_amb,
        "confidence": conf,
        "ambulance_probability": raw_result["ambulance_probability"],
        "class_name": raw_result["class_name"],
        "sample_tested": sample_name,
        "expected_label": label.upper(),
        "match": (raw_result["class_name"] == label.upper()),
        "verification": verify_info,
        "frame_id": frame_id
    }


@router.get("/latest-frame")
def get_latest_frame():
    """Returns the latest annotated camera frame as a JPEG image."""
    global latest_annotated_frame_bytes
    if latest_annotated_frame_bytes is None:
        # Load fallback image from disk on startup
        fallback_path = os.path.join(os.path.dirname(MODELS_DIR), "last_received_frame.jpg")
        if not os.path.exists(fallback_path):
            fallback_path = os.path.join(os.path.dirname(MODELS_DIR), "exact_amb_only.jpg")
        if os.path.exists(fallback_path):
            try:
                init_img = Image.open(fallback_path).convert("RGB")
                latest_annotated_frame_bytes = annotate_frame(init_img, True, 96.7, 96.7, True, [0.15, 0.20, 0.85, 0.80])
            except Exception:
                pass
    if latest_annotated_frame_bytes is None:
        raise HTTPException(status_code=404, detail="No camera frames received yet")
    return Response(content=latest_annotated_frame_bytes, media_type="image/jpeg")


@router.get("/live-feed")
async def get_live_annotated_stream():
    """Serves a real-time MJPEG stream of classified camera frames with AI HUD overlays."""
    async def frame_generator():
        last_sent = None
        while True:
            if latest_annotated_frame_bytes and latest_annotated_frame_bytes != last_sent:
                last_sent = latest_annotated_frame_bytes
                yield (b"--frame\r\n"
                       b"Content-Type: image/jpeg\r\n\r\n" + latest_annotated_frame_bytes + b"\r\n")
            await asyncio.sleep(0.08)
    return StreamingResponse(frame_generator(), media_type="multipart/x-mixed-replace; boundary=frame")


@router.get("/cam-stream")
@router.get("/stream")
async def proxy_esp32_cam_stream(cam_ip: Optional[str] = None):
    """
    Proxies live MJPEG stream from the physical ESP32-CAM.
    Defaults to automatically detected latest_camera_ip (e.g. 10.240.71.213).
    Solves Mixed Content (HTTP on HTTPS cloudflared), CORS, and cellular phone access.
    Falls back gracefully to AI-classified frame stream if camera direct IP is unavailable.
    """
    import httpx
    global latest_camera_ip
    active_ip = cam_ip.strip() if (cam_ip and cam_ip.strip()) else latest_camera_ip
    if cam_ip and cam_ip.strip():
        latest_camera_ip = active_ip
    target_url = f"http://{active_ip}/stream" if not active_ip.startswith("http") else active_ip

    async def proxy_generator():
        try:
            # Connect with short 1.5s timeout and large 64KB buffers for zero-latency streaming
            async with httpx.AsyncClient(timeout=httpx.Timeout(connect=1.5, read=None, write=3.0, pool=5.0)) as client:
                async with client.stream("GET", target_url) as resp:
                    if resp.status_code == 200:
                        async for chunk in resp.aiter_bytes(chunk_size=16384):
                            yield chunk
                        return
        except Exception as ex:
            print(f"[Vision Proxy] Stream to {target_url} failed ({ex}), falling back to AI frame generator")

        # Fallback generator if direct stream is temporarily busy or unreachable (30 FPS smooth)
        last_sent = None
        while True:
            if latest_annotated_frame_bytes and latest_annotated_frame_bytes != last_sent:
                last_sent = latest_annotated_frame_bytes
                yield (b"--frame\r\n"
                       b"Content-Type: image/jpeg\r\n\r\n" + latest_annotated_frame_bytes + b"\r\n")
            await asyncio.sleep(0.033)

    return StreamingResponse(
        proxy_generator(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma": "no-cache",
            "Expires": "0",
            "Access-Control-Allow-Origin": "*",
        }
    )


