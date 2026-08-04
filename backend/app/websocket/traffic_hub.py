import asyncio
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy.ext.asyncio import AsyncSession

# For now, we will generate the snapshot internally or pull from DB.
# In a full system, this would aggregate data from Postgres and Redis.
# We'll use the mocked snapshot structure that the frontend expects.
from app.mocks.snapshot import build_real_snapshot
from app.websocket.connection_manager import manager

router = APIRouter(tags=["websocket"])

@router.websocket("/ws/traffic")
async def traffic_websocket(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Generate the live traffic snapshot
            # This integrates with DB/Redis in real-world
            snapshot = build_real_snapshot()
            await websocket.send_json(snapshot)
            await asyncio.sleep(2.5)
    except WebSocketDisconnect:
        manager.disconnect(websocket)
