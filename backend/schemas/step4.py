"""Strict Pydantic v2 schemas for Step 4: Aadhaar KYC, Offline AI Studio, Subsidies, Multilingual Chat, Commerce.

Zero-Trust Hardened:
- SecretStr + hide_input_in_errors=True + length cap for Aadhaar input (ZERO leakage in repr/logs/422)
- AI Craft Studio locked to 100% offline (`mode: Literal["offline"]`)
- Chat translation supports `offline` or `smart_offline_first` (PII-shielded Option B fallback for complex sentences)
- extra="forbid", allow_inf_nan=False, verified against all 75 official UP districts
- Blocks MongoDB '$' operator prefixes, BiDi Trojan-Source chars, null bytes, and XSS markup
"""

import re
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator
from data.up_odop_catalog import SUPPORTED_CHAT_LANGUAGES, get_district_by_id
from core.aadhaar_vault import validate_aadhaar_number


DISTRICT_ID_PATTERN = r"^UP-[A-Z0-9]{2,6}$"
_XSS_OR_CTRL_OR_BIDI_RE = re.compile(
    r"(?i)(?:<\s*script|javascript:|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069])"
)


def _validate_lang_code(value: str) -> str:
    code = value.strip().lower()
    if code not in SUPPORTED_CHAT_LANGUAGES:
        allowed = ", ".join(sorted(SUPPORTED_CHAT_LANGUAGES.keys()))
        raise ValueError(f"Unsupported language '{code}'. Allowed: {allowed}")
    return code


def _validate_real_up_district(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    if "\n" in value or "\r" in value:
        raise ValueError("Newline characters are not allowed in district_id")
    if not get_district_by_id(value):
        raise ValueError(f"Unknown UP district_id '{value}'. Must be one of the 75 official UP districts.")
    return value


def _validate_safe_text(value: Optional[str], block_mongo_dollar: bool = False) -> Optional[str]:
    if value is None:
        return None
    if _XSS_OR_CTRL_OR_BIDI_RE.search(value):
        raise ValueError("Text contains disallowed control/BiDi characters or unsafe script markup")
    if block_mongo_dollar and value.lstrip().startswith("$"):
        raise ValueError("Field cannot start with '$'")
    return value


# ---------------------------------------------------------------------------
# 0. Anti-Fraud Aadhaar KYC Verification Schema (SecretStr + hide_input_in_errors + Verhoeff)
# ---------------------------------------------------------------------------
class AadhaarVerifyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)

    aadhaar_number: SecretStr = Field(..., description="12-digit UIDAI Aadhaar number (masked in all logs & errors)")
    consent_given: Literal[True]

    @field_validator("aadhaar_number")
    @classmethod
    def check_verhoeff_aadhaar(cls, v: SecretStr) -> SecretStr:
        raw = v.get_secret_value()
        if len(raw) > 20:
            raise ValueError("Aadhaar input exceeds maximum allowed length.")
        ok, digits, reason = validate_aadhaar_number(raw)
        if not ok:
            raise ValueError(reason)
        return SecretStr(digits)


# ---------------------------------------------------------------------------
# 1. 100% Offline AI Craft Studio Schemas
# ---------------------------------------------------------------------------
class AICatalogGenerateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    craft_notes: str = Field(..., min_length=10, max_length=1000)
    district_id: str = Field(..., pattern=DISTRICT_ID_PATTERN)
    base_price_inr: float = Field(..., gt=0, le=10_000_000, allow_inf_nan=False)
    material: Optional[str] = Field(default=None, max_length=120)
    mode: Literal["offline"] = "offline"

    @field_validator("district_id")
    @classmethod
    def check_district(cls, v: str) -> str:
        return _validate_real_up_district(v) or v

    @field_validator("craft_notes", "material")
    @classmethod
    def check_text(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_text(v)


class AICatalogGenerateResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title_en: str
    title_hi: str
    description_en: str
    description_hi: str
    suggested_tags: List[str]
    suggested_price_band_inr: Dict[str, float]
    gi_authenticity_note: str
    engine_used: str
    privacy_mode: str
    pii_redacted_count: int


# ---------------------------------------------------------------------------
# 2. Subsidy Calculator Schemas (Margin Money + MDA)
# ---------------------------------------------------------------------------
class MarginMoneyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    project_cost_inr: float = Field(..., ge=50_000, le=500_000_000, allow_inf_nan=False)
    beneficiary_category: Literal["general", "sc_st_obc_women_minority_divyang"] = "general"
    district_id: Optional[str] = Field(default=None, pattern=DISTRICT_ID_PATTERN)

    @field_validator("district_id")
    @classmethod
    def check_district(cls, v: Optional[str]) -> Optional[str]:
        return _validate_real_up_district(v)


class MDARequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    fair_type: Literal["domestic", "international"]
    stall_rent_inr: float = Field(..., ge=0, le=10_000_000, allow_inf_nan=False)
    airfare_inr: float = Field(default=0.0, ge=0, le=5_000_000, allow_inf_nan=False)
    publicity_inr: float = Field(default=0.0, ge=0, le=5_000_000, allow_inf_nan=False)
    fairs_attended_this_year: int = Field(default=0, ge=0, le=20)


# ---------------------------------------------------------------------------
# 3. Auto-Translated Buyer <-> Artisan Messaging (Inquiries)
# ---------------------------------------------------------------------------
class InquiryCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    product_id: str = Field(..., min_length=6, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    initial_message: str = Field(..., min_length=1, max_length=1000)
    buyer_language: str = Field(default="en", min_length=2, max_length=5)
    translation_mode: Literal["offline", "smart_offline_first"] = "smart_offline_first"

    @field_validator("buyer_language")
    @classmethod
    def check_buyer_lang(cls, v: str) -> str:
        return _validate_lang_code(v)

    @field_validator("initial_message")
    @classmethod
    def check_msg(cls, v: str) -> str:
        return _validate_safe_text(v) or v


class InquiryMessageRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    text: str = Field(..., min_length=1, max_length=1000)
    translation_mode: Literal["offline", "smart_offline_first"] = "smart_offline_first"

    @field_validator("text")
    @classmethod
    def check_msg(cls, v: str) -> str:
        return _validate_safe_text(v) or v


class LanguagePreferenceUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    preferred_language: str = Field(..., min_length=2, max_length=5)

    @field_validator("preferred_language")
    @classmethod
    def check_pref_lang(cls, v: str) -> str:
        return _validate_lang_code(v)


# ---------------------------------------------------------------------------
# 4. Commerce: Direct Orders & Fair B2B Bulk Orders
# ---------------------------------------------------------------------------
class DirectOrderCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    product_id: str = Field(..., min_length=6, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    quantity: int = Field(..., ge=1, le=500)
    shipping_city: str = Field(..., min_length=2, max_length=80)
    shipping_country: str = Field(default="India", min_length=2, max_length=60)
    notes: Optional[str] = Field(default=None, max_length=300)

    @field_validator("shipping_city", "shipping_country")
    @classmethod
    def check_loc(cls, v: str) -> str:
        return _validate_safe_text(v, block_mongo_dollar=True) or v

    @field_validator("notes")
    @classmethod
    def check_notes(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_text(v)


class BulkOrderCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    district_id: str = Field(..., pattern=DISTRICT_ID_PATTERN)
    craft_category: str = Field(..., min_length=2, max_length=60)
    total_quantity: int = Field(..., ge=20, le=50_000)
    max_unit_price_inr: float = Field(..., gt=0, le=1_000_000, allow_inf_nan=False)
    delivery_deadline_days: int = Field(default=30, ge=7, le=180)
    prioritize_low_export_districts: bool = True

    @field_validator("district_id")
    @classmethod
    def check_district(cls, v: str) -> str:
        return _validate_real_up_district(v) or v

    @field_validator("craft_category")
    @classmethod
    def check_cat(cls, v: str) -> str:
        return _validate_safe_text(v, block_mongo_dollar=True) or v


class AllocationConsentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    decision: Literal["accepted", "declined"]
    artisan_note: Optional[str] = Field(default=None, max_length=300)

    @field_validator("artisan_note")
    @classmethod
    def check_note(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_text(v)
