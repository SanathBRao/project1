"""
Hardware & AI Device Registry with Live Heartbeat Monitoring
Tracks real connection states, heartbeats, and sensor readings for:
- ESP32 Microcontrollers
- IR Vehicle Sensors
- 4-MEMS Acoustic AI (2D CNN inference service)
- Camera & YOLO Vision System
- Traffic Signal Controllers

If no heartbeat/telemetry is received within HEARTBEAT_TIMEOUT_SECONDS (default: 15s),
the device is automatically marked as DISCONNECTED / NO DATA.
"""
import os
import time
from datetime import datetime
from typing import Dict, List, Optional, Any

HEARTBEAT_TIMEOUT_SECONDS = float(os.getenv("HEARTBEAT_TIMEOUT_SECONDS", "15.0"))

class DeviceRegistry:
    def __init__(self):
        # Known monitored subsystems
        self._devices: Dict[str, Dict[str, Any]] = {
            "esp32": {
                "id": "ESP32-JUNCTION-01",
                "name": "ESP32 Junction Microcontroller",
                "type": "esp32",
                "last_seen": None,
                "status": "DISCONNECTED",
                "payload": None,
            },
            "ir_sensor": {
                "id": "IR-GANTRY-01",
                "name": "IR Vehicle Gantry Sensor",
                "type": "ir_sensor",
                "last_seen": None,
                "status": "NO DATA",
                "payload": None,
            },
            "acoustic_ai": {
                "id": "ACOUSTIC-CNN-SERVICE",
                "name": "4-MEMS Acoustic AI (2D CNN)",
                "type": "acoustic_ai",
                "last_seen": None,
                "status": "NO DATA",
                "payload": None,
            },
            "camera": {
                "id": "CAMERA-J1",
                "name": "Junction Traffic Camera",
                "type": "camera",
                "last_seen": None,
                "status": "DISCONNECTED",
                "payload": None,
            },
            "yolo": {
                "id": "YOLO-VISION-SERVICE",
                "name": "YOLO Vision Service",
                "type": "yolo",
                "last_seen": None,
                "status": "NOT AVAILABLE",
                "payload": None,
            },
            "traffic_controller": {
                "id": "SIGNAL-CTRL-01",
                "name": "Traffic Signal Controller",
                "type": "traffic_controller",
                "last_seen": None,
                "status": "DISCONNECTED",
                "payload": None,
            },
        }

        # Real Live Telemetry Store
        self._latest_ir_reading: Optional[Dict[str, Any]] = None
        self._latest_siren_detection: Optional[Dict[str, Any]] = None
        self._latest_camera_detection: Optional[Dict[str, Any]] = None
        self._latest_signal_state: Optional[Dict[str, Any]] = None
        self._real_events: List[Dict[str, Any]] = []

    def record_heartbeat(
        self,
        device_id: str,
        device_type: str,
        status: str = "online",
        payload: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """Records a heartbeat from a physical device or AI service."""
        now = time.time()
        iso_time = datetime.now().isoformat()
        
        norm_type = device_type.lower().strip()
        if norm_type not in self._devices:
            # Register dynamic device
            self._devices[norm_type] = {
                "id": device_id,
                "name": f"Device {device_id}",
                "type": norm_type,
                "last_seen": now,
                "status": "CONNECTED",
                "payload": payload,
            }
        else:
            self._devices[norm_type]["id"] = device_id
            self._devices[norm_type]["last_seen"] = now
            self._devices[norm_type]["status"] = "CONNECTED"
            self._devices[norm_type]["payload"] = payload

        # Add event if state changed
        self._add_real_event(
            source="HARDWARE",
            event_type="heartbeat",
            message=f"Heartbeat received from {device_id} ({norm_type})",
            tone="green"
        )

        return {
            "device_id": device_id,
            "device_type": norm_type,
            "status": "CONNECTED",
            "last_seen": iso_time,
            "timeout_seconds": HEARTBEAT_TIMEOUT_SECONDS,
        }

    def record_ir_reading(
        self,
        junction_id: str,
        vehicle_present: bool,
        lane: Optional[str] = "Emergency Lane 1"
    ) -> Dict[str, Any]:
        """Records real IR sensor vehicle detection."""
        now = time.time()
        self.record_heartbeat("IR-GANTRY-01", "ir_sensor", "online")
        
        reading = {
            "junction_id": junction_id,
            "vehicle_present": vehicle_present,
            "lane": lane,
            "timestamp": datetime.now().isoformat(),
            "epoch": now,
        }
        self._latest_ir_reading = reading
        
        if vehicle_present:
            self._add_real_event(
                source="IR_SENSOR",
                event_type="vehicle_presence",
                message=f"IR Verified: Emergency Vehicle present at {junction_id} ({lane})",
                tone="green"
            )
        return reading

    def record_siren_detection(
        self,
        junction_id: str,
        siren_detected: bool,
        classification: str,
        confidence: float,
        direction: str = "Standby",
        angle: float = 0.0
    ) -> Dict[str, Any]:
        """Records real acoustic 2D CNN inference output."""
        now = time.time()
        self.record_heartbeat("ACOUSTIC-CNN-SERVICE", "acoustic_ai", "online")
        
        detection = {
            "junction_id": junction_id,
            "siren_detected": siren_detected,
            "classification": classification,
            "confidence": confidence,
            "direction": direction,
            "angle": angle,
            "timestamp": datetime.now().isoformat(),
            "epoch": now,
        }
        self._latest_siren_detection = detection
        
        if siren_detected:
            self._add_real_event(
                source="ACOUSTIC_AI",
                event_type="siren_detected",
                message=f"2D Audio CNN: Siren Detected ({confidence:.1f}% confidence) approaching {direction}",
                tone="red"
            )
        return detection

    def record_camera_detection(
        self,
        junction_id: str,
        ambulance_detected: bool,
        confidence: float,
        vehicle_bbox: Optional[List[float]] = None
    ) -> Dict[str, Any]:
        """Records real camera / YOLO vehicle detection."""
        now = time.time()
        self.record_heartbeat("CAMERA-J1", "camera", "online")
        self.record_heartbeat("YOLO-VISION-SERVICE", "yolo", "online")
        
        detection = {
            "junction_id": junction_id,
            "ambulance_detected": ambulance_detected,
            "confidence": confidence,
            "bbox": vehicle_bbox,
            "timestamp": datetime.now().isoformat(),
            "epoch": now,
        }
        self._latest_camera_detection = detection
        
        if ambulance_detected:
            self._add_real_event(
                source="CAMERA",
                event_type="camera_ambulance_detected",
                message=f"Vision/YOLO: Ambulance Detected at {junction_id} ({confidence:.1f}% confidence)",
                tone="orange"
            )
        return detection

    def record_signal_state(
        self,
        junction_id: str,
        signal_state: str,
        direction: Optional[str] = "NORTH"
    ) -> Dict[str, Any]:
        """Records real traffic signal state from ESP32 controller."""
        now = time.time()
        self.record_heartbeat("SIGNAL-CTRL-01", "traffic_controller", "online")
        
        state = {
            "junction_id": junction_id,
            "direction": direction,
            "signal_state": signal_state.upper(),
            "timestamp": datetime.now().isoformat(),
            "epoch": now,
        }
        self._latest_signal_state = state
        return state

    def get_system_status(self) -> Dict[str, Any]:
        """Evaluates live device statuses against HEARTBEAT_TIMEOUT_SECONDS."""
        now = time.time()
        active_count = 0
        devices_out = {}

        for dev_key, dev in self._devices.items():
            last_seen = dev.get("last_seen")
            if last_seen is None:
                status = "NO DATA" if dev_key in ["ir_sensor", "acoustic_ai"] else "NOT AVAILABLE" if dev_key == "yolo" else "DISCONNECTED"
                is_active = False
                seconds_ago = None
            else:
                elapsed = now - last_seen
                if elapsed <= HEARTBEAT_TIMEOUT_SECONDS:
                    status = "CONNECTED"
                    is_active = True
                    active_count += 1
                elif elapsed <= HEARTBEAT_TIMEOUT_SECONDS * 3:
                    status = "STALE DATA"
                    is_active = False
                else:
                    status = "DISCONNECTED"
                    is_active = False
                seconds_ago = round(elapsed, 1)

            devices_out[dev_key] = {
                "id": dev["id"],
                "name": dev["name"],
                "type": dev["type"],
                "status": status,
                "is_active": is_active,
                "last_seen_seconds_ago": seconds_ago,
                "last_seen_iso": datetime.fromtimestamp(last_seen).isoformat() if last_seen else None,
                "payload": dev.get("payload"),
            }

        is_hardware_connected = active_count > 0

        return {
            "system_mode": "LIVE",
            "is_hardware_connected": is_hardware_connected,
            "active_devices_count": active_count,
            "total_devices_count": len(self._devices),
            "heartbeat_timeout_seconds": HEARTBEAT_TIMEOUT_SECONDS,
            "timestamp": datetime.now().isoformat(),
            "devices": devices_out,
        }

    def get_live_sensors(self) -> Dict[str, Any]:
        """Returns verified real sensor readings or indicates no data."""
        status = self.get_system_status()
        ir_active = status["devices"]["ir_sensor"]["is_active"]
        acoustic_active = status["devices"]["acoustic_ai"]["is_active"]
        camera_active = status["devices"]["camera"]["is_active"]

        return {
            "status": "CONNECTED" if (ir_active or acoustic_active or camera_active) else "NO LIVE DATA",
            "ir": self._latest_ir_reading if ir_active else None,
            "acoustic": self._latest_siren_detection if acoustic_active else None,
            "camera": self._latest_camera_detection if camera_active else None,
            "timestamp": datetime.now().isoformat(),
        }

    def get_live_traffic(self) -> Dict[str, Any]:
        """Returns verified real traffic signal states or OFFLINE."""
        status = self.get_system_status()
        controller_active = status["devices"]["traffic_controller"]["is_active"]
        
        return {
            "status": "ONLINE" if controller_active else "OFFLINE",
            "controller_connected": controller_active,
            "latest_state": self._latest_signal_state if controller_active else None,
            "timestamp": datetime.now().isoformat(),
        }

    def get_live_events(self, limit: int = 50) -> List[Dict[str, Any]]:
        """Returns actual real operational events."""
        return self._real_events[-limit:]

    def _add_real_event(self, source: str, event_type: str, message: str, tone: str = "blue"):
        event = {
            "id": f"EVT-REAL-{len(self._real_events)+1:04d}",
            "time": datetime.now().strftime("%H:%M:%S"),
            "timestamp": datetime.now().isoformat(),
            "source": source,
            "mode": "LIVE",
            "type": event_type,
            "label": message,
            "tone": tone,
        }
        self._real_events.append(event)
        if len(self._real_events) > 200:
            self._real_events.pop(0)

# Global singleton instance
device_registry = DeviceRegistry()
