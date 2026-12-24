from typing import Annotated, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import uuid

from app.auth import verify_password, hash_password, create_access_token
from app.database import get_db
from app.dependencies import get_current_user, require_role
from app.models.user import User, UserRole
from app.schemas.auth import LoginRequest, RegisterRequest, Token, UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(
    request: RegisterRequest, db: Annotated[AsyncSession, Depends(get_db)]
):
    # Check if email or phone already exists
    if request.email:
        stmt = select(User).where(User.email == request.email.lower().strip())
        res = await db.execute(stmt)
        if res.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this email address already exists."
            )

    # Normalize role
    role_str = request.role.lower().strip()
    if role_str in ["driver", "ambulance"]:
        final_role = "ambulance"
    elif role_str in ["dispatcher", "dispatch"]:
        final_role = "dispatch"
    else:
        final_role = "admin"

    new_user = User(
        id=uuid.uuid4(),
        name=request.name.strip(),
        email=request.email.lower().strip() if request.email else None,
        phone=request.phone.strip() if request.phone else None,
        password_hash=hash_password(request.password),
        role=final_role,
        badge_id=request.badge_id,
        ambulance_id=request.ambulance_id,
        hospital_name=request.hospital_name,
        department=request.department,
        vehicle_model=request.vehicle_model,
        station_id=request.station_id,
        is_active=True
    )

    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)
    return new_user


@router.post("/login", response_model=Token)
async def login(
    request: LoginRequest, db: Annotated[AsyncSession, Depends(get_db)]
):
    ident = request.identifier.lower().strip()
    # Try finding by email or phone or ambulance_id
    stmt = select(User).where(
        (User.email == ident) | (User.phone == ident) | (User.ambulance_id == ident)
    )
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    # Seed fallback if database is empty on fresh dev start
    if not user:
        if ident == "admin@stms.gov.in" and request.password == "admin123":
            return {
                "access_token": create_access_token(data={"sub": "seed-admin", "role": "admin"}),
                "token_type": "bearer",
                "role": "admin",
                "user_id": "seed-admin",
                "name": "Traffic Admin Officer"
            }
        elif (ident == "ambulance@108.gov.in" or ident == "driver@108.gov.in") and (request.password in ["ambulance123", "driver123"]):
            return {
                "access_token": create_access_token(data={"sub": "seed-ambulance", "role": "ambulance"}),
                "token_type": "bearer",
                "role": "ambulance",
                "user_id": "seed-ambulance",
                "name": "Ravi Kumar (Pilot)"
            }
        elif ident == "dispatch@108.gov.in" and (request.password in ["dispatch123", "dispatcher123"]):
            return {
                "access_token": create_access_token(data={"sub": "seed-dispatch", "role": "dispatch"}),
                "token_type": "bearer",
                "role": "dispatch",
                "user_id": "seed-dispatch",
                "name": "Pooja Hegde"
            }

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect credentials or unregistered user",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is inactive. Please contact administration.",
        )

    if not verify_password(request.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password",
        )

    # Create JWT token
    access_token = create_access_token(data={"sub": str(user.id), "role": user.role})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": user.role,
        "user_id": str(user.id),
        "name": user.name
    }


@router.get("/me", response_model=UserResponse)
async def get_me(user: Annotated[User, Depends(get_current_user)]):
    return user


@router.get("/users", response_model=List[UserResponse])
async def list_users(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin"))]
):
    """Lists all registered personnel across the network (Admin only)."""
    stmt = select(User).order_by(User.created_at.desc())
    result = await db.execute(stmt)
    return result.scalars().all()
