import re
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

PHONE_RE = re.compile(r"^\+?[0-9]{10,15}$")


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    role: Literal["artisan", "buyer", "verifier"] = "artisan"
    district_id: Optional[str] = Field(default=None, max_length=64)
    phone: Optional[str] = Field(default=None, min_length=10, max_length=16)

    @model_validator(mode="after")
    def validate_role_fields(self) -> "RegisterRequest":
        self.full_name = self.full_name.strip()
        if len(self.full_name) < 2:
            raise ValueError("full_name must contain at least 2 non-space characters")
        if self.district_id:
            self.district_id = self.district_id.strip().lower()
        if self.phone:
            cleaned = re.sub(r"[\s-]", "", self.phone.strip())
            if not PHONE_RE.match(cleaned):
                raise ValueError("phone must be 10 to 15 digits (optional leading +)")
            self.phone = cleaned
        if self.role in ("artisan", "verifier") and not self.district_id:
            raise ValueError("district_id is required for artisan and verifier accounts")
        return self


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserPublic(BaseModel):
    id: str
    full_name: str
    email: str
    role: Literal["artisan", "buyer", "verifier", "admin"]
    district_id: Optional[str] = None
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in_minutes: int
    user: UserPublic