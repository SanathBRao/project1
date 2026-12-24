from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import decode_token
from app.database import get_db
from app.models.user import User

bearer = HTTPBearer(auto_error=False)


def normalize_role(role: str) -> str:
    r = role.lower().strip()
    if r in ["driver", "ambulance"]:
        return "ambulance"
    if r in ["dispatcher", "dispatch"]:
        return "dispatch"
    return "admin"


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> User:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    try:
        payload = decode_token(credentials.credentials)
        user_id: str = payload["sub"]
    except (ValueError, KeyError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user:
        # Check if seed user
        if user_id.startswith("seed-"):
            seed_role = payload.get("role", "admin")
            return User(
                id=user_id,
                name="Seed Operator",
                email=f"{seed_role}@stms.gov.in",
                role=seed_role,
                is_active=True
            )
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account is inactive")

    return user


def require_role(*roles: str):
    normalized_allowed = [normalize_role(r) for r in roles]

    async def _check(user: Annotated[User, Depends(get_current_user)]) -> User:
        user_norm_role = normalize_role(user.role)
        if user_norm_role not in normalized_allowed and "admin" not in normalized_allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: role '{user.role}' cannot access this resource."
            )
        return user

    return _check
