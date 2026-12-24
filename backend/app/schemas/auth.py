from pydantic import BaseModel, EmailStr
from typing import Optional


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user_id: str
    name: str


class LoginRequest(BaseModel):
    identifier: str  # Email, Phone, or Unit ID
    password: str


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    role: str = "ambulance"
    phone: Optional[str] = None
    badge_id: Optional[str] = None
    ambulance_id: Optional[str] = None
    hospital_name: Optional[str] = None
    department: Optional[str] = None
    vehicle_model: Optional[str] = None
    station_id: Optional[str] = None


class UserResponse(BaseModel):
    id: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    role: str
    badge_id: Optional[str] = None
    ambulance_id: Optional[str] = None
    hospital_name: Optional[str] = None
    department: Optional[str] = None
    vehicle_model: Optional[str] = None
    station_id: Optional[str] = None
    is_active: bool = True

    model_config = {"from_attributes": True}
