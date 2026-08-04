import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from app.database import AsyncSessionLocal
from app.models.user import User
from app.auth import verify_password, create_access_token
from sqlalchemy import select

async def main():
    async with AsyncSessionLocal() as db:
        stmt = select(User).where(User.email == "dispatch@stms.gov.in")
        res = await db.execute(stmt)
        user = res.scalar_one_or_none()
        print("FOUND USER:", user.name, user.email, user.role, user.is_active if user else "NONE")
        if user:
            v = verify_password("dispatch123", user.password_hash)
            print("VERIFY PASSWORD:", v)
            token = create_access_token({"sub": str(user.id), "role": user.role})
            print("ACCESS TOKEN CREATED:", token)

if __name__ == "__main__":
    asyncio.run(main())
