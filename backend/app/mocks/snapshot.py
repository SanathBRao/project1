# Temporary mock bridge so the Traffic AI Dashboard receives valid JSON
import random
from datetime import datetime

_tick = 0

def build_real_snapshot():
    global _tick
    _tick += 1
    
    # Based on src/services/mockTrafficData.ts
    speed = 64 + int(random.uniform(-5, 5))
    metrics = [
        {"label": "Active Emergencies", "value": "2", "tone": "red", "trend": "↑ 1"},
        {"label": "Fleet Available", "value": "4/6", "tone": "green"},
        {"label": "Avg Response Time", "value": "4.1m", "tone": "blue", "trend": "↓ 30s"},
        {"label": "AI Detections (Today)", "value": "12", "tone": "orange"},
        {"label": "Signals Priority", "value": "3", "tone": "green"},
        {"label": "System Status", "value": "100%", "tone": "white"},
    ]

    return {
        "metrics": metrics,
        "ambulance": {
            "id": "AMB-102",
            "driver": "Ravi Kumar",
            "destination": "Victoria Hospital",
            "speed": speed,
            "eta": "4 min",
            "confidence": 98.4,
            "lat": 12.9716 + (_tick * 0.0001),
            "lng": 77.5946 + (_tick * 0.0001),
        },
        "corridor": {
            "ambulance": "AMB-102",
            "currentSignal": "Junction 3 (Cubbon Park)",
            "nextSignal": "Junction 4 (MG Road)",
            "thirdSignal": "Junction 5 (Brigade Rd)",
            "status": "ACTIVE",
            "eta": "4 min",
        },
        "systemHealth": {
            "cpu": random.randint(20, 80),
            "ram": random.randint(30, 70),
            "temperature": random.randint(40, 65),
            "network": "99.9% Uptime",
            "mqtt": "Connected",
            "api": "12ms Latency",
        },
        "ai": {
            "acoustic": "ACTIVE",
            "confidence": 98.4,
            "signature": "Indian_Ambulance_Siren_V1",
            "tdoa": "North-East",
            "angle": 45,
        },
        "sensors": {
            "microphones": "4/4 Online",
            "ir": "4/4 Online",
            "esp32": "Connected",
            "raspberryPi": "Active",
        },
        "junctions": [
            {"id": "J1", "lat": 12.9701, "lng": 77.5908, "state": "RED", "queue": 12},
            {"id": "J2", "lat": 12.9718, "lng": 77.5937, "state": "GREEN", "queue": 4},
            {"id": "J3", "lat": 12.9735, "lng": 77.5962, "state": "GREEN", "queue": 8},
        ],
        "hospitals": [
            {"id": "H1", "name": "Victoria Hospital", "lat": 12.9704, "lng": 77.5925, "capacity": "14/20 ER"},
            {"id": "H2", "name": "St. Johns Center", "lat": 12.9347, "lng": 77.6186, "capacity": "8/15 ER"},
        ],
        "logs": [],
        "notifications": [],
        "analytics": [],
        "route": [],
        "trafficDensity": [],
        "workflow": []
    }
