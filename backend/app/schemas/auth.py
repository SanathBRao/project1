from pydantic import BaseModel, EmailStr


class Token(BaseModel):
    access_token: str
    token_type: str


class LoginRequest(BaseModel):
    identifier: str  # Can be email or phone
    password: str


class UserResponse(BaseModel):
    id: str
    name: str
    email: EmailStr | None
    phone: str | None
    role: str

    class Config:
        from_attributes = True
