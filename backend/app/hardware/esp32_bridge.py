"""
Raspberry Pi Gateway & ESP32 Microcontroller Serial/MQTT Communication Bridge.
Serializes signal preemption commands and handles heartbeat/ack from junction ESP32 controllers.
"""
from typing import Dict, List, Optional
import json
import time


class ESP32Bridge:
    """
    Protocol converter for Raspberry Pi gateway and ESP32 traffic light microcontrollers.
    """

    def __init__(self):
        self._connected_nodes: Dict[str, Dict] = {}

    def register_esp32_node(self, junction_id: str, ip_address: str, mac_address: str):
        """Registers an ESP32 hardware node."""
        self._connected_nodes[junction_id] = {
            "ip_address": ip_address,
            "mac_address": mac_address,
            "last_heartbeat": time.time(),
            "status": "ONLINE",
            "current_override": False,
        }

    def format_override_packet(
        self,
        junction_id: str,
        signal_states: Dict[str, str],
        override: bool = True,
    ) -> Dict[str, any]:
        """
        Formats binary/JSON serial payload for ESP32 UART / MQTT topic `stms/esp32/{junction_id}/override`.
        """
        payload = {
            "protocol_version": "1.0",
            "device_type": "ESP32_TRAFFIC_CONTROLLER",
            "junction_id": junction_id,
            "command": "CORRIDOR_OVERRIDE" if override else "RESTORE_NORMAL_CYCLE",
            "override_active": override,
            "signals": {
                "NORTH": signal_states.get("NORTH", "RED"),
                "EAST": signal_states.get("EAST", "RED"),
                "SOUTH": signal_states.get("SOUTH", "RED"),
                "WEST": signal_states.get("WEST", "RED"),
            },
            "timestamp": int(time.time()),
        }
        return payload

    def send_esp32_command(self, junction_id: str, signal_states: Dict[str, str], override: bool = True) -> Dict[str, any]:
        """
        Simulates transmitting payload to ESP32 microcontroller and receiving hardware ACK.
        """
        packet = self.format_override_packet(junction_id, signal_states, override)

        if junction_id in self._connected_nodes:
            self._connected_nodes[junction_id]["current_override"] = override
            self._connected_nodes[junction_id]["last_heartbeat"] = time.time()

        return {
            "status": "DELIVERED",
            "junction_id": junction_id,
            "ack_received": True,
            "ack_latency_ms": 14.2,
            "payload_sent": packet,
        }


# Global singleton instance
esp32_bridge = ESP32Bridge()
