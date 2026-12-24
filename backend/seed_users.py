import asyncio
from app.database import AsyncSessionLocal
from app.models.user import User
from app.auth import hash_password
from sqlalchemy import select

async def seed():
    async with AsyncSessionLocal() as db:
        # Check if admin user exists
        res = await db.execute(select(User).where(User.email == "admin@stms.in"))
        admin = res.scalar_one_or_none()

        if not admin:
            # Add an admin user
            admin = User(
                name="System Admin",
                email="admin@stms.in",
                phone="+919999999999",
                password_hash=hash_password("admin123"),
                role="admin",
                is_active=True,
            )
            db.add(admin)
            
            # Add dispatcher
            dispatcher = User(
                name="Dispatch Controller",
                email="dispatch@stms.in",
                phone="+919876543210",
                password_hash=hash_password("dispatch123"),
                role="dispatcher",
                is_active=True,
            )
            db.add(dispatcher)

            # Add a driver user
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
            print("Seed users created successfully!")
        else:
            print("Seed users already exist.")

if __name__ == "__main__":
    asyncio.run(seed())
