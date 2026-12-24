"""
Seed data script for PostgreSQL: Junctions, Signals, Hospitals, Ambulances, Drivers.
"""
import asyncio
from datetime import datetime, timezone
import uuid

from sqlalchemy import select
from app.database import AsyncSessionLocal
from app.models.user import User
from app.models.infrastructure import Junction, TrafficSignal, Hospital, SignalState, SignalMode
from app.models.fleet import Driver, Ambulance, DriverStatus, AmbulanceStatus, AmbulanceType
from app.auth import hash_password


async def seed_data():
    async with AsyncSessionLocal() as db:
        print("[STMS Seed] Seeding database data...")

        # 1. Seed Users if not present
        res = await db.execute(select(User).where(User.email == "admin@stms.in"))
        admin_user = res.scalar_one_or_none()

        if not admin_user:
            admin_user = User(
                name="System Admin",
                email="admin@stms.in",
                phone="+919999999999",
                password_hash=hash_password("admin123"),
                role="admin",
                is_active=True,
            )
            db.add(admin_user)

        res = await db.execute(select(User).where(User.email == "dispatch@stms.in"))
        dispatch_user = res.scalar_one_or_none()
        if not dispatch_user:
            dispatch_user = User(
                name="Dispatch Controller",
                email="dispatch@stms.in",
                phone="+919876543210",
                password_hash=hash_password("dispatch123"),
                role="dispatcher",
                is_active=True,
            )
            db.add(dispatch_user)

        res = await db.execute(select(User).where(User.email == "driver@stms.in"))
        driver_user = res.scalar_one_or_none()
        if not driver_user:
            driver_user = User(
                name="Ravi Kumar",
                email="driver@stms.in",
                phone="+919888888888",
                password_hash=hash_password("driver123"),
                role="driver",
                is_active=True,
            )
            db.add(driver_user)

        await db.commit()

        # 2. Seed Driver Profile
        res = await db.execute(select(Driver).where(Driver.driver_code == "DRV-042"))
        driver_profile = res.scalar_one_or_none()
        if not driver_profile:
            driver_profile = Driver(
                user_id=driver_user.id,
                driver_code="DRV-042",
                licence_number="KA-01-2024-00123",
                licence_type="ALS",
                station="Central Depot",
                status=DriverStatus.on_mission.value,
                total_missions=42,
                avg_response_min=4.1,
            )
            db.add(driver_profile)
            await db.commit()

        # 3. Seed Ambulances
        res = await db.execute(select(Ambulance).where(Ambulance.unit_code == "AMB-101"))
        amb101 = res.scalar_one_or_none()
        if not amb101:
            amb101 = Ambulance(
                unit_code="AMB-101",
                registration="KA-01-EQ-1001",
                type=AmbulanceType.ALS.value,
                status=AmbulanceStatus.dispatched.value,
                current_driver_id=driver_profile.id,
                last_lat=12.9698,
                last_lng=77.5898,
                last_gps_at=datetime.now(timezone.utc),
            )
            db.add(amb101)

        res = await db.execute(select(Ambulance).where(Ambulance.unit_code == "AMB-102"))
        amb102 = res.scalar_one_or_none()
        if not amb102:
            amb102 = Ambulance(
                unit_code="AMB-102",
                registration="KA-01-EQ-1002",
                type=AmbulanceType.ALS.value,
                status=AmbulanceStatus.idle.value,
                last_lat=12.9720,
                last_lng=77.5930,
                last_gps_at=datetime.now(timezone.utc),
            )
            db.add(amb102)

        await db.commit()

        # 4. Seed Hospitals
        hospitals_data = [
            {
                "name": "Victoria Hospital",
                "address": "Fort, Near City Market, Bengaluru",
                "lat": 12.9704,
                "lng": 77.5925,
                "er_capacity": 25,
                "er_available": 14,
                "contact_phone": "+918026701150",
            },
            {
                "name": "St. Johns Trauma Center",
                "address": "Koramangala 2nd Block, Bengaluru",
                "lat": 12.9347,
                "lng": 77.6186,
                "er_capacity": 30,
                "er_available": 18,
                "contact_phone": "+918022065000",
            },
            {
                "name": "Command Hospital (Air Force)",
                "address": "HAL Old Airport Rd, Agaram, Bengaluru",
                "lat": 12.9621,
                "lng": 77.6472,
                "er_capacity": 20,
                "er_available": 8,
                "contact_phone": "+918025369000",
            },
        ]

        for h in hospitals_data:
            res = await db.execute(select(Hospital).where(Hospital.name == h["name"]))
            if not res.scalar_one_or_none():
                db.add(Hospital(**h))

        await db.commit()

        # 5. Seed Junctions & Traffic Signals
        junctions_data = [
            {"code": "J1", "name": "Junction 1 - MG Road", "lat": 12.9710, "lng": 77.5922, "area": "Shivajinagar"},
            {"code": "J2", "name": "Junction 2 - Brigade Road", "lat": 12.9725, "lng": 77.5946, "area": "CBD"},
            {"code": "J3", "name": "Junction 3 - Residency Road", "lat": 12.9740, "lng": 77.5967, "area": "Ashok Nagar"},
            {"code": "J4", "name": "Junction 4 - Trinity Circle", "lat": 12.9722, "lng": 77.5990, "area": "Indiranagar"},
            {"code": "J5", "name": "Junction 5 - Richmond Circle", "lat": 12.9755, "lng": 77.5992, "area": "Richmond Town"},
            {"code": "J6", "name": "Junction 6 - Hosur Road", "lat": 12.9780, "lng": 77.6022, "area": "Shanthi Nagar"},
        ]

        for j in junctions_data:
            res = await db.execute(select(Junction).where(Junction.junction_code == j["code"]))
            junction_obj = res.scalar_one_or_none()

            if not junction_obj:
                junction_obj = Junction(
                    junction_code=j["code"],
                    name=j["name"],
                    lat=j["lat"],
                    lng=j["lng"],
                    area=j["area"],
                    microphone_count=4,
                    ir_sensor_count=4,
                    esp32_id=f"ESP32-{j['code']}",
                    is_active=True,
                )
                db.add(junction_obj)
                await db.flush()

                # Add signal for junction
                signal_obj = TrafficSignal(
                    junction_id=junction_obj.id,
                    state=SignalState.GREEN.value if j["code"] in ("J1", "J2") else SignalState.RED.value,
                    mode=SignalMode.priority.value if j["code"] == "J1" else SignalMode.normal.value,
                    queue_count=12,
                    green_duration_s=45,
                    red_duration_s=45,
                    last_changed_at=datetime.now(timezone.utc),
                )
                db.add(signal_obj)

        await db.commit()
        print("[STMS Seed] Data seeding completed successfully!")


if __name__ == "__main__":
    asyncio.run(seed_data())
