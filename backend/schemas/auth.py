from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

from core.email_guard import normalize_and_validate_indian_mobile


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=16)
    password: str = Field(..., min_length=8, max_length=128)
    # Admin cannot self-register; verifier self-registration is blocked unconditionally in routes/auth.py
    role: Literal["artisan", "buyer", "verifier"] = "artisan"
    district_id: Optional[str] = Field(default=None, max_length=64)

    @model_validator(mode="after")
    def validate_role_fields(self) -> "RegisterRequest":
        self.full_name = self.full_name.strip()
        if len(self.full_name) < 2:
            raise ValueError("full_name must contain at least 2 non-space characters")
        self.phone = normalize_and_validate_indian_mobile(self.phone)
        if self.district_id:
            self.district_id = self.district_id.strip().upper()
        if self.role in ("artisan", "verifier") and not self.district_id:
            raise ValueError("district_id is required for artisan and verifier accounts")
        return self


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class VerifyOtpRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    challenge_id: str = Field(..., min_length=12, max_length=64, pattern=r"^otp_[a-f0-9]{20,32}$")
    otp_code: str = Field(..., min_length=6, max_length=6, pattern=r"^[0-9]{6}$")


class ResendOtpRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    challenge_id: str = Field(..., min_length=12, max_length=64, pattern=r"^otp_[a-f0-9]{20,32}$")


class OtpChallengeResponse(BaseModel):
    otp_required: Literal[True] = True
    challenge_id: str
    purpose: Literal["register", "login"]
    masked_email: str
    expires_in_seconds: int
    delivery_mode: Literal["gmail_smtp", "dev_console"]
    message: str
    dev_otp_preview: Optional[str] = None


class UserPublic(BaseModel):
    id: str
    full_name: str
    email: str
    phone: Optional[str] = None
    role: Literal["artisan", "buyer", "verifier", "admin"]
    district_id: Optional[str] = None
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in_minutes: int
    user: UserPublic
