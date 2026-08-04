from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import engine, Base
import app.models  # noqa: F401 – ensures all ORM models are registered with Base.metadata

# ─── Routers ──────────────────────────────────────────────────────────────────
from app.routers import auth, missions, signals, corridor, sensors, analytics, ai_engine

# ─── WebSocket Hubs ───────────────────────────────────────────────────────────
from app.websocket import traffic_hub
from app.websocket.driver_hub import router as driver_ws_router
from app.websocket.dispatch_hub import router as dispatch_ws_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[STMS] Backend Starting...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("[STMS] Database tables ready")
    yield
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
    allow_origins=settings.origins_list,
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
def health():
    return {"status": "ok"}
