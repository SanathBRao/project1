from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import engine, Base
import app.models  # noqa: F401 – ensures all ORM models are registered with Base.metadata

# ─── Routers ──────────────────────────────────────────────────────────────────
from app.routers import auth, missions, signals, corridor, sensors, analytics, ai_engine, hardware, devices, vision

# ─── WebSocket Hubs ───────────────────────────────────────────────────────────
from app.websocket import traffic_hub
from app.websocket.driver_hub import router as driver_ws_router
from app.websocket.dispatch_hub import router as dispatch_ws_router


import asyncio
from app.simulation.live_feed import live_feed
from app.hardware.serial_bridge import serial_bridge

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[STMS] Backend Starting...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("[STMS] Database tables ready")
    
    # Start live simulation feed
    feed_task = asyncio.create_task(live_feed.start())
    
    # Auto-detect and connect physical ESP32 if plugged in
    try:
        port = serial_bridge.auto_detect_port()
        if port:
            if serial_bridge.connect(port):
                serial_bridge.start_background_listener()
                print(f"[STMS] Auto-connected to physical ESP32 on {port}")
    except Exception as ex:
        print(f"[STMS] ESP32 auto-connect notice: {ex}")
    
    yield
    
    serial_bridge.disconnect()
    live_feed.stop()
    feed_task.cancel()
    await engine.dispose()
    print("[STMS] Backend Shutting down...")


app = FastAPI(
    title="STMS API",
    version="1.0.0",
    description="Smart Traffic Management System — Backend API",
    lifespan=lifespan,
)

# ─── CORS ─────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── REST Routers ─────────────────────────────────────────────────────────────
app.include_router(auth.router)          # POST  /auth/login
app.include_router(missions.router)      # GET/POST/PATCH  /missions/*
app.include_router(signals.router)       # GET/PATCH  /signals/*   GET /signals/junctions/*
app.include_router(corridor.router)      # POST  /corridor/activate|complete|abort
app.include_router(sensors.router)       # POST  /sensors/ingest   /sensors/ai-predictions
app.include_router(analytics.router)     # GET   /analytics/summary
app.include_router(ai_engine.router)     # POST  /ai/* (MFCC, TDOA, Sensor Fusion, 3-Intersection)
app.include_router(hardware.router)      # GET/POST /hardware/* (ESP32 Serial Bridge & Port Scanner)
app.include_router(devices.router)       # GET/POST /api/* (Heartbeats, System Status, Real Telemetry)
app.include_router(vision.router, prefix="/api") # POST /api/vision/* (ESP32-CAM Frame Classifier)
app.include_router(vision.router)                # POST /vision/*

# ─── WebSocket Endpoints ──────────────────────────────────────────────────────
app.include_router(traffic_hub.router)   # ws/traffic          → Traffic AI Dashboard
app.include_router(driver_ws_router)     # ws/driver/{amb_id}  → Driver App
app.include_router(dispatch_ws_router)   # ws/dispatch         → Dispatch Dashboard


@app.get("/", tags=["health"])
def root():
    return {
        "status": "STMS Backend operational",
        "version": "1.0.0",
        "endpoints": {
            "docs": "/docs",
            "redoc": "/redoc",
            "websocket_traffic": "ws://.../ws/traffic",
            "websocket_driver": "ws://.../ws/driver/{ambulance_id}",
            "websocket_dispatch": "ws://.../ws/dispatch",
        },
    }


@app.get("/health", tags=["health"])
@app.get("/api/health", tags=["health"])
def health():
    return {"status": "ok", "system": "STMS", "version": "2.0.0"}

