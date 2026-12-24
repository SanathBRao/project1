import asyncio
import uuid
from app.database import engine, Base, AsyncSessionLocal
import app.models
from app.models.user import User
from app.auth import hash_password

async def init():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    print("Database tables created.")

    async with AsyncSessionLocal() as session:
        # Seed Admin
        admin_user = User(
            id=uuid.uuid4(),
            name="Chief Traffic Officer",
            email="admin@stms.gov.in",
            phone="+91 80 2294 2222",
            password_hash=hash_password("admin123"),
            role="admin",
            badge_id="BTP-CTRL-882",
            department="Bengaluru Traffic Police Command Hub",
            is_active=True
        )
        # Seed Ambulance Pilot
        amb_user = User(
            id=uuid.uuid4(),
            name="Ravi Kumar (Pilot)",
            email="ambulance@108.gov.in",
            phone="+91 98450 10801",
            password_hash=hash_password("driver123"),
            role="ambulance",
            ambulance_id="AMB-108-KA-01",
            badge_id="108-PLT-402",
            hospital_name="Victoria Hospital Super Specialty Base Hub",
            vehicle_model="Force Traveller ALS (Type D)",
            is_active=True
        )
        # Seed Dispatcher
        dsp_user = User(
            id=uuid.uuid4(),
            name="Pooja Hegde",
            email="dispatch@108.gov.in",
            phone="+91 80 108 0000",
            password_hash=hash_password("dispatch123"),
            role="dispatch",
            badge_id="108-DSP-119",
            station_id="KA-BLR-CTRL-108",
            hospital_name="Victoria Hospital Emergency Command",
            is_active=True
        )
        session.add_all([admin_user, amb_user, dsp_user])
        await session.commit()
    print("Seed users created successfully in SQLite database.")

if __name__ == "__main__":
    asyncio.run(init())
