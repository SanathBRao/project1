"""
Hardware Management & Serial Controller Router
==============================================
Exposes endpoints for listing COM ports, connecting/disconnecting ESP32 serial bridge,
checking real hardware telemetry, and commanding physical LEDs.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict
from app.hardware.serial_bridge import serial_bridge, ESP32SerialBridge

router = APIRouter(prefix="/hardware", tags=["Hardware"])


class ConnectRequest(BaseModel):
    port: Optional[str] = None
    baudrate: int = 115200


class CommandRequest(BaseModel):
    command: str  # e.g. "CMD:GREEN", "CMD:RED", "CMD:RESET"


@router.get("/ports")
async def get_available_ports():
    """Lists all detected COM/USB serial ports on the host system."""
    ports = ESP32SerialBridge.list_available_ports()
    return {
        "count": len(ports),
        "ports": ports,
        "recommended_port": serial_bridge.auto_detect_port()
    }


@router.get("/status")
async def get_hardware_status():
    """Returns the current connection and telemetry status of the ESP32 bridge."""
    is_connected = bool(serial_bridge.ser and serial_bridge.ser.is_open)
    return {
        "connected": is_connected,
        "port": serial_bridge.connected_port_name,
        "baudrate": serial_bridge.baudrate,
        "is_running": serial_bridge.is_running,
        "messages_count": serial_bridge.messages_count,
        "bytes_received": serial_bridge.bytes_received,
        "last_ir_detected": serial_bridge.last_ir_state,
        "last_sound_level": serial_bridge.last_sound_level,
        "last_emergency": serial_bridge.last_emergency_state,
        "mode": "Physical Serial (ESP32 Live)" if is_connected else "Virtual Simulation Mode"
    }


@router.post("/connect")
async def connect_hardware(req: ConnectRequest):
    """Initiates serial connection with the specified or auto-detected COM port."""
    serial_bridge.baudrate = req.baudrate
    success = serial_bridge.connect(req.port)
    if not success:
        raise HTTPException(status_code=400, detail="Could not connect to specified COM port. Please ensure ESP32 is plugged in and not in use by Arduino IDE.")
    
    serial_bridge.start_background_listener()
    return {
        "status": "connected",
        "port": serial_bridge.connected_port_name,
        "baudrate": serial_bridge.baudrate
    }


@router.post("/disconnect")
async def disconnect_hardware():
    """Closes the active serial connection."""
    serial_bridge.disconnect()
    return {"status": "disconnected"}


@router.post("/command")
async def send_hardware_command(req: CommandRequest):
    """Sends a control command to physical ESP32 LEDs/relays."""
    if not serial_bridge.ser or not serial_bridge.ser.is_open:
        raise HTTPException(status_code=400, detail="Hardware not connected. Connect a COM port first.")
    
    sent = serial_bridge.send_command(req.command)
    return {"status": "sent" if sent else "failed", "command": req.command}


@router.get("/serial-logs")
async def get_serial_logs(limit: int = 150):
    """Retrieves real-time serial monitor telemetry logs from the ring buffer."""
    logs = list(serial_bridge.raw_logs)[-limit:]
    return {
        "count": len(logs),
        "is_connected": bool(serial_bridge.ser and serial_bridge.ser.is_open),
        "connected_port": serial_bridge.connected_port_name,
        "logs": logs
    }
