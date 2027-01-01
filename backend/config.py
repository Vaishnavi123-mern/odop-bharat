import json
import re
from functools import lru_cache
from typing import Dict, List, Literal, Set
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

KEY_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,24}$")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: Literal["development", "staging", "production"] = "development"
    DEMO_MODE: bool = False
    # Fail-closed sandbox payment gate (set ALLOW_SANDBOX_PAYMENTS=true on Render for ₹0 hackathon demo;
    # automatically disabled whenever live RAZORPAY_KEY_SECRET is configured)
    ALLOW_SANDBOX_PAYMENTS: bool = False

    # Database (repr=False prevents credential leakage in tracebacks/logs)
    MONGO_URI: str = Field(default="mongodb://localhost:27017", repr=False)
    MONGO_DB_NAME: str = Field(default="odop_bharat", min_length=1, max_length=63)

    # Auth (HS256 strictly locked — prevents alg:none / algorithm confusion)
    JWT_SECRET: str = Field(default="dev-insecure-jwt-secret-change-in-prod", repr=False)
    # Optional dedicated domain keys (falls back to domain-separated JWT_SECRET when unset so Render never crashes)
    BANK_VAULT_KEY: str = Field(default="", repr=False)
    PAYMENT_HMAC_KEY: str = Field(default="", repr=False)
    JWT_ALGORITHM: Literal["HS256"] = "HS256"
    JWT_EXPIRE_MINUTES: int = Field(default=720, ge=5, le=10080)

    # Email OTP MFA & Gmail SMTP Settings
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = Field(default=587, ge=1, le=65535)
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = Field(default="", repr=False)
    SMTP_FROM_NAME: str = "ODOP Bharat Security"
    # Render-safe HTTPS Email API (Brevo Free 300 emails/day, port 443 — bypasses Render SMTP port block)
    BREVO_API_KEY: str = Field(default="", repr=False)
    BREVO_SENDER_EMAIL: str = ""
    # Optional real inbox to receive OTPs for virtual seeded @odopbharat.gov.in officers (defaults to SMTP_USER)
    OFFICER_OTP_FORWARD_EMAIL: str = ""
    OTP_EXPIRE_SECONDS: int = Field(default=300, ge=60, le=900)
    OTP_MAX_ATTEMPTS: int = Field(default=5, ge=3, le=10)
    ENABLE_DNS_EMAIL_CHECK: bool = True

    # QR Passport Key Ring (zero-downtime key rotation)
    QR_ACTIVE_KEY_ID: str = "k1"
    QR_KEYS_JSON: str = Field(
        default='{"k1":"dev-insecure-hmac-secret-change-in-prod"}', repr=False
    )
    QR_REVOKED_KEY_IDS: str = ""

    # Provider-Abstracted AI
    AI_PROVIDER: str = "gemini"
    AI_MODEL: str = "gemini-2.5-flash"
    GEMINI_API_KEY: str = Field(default="", repr=False)
    AI_TIMEOUT_SECONDS: int = Field(default=18, ge=3, le=60)

    # Cloudinary Signed Uploads
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = Field(default="", repr=False)
    CLOUDINARY_API_SECRET: str = Field(default="", repr=False)

    # CORS (strict allowlist)
    CORS_ORIGINS: str = "http://localhost:5173"

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def qr_keys(self) -> Dict[str, str]:
        try:
            parsed = json.loads(self.QR_KEYS_JSON)
        except json.JSONDecodeError as exc:
            raise ValueError(f"QR_KEYS_JSON is not valid JSON: {exc}") from exc
        if not isinstance(parsed, dict) or not parsed or len(parsed) > 20:
            raise ValueError("QR_KEYS_JSON must be a JSON object with 1 to 20 keys")
        cleaned: Dict[str, str] = {}
        for k, v in parsed.items():
            key_id = str(k).strip()
            secret = str(v)
            if not key_id or not secret:
                raise ValueError("Every key_id and secret in QR_KEYS_JSON must be non-empty")
            if not KEY_ID_RE.match(key_id):
                raise ValueError(
                    f"Invalid QR key_id '{key_id}': only A-Z, a-z, 0-9, _, - allowed"
                )
            cleaned[key_id] = secret
        return cleaned

    @property
    def sandbox_payments_enabled(self) -> bool:
        """Fail-closed sandbox payment switch: auto-disabled whenever live Razorpay secret is configured."""
        if str(getattr(self, "RAZORPAY_KEY_SECRET", "") or "").strip():
            return False
        if self.APP_ENV == "development":
            return True
        return bool(self.ALLOW_SANDBOX_PAYMENTS)

    @property
    def revoked_key_ids(self) -> Set[str]:
        return {k.strip() for k in self.QR_REVOKED_KEY_IDS.split(",") if k.strip()}

    @model_validator(mode="after")
    def validate_security_config(self) -> "Settings":
        keys = self.qr_keys
        if self.QR_ACTIVE_KEY_ID not in keys:
            raise ValueError("QR_ACTIVE_KEY_ID must exist inside QR_KEYS_JSON")
        if self.QR_ACTIVE_KEY_ID in self.revoked_key_ids:
            raise ValueError("QR_ACTIVE_KEY_ID cannot be in QR_REVOKED_KEY_IDS")

        if self.APP_ENV in ("staging", "production"):
            if not (
                self.MONGO_URI.startswith("mongodb+srv://")
                or "tls=true" in self.MONGO_URI.lower()
            ):
                raise ValueError("Non-dev MONGO_URI must use TLS (mongodb+srv:// or tls=true)")
            if self.APP_ENV == "production" and self.DEMO_MODE:
                raise ValueError("DEMO_MODE must be False in production")
            if self.JWT_SECRET.startswith("dev-insecure") or len(self.JWT_SECRET) < 32:
                raise ValueError("Non-dev JWT_SECRET must be >= 32 chars and non-default")
            for key_id, secret in keys.items():
                if secret.startswith("dev-insecure") or len(secret) < 32:
                    raise ValueError(
                        f"Non-dev QR key '{key_id}' must be >= 32 chars and non-default"
                    )
            if not self.cors_origin_list:
                raise ValueError("Non-dev CORS_ORIGINS cannot be empty")
            for origin in self.cors_origin_list:
                if "*" in origin or not origin.startswith("https://"):
                    raise ValueError(
                        f"Non-dev CORS origin '{origin}' must be explicit HTTPS (no wildcard)"
                    )
        return self


@lru_cache()
def get_settings() -> Settings:
    return Settings()
