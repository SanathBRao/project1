import asyncio
from app.database import AsyncSessionLocal
from app.models.user import User
from app.models.fleet import Driver, Ambulance
from app.auth import get_password_hash
from sqlalchemy import select

async def seed():
    async with AsyncSessionLocal() as db:
        # Check if dispatcher user exists
        res = await db.execute(select(User).where(User.email == "dispatch@stms.gov.in"))
        dispatcher = res.scalar_one_or_none()

        if not dispatcher:
            pass_hash = get_password_hash("dispatch123")
            dispatcher = User(
                name="Dispatch Controller",
                email="dispatch@stms.gov.in",
                phone="+919876543210",
                password_hash=pass_hash,
                role="dispatcher",
                is_active=True,
            )
            db.add(dispatcher)

            # Add an admin user
            admin = User(
                name="System Admin",
                email="admin@stms.gov.in",
                phone="+919999999999",
                password_hash=get_password_hash("admin123"),
                role="admin",
                is_active=True,
            )
            db.add(admin)

            # Add a driver user
            driver_user = User(
                name="Ravi Kumar",
                email="ravi@stms.gov.in",
                phone="+919888888888",
                password_hash=get_password_hash("driver123"),
                role="driver",
                is_active=True,
            )
            db.add(driver_user)

            await db.commit()
            print("Seed users created successfully!")
        else:
            print("Seed users already exist.")

if __name__ == "__main__":
    asyncio.run(seed())
