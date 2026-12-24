"""
ESP32 Hardware Serial Bridge
============================
Connects physical ESP32 microcontroller to the STMS software backend.
Features:
  1. Auto-scans and detects available COM ports (CP210x, CH340, FTDI, USB Serial).
  2. Reads 115200 baud telemetry (IR presence, I2S sound level, signal state).
  3. Forwards hardware events directly into FastAPI backend (/sensors/ingest & live_feed).
  4. Supports bidirectional control: sends software corridor commands to ESP32 LEDs.
"""

import os
import sys
import time
import json
import queue
import threading
import collections
import requests
from typing import Optional, List, Dict

try:
    import serial
    import serial.tools.list_ports
    SERIAL_AVAILABLE = True
except ImportError:
    SERIAL_AVAILABLE = False

BACKEND_API_URL = "http://localhost:8000/sensors/ingest"
DEFAULT_BAUD = 115200


class ESP32SerialBridge:
    def __init__(self, port: Optional[str] = None, baudrate: int = DEFAULT_BAUD):
        self.port = port
        self.baudrate = baudrate
        self.ser: Optional[serial.Serial] = None
        self.is_running = False
        self.thread: Optional[threading.Thread] = None
        self.write_queue: queue.Queue = queue.Queue(maxsize=50)
        self.write_thread: Optional[threading.Thread] = None
        self.last_ir_state = False
        self.last_sound_level = 0
        self.last_emergency_state = False
        self.connected_port_name = "None"
        self.bytes_received = 0
        self.messages_count = 0
        self.raw_logs = collections.deque(maxlen=500)
        self.add_log("BACKEND_FUSION", "INFO", "STMS Hardware Telemetry Bridge initialized.")

    def add_log(self, source: str, level: str, message: str, raw: Optional[str] = None, data: Optional[Dict] = None):
        """Appends a structured log event to the real-time circular telemetry buffer."""
        entry = {
            "id": f"log-{int(time.time() * 1000)}-{len(self.raw_logs)}",
            "timestamp": time.strftime("%H:%M:%S.") + f"{int(time.time() * 1000) % 1000:03d}",
            "source": source,
            "level": level,
            "message": message,
            "raw": raw or message,
            "data": data or {}
        }
        self.raw_logs.append(entry)

    @staticmethod
    def list_available_ports() -> List[Dict[str, str]]:
        """Returns all detected USB/Serial COM ports on the machine."""
        if not SERIAL_AVAILABLE:
            return []
        ports = list(serial.tools.list_ports.comports())
        result = []
        for p in ports:
            result.append({
                "port": p.device,
                "description": p.description,
                "hwid": p.hwid,
                "is_esp32_candidate": any(k in (p.description + p.hwid).lower() for k in ["cp210", "ch340", "ftdi", "usb serial", "uart", "espressif"])
            })
        return result

    def auto_detect_port(self) -> Optional[str]:
        """Auto-detects ESP32 COM port."""
        ports = self.list_available_ports()
        if not ports:
            return None
        # Prefer known ESP32 chips (CP210x, CH340, Silicon Labs)
        for p in ports:
            if p["is_esp32_candidate"]:
                return p["port"]
        return ports[0]["port"]

    def connect(self, target_port: Optional[str] = None) -> bool:
        """Establishes connection with ESP32."""
        if not SERIAL_AVAILABLE:
            print("[ESP32 Bridge] Error: pyserial not installed.")
            return False

        chosen_port = target_port or self.port or self.auto_detect_port()
        if not chosen_port:
            print("[ESP32 Bridge] No COM port found. Please plug in the ESP32 USB cable.")
            return False

        try:
            self.ser = serial.Serial(
                port=chosen_port,
                baudrate=self.baudrate,
                timeout=0.5,
                write_timeout=0.05
            )
            self.port = chosen_port
            self.connected_port_name = chosen_port
            self.is_running = True
            print(f"[ESP32 Bridge] Successfully connected to ESP32 on {chosen_port} at {self.baudrate} baud.")

            if not self.write_thread or not self.write_thread.is_alive():
                self.write_thread = threading.Thread(target=self._write_loop, daemon=True)
                self.write_thread.start()

            # Record heartbeat immediately on connect
            try:
                from app.hardware.device_registry import device_registry
                device_registry.record_heartbeat(
                    device_id=f"ESP32-{chosen_port}",
                    device_type="esp32",
                    status="CONNECTED",
                    payload={"port": chosen_port, "baudrate": self.baudrate}
                )
            except Exception:
                pass

            # Update live feed hardware state
            try:
                from app.simulation.live_feed import live_feed
                live_feed.set_ir_trigger("J1", False)
            except Exception:
                pass

            return True
        except Exception as e:
            now = time.time()
            if now - getattr(self, "_last_err_print", 0.0) > 15.0:
                print(f"[ESP32 Bridge] Serial port waiting ({chosen_port}): {e}")
                self._last_err_print = now
            self.ser = None
            return False

    def disconnect(self):
        """Disconnects serial port."""
        self.is_running = False
        if self.ser and self.ser.is_open:
            try:
                self.ser.close()
            except Exception:
                pass
        self.ser = None
        self.connected_port_name = "None"
        print("[ESP32 Bridge] Serial connection closed.")

    def start_background_listener(self):
        """Starts background thread to continuously read ESP32 stream."""
        if self.thread and self.thread.is_alive():
            return
        self.thread = threading.Thread(target=self._read_loop, daemon=True)
        self.thread.start()

    def _read_loop(self):
        """Main serial parsing loop."""
        while self.is_running:
            if not self.ser or not self.ser.is_open:
                time.sleep(2.0)
                if self.is_running:
                    self.connect()
                continue

            try:
                line_bytes = self.ser.readline()
                if not line_bytes:
                    continue

                self.bytes_received += len(line_bytes)
                line = line_bytes.decode('utf-8', errors='ignore').strip()
                if not line:
                    continue

                self.messages_count += 1
                self._process_serial_line(line)

            except Exception as e:
                # If port was unplugged or handle invalid, close and wait before reconnecting
                try:
                    if self.ser and self.ser.is_open:
                        self.ser.close()
                except Exception:
                    pass
                self.ser = None
                time.sleep(3.0)

    def _process_serial_line(self, line: str):
        """Parses ESP32 line format (JSON or standard debug telemetry)."""
        src = "SLAVE_ESP32" if "SLAVE" in line else "MASTER_ESP32"
        lvl = "PREEMPTION" if any(k in line for k in ["EMERGENCY", "PRIORITY OVERRIDE", "AMBULANCE", "CORRIDOR"]) else ("WARN" if "WARN" in line else ("ERROR" if "ERR" in line else "INFO"))
        self.add_log(source=src, level=lvl, message=line, raw=line)

        # Try JSON format: {"event":"telemetry","ir":false,"sound":3019,"emergency":false}
        if line.startswith("{") and line.endswith("}"):
            try:
                data = json.loads(line)
                self._handle_telemetry_payload(data)
                return
            except json.JSONDecodeError:
                pass

        # Parse text telemetry format:
        # e.g.: [TELEMETRY] State: NORMAL_RED | IR: NO VEHICLE | Sound P2P: 3019 / Thresh: 15000 | [RUNNING NORMAL]
        ir_detected = "VEHICLE DETECTED" in line or "VEHICLE PRESENT" in line
        sound_level = 0
        if "Sound P2P:" in line:
            try:
                parts = line.split("Sound P2P:")[1].split("/")[0].strip()
                sound_level = int(parts)
            except Exception:
                sound_level = 0

        # Parse Signal State
        signal_state = "RED"
        if "NORMAL_GREEN" in line or "EMERGENCY_GREEN" in line:
            signal_state = "GREEN"
        elif "YELLOW" in line or "YELLOW_TO_GRN" in line or "YELLOW_TO_RED" in line or "NORMAL_YELLOW" in line:
            signal_state = "ORANGE"
        elif "NORMAL_RED" in line or "EMERGENCY_RED" in line:
            signal_state = "RED"

        is_emergency = "PRIORITY OVERRIDE" in line or "ALERT" in line or "EMERGENCY_GREEN" in line or (sound_level > 20000)

        payload = {
            "junction_id": "J1",
            "approach": "North (MG Road ESP32)",
            "ir_presence": ir_detected,
            "signal_state": signal_state,
            "siren_detected": is_emergency,
            "confidence": 99.0 if is_emergency else (0.0 if sound_level < 5000 else 45.0),
            "raw_sound_level": sound_level,
            "hardware_source": f"ESP32-Serial ({self.connected_port_name})"
        }
        self._forward_to_backend(payload)

    def _handle_telemetry_payload(self, data: Dict):
        """Processes structured JSON payload."""
        ir = bool(data.get("ir", False))
        is_siren = bool(data.get("siren", False))
        is_emergency = bool(data.get("emergency", False))
        cam_confirmed = bool(data.get("cam_confirmed", False))
        cam_valid = bool(data.get("cam_valid", False))
        cam_conf = float(data.get("cam_conf", 0.0))
        sound_level = int(data.get("sound", 0))
        freq = float(data.get("freq", 0.0))
        delta_hz = float(data.get("delta_hz", 0.0))
        sound_type = str(data.get("sound_type", "AMBIENT"))

        confidence = 98.5 if is_siren else (85.0 if "HORN" in sound_type else 0.0)

        payload = {
            "junction_id": data.get("junction_id", "J1"),
            "approach": "North (MG Road ESP32)",
            "ir_presence": ir,
            "signal_state": data.get("signal_state", "GREEN" if is_emergency else "RED"),
            "siren_detected": is_siren,
            "emergency_verified": is_emergency,
            "cam_confirmed": cam_confirmed,
            "cam_valid": cam_valid,
            "cam_conf": cam_conf,
            "confidence": float(data.get("confidence", confidence)),
            "raw_sound_level": sound_level,
            "peak_freq": freq,
            "sweep_delta_hz": delta_hz,
            "sound_type": sound_type,
            "hardware_source": f"ESP32-Serial ({self.connected_port_name})"
        }
        self._forward_to_backend(payload)

    def _forward_to_backend(self, payload: Dict):
        """Sends payload to FastAPI & registers real hardware telemetry in DeviceRegistry."""
        ir = payload["ir_presence"]
        siren = payload["siren_detected"]
        sig_state = payload.get("signal_state", "RED")
        sound_type = payload.get("sound_type", "Ambient Traffic")
        freq = payload.get("peak_freq", 0.0)

        # 1. Always record heartbeat on DeviceRegistry
        try:
            from app.hardware.device_registry import device_registry
            device_registry.record_heartbeat(
                device_id=f"ESP32-{self.connected_port_name}",
                device_type="esp32",
                status="CONNECTED",
                payload={
                    "port": self.connected_port_name,
                    "raw_sound": payload["raw_sound_level"],
                    "peak_freq": freq,
                    "sound_type": sound_type
                }
            )

            # Record IR sensor
            device_registry.record_ir_reading(
                junction_id=payload["junction_id"],
                vehicle_present=ir,
                lane="MG Road North Gantry"
            )

            # Record traffic signal
            device_registry.record_signal_state(
                junction_id=payload["junction_id"],
                signal_state=sig_state,
                direction="NORTH"
            )

            # If sound or siren present, record acoustic
            if siren or payload["raw_sound_level"] > 1000:
                classification = "Ambulance Siren (FFT Sweep)" if siren else sound_type
                device_registry.record_siren_detection(
                    junction_id=payload["junction_id"],
                    siren_detected=siren,
                    classification=classification,
                    confidence=payload["confidence"],
                    direction="North-East" if siren else "Standby",
                    angle=42.0 if siren else 0.0
                )
        except Exception as ex:
            print(f"[ESP32 -> Registry Error] {ex}")

        # 2. Update backend in-memory live feed directly
        try:
            from app.simulation.live_feed import live_feed
            live_feed.set_ir_trigger(payload["junction_id"], ir)
            is_verified = payload.get("emergency_verified", False)
            live_feed.set_siren_trigger("AMB-108-KA-01", is_verified)
        except Exception:
            pass

        # 3. State change print
        if (ir != self.last_ir_state) or (siren != self.last_emergency_state):
            self.last_ir_state = ir
            self.last_emergency_state = siren
            print(f"[ESP32 -> Backend] State Transition: IR={ir} | Siren={siren} | Sound={payload['raw_sound_level']} | Signal={sig_state}")

    def _write_loop(self):
        """Asynchronous worker that drains write_queue so HTTP callers are never blocked."""
        while self.is_running:
            try:
                cmd = self.write_queue.get(timeout=0.2)
                if self.ser and self.ser.is_open:
                    try:
                        message = cmd.strip() + "\n"
                        self.ser.write(message.encode('utf-8'))
                        self.ser.flush()
                        # print(f"[Backend -> ESP32] Sent Command: {cmd.strip()}")
                    except Exception as e:
                        pass
                self.write_queue.task_done()
            except queue.Empty:
                continue
            except Exception:
                pass

    def send_command(self, cmd: str) -> bool:
        """Enqueues command string for ESP32 without blocking the caller."""
        if not self.ser or not self.ser.is_open:
            return False
        try:
            # Non-blocking enqueue
            if self.write_queue.full():
                try:
                    self.write_queue.get_nowait()
                except Exception:
                    pass
            self.write_queue.put_nowait(cmd)
            return True
        except Exception:
            return False


# Global singleton
serial_bridge = ESP32SerialBridge()

if __name__ == "__main__":
    print("=" * 60)
    print("  STMS ESP32 SERIAL BRIDGE LAUNCHER")
    print("=" * 60)
    detected_ports = ESP32SerialBridge.list_available_ports()
    print(f"Detected {len(detected_ports)} COM Ports:")
    for p in detected_ports:
        print(f" - {p['port']}: {p['description']} (Candidate: {p['is_esp32_candidate']})")

    if detected_ports:
        bridge = ESP32SerialBridge()
        if bridge.connect():
            bridge.start_background_listener()
            print("\nListening for ESP32 telemetry... Press Ctrl+C to stop.")
            try:
                while True:
                    time.sleep(1.0)
            except KeyboardInterrupt:
                bridge.disconnect()
    else:
        print("\nNo active COM ports detected. Please plug in the ESP32 USB cable.")
