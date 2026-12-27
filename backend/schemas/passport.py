import re
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

_SAFE_CITY_RE = re.compile(r"\A[A-Za-z0-9 .,'-]{1,80}\Z")


class VerifierDecisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    decision: Literal["approved", "rejected"]
    inspection_notes: str = Field(min_length=5, max_length=1000)
    physical_checklist: Dict[str, bool] = Field(
        default_factory=lambda: {
            "artisan_identity_checked": True,
            "workshop_origin_verified": True,
            "craft_authenticity_verified": True,
        }
    )
    geo_lat: Optional[float] = Field(default=None, ge=6.0, le=38.0)
    geo_lng: Optional[float] = Field(default=None, ge=68.0, le=98.0)
    evidence_hash: Optional[str] = Field(default=None, max_length=128)

    @field_validator("physical_checklist")
    @classmethod
    def validate_checklist_size(cls, v: Dict[str, bool]) -> Dict[str, bool]:
        if len(v) > 15:
            raise ValueError("physical_checklist cannot contain more than 15 items")
        for k in v:
            if not k.strip() or len(k) > 64:
                raise ValueError("Invalid checklist key length")
        return v

    @model_validator(mode="after")
    def validate_geo_pair(self) -> "VerifierDecisionRequest":
        if (self.geo_lat is None) != (self.geo_lng is None):
            raise ValueError("Both geo_lat and geo_lng must be provided together")
        return self


class PassportRevokeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    reason: str = Field(min_length=8, max_length=300)


class PassportVerifyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    qr_token: Optional[str] = Field(default=None, max_length=256)
    passport_id: Optional[str] = Field(default=None, max_length=64)
    scanner_city: Optional[str] = Field(default=None, max_length=80)

    @field_validator("scanner_city")
    @classmethod
    def validate_scanner_city(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v == "":
            return None
        if not _SAFE_CITY_RE.match(v):
            raise ValueError("scanner_city contains invalid characters")
        return v

    @model_validator(mode="after")
    def require_token_or_id(self) -> "PassportVerifyRequest":
        if not self.qr_token and not self.passport_id:
            raise ValueError("Provide either qr_token or passport_id")
        return self


class ProvenanceStep(BaseModel):
    stage: str
    title: str
    timestamp: str
    location: str
    verified_badge: bool = True


class PassportVerifyResponse(BaseModel):
    authentic: bool
    verification_code: str
    trust_status: str
    passport_id: Optional[str] = None
    schema_version: Optional[str] = None
    key_id: Optional[str] = None
    payload_hash: Optional[str] = None
    district_id: Optional[str] = None
    craft_category: Optional[str] = None
    gi_tag_name: Optional[str] = None
    product_title_en: Optional[str] = None
    product_title_hi: Optional[str] = None
    artisan_display_name: Optional[str] = None
    batch_code: Optional[str] = None
    batch_quantity: Optional[int] = None
    issued_at: Optional[str] = None
    total_scans: int = 0
    anomaly_flag: bool = False
    anomaly_warning: Optional[str] = None
    provenance_timeline: List[ProvenanceStep] = Field(default_factory=list)