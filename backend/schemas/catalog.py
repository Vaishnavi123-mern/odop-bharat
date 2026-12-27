import ipaddress
import re
from typing import List, Literal, Optional
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator

_DISTRICT_ID_RE = re.compile(r"\A[A-Z]{2}-[A-Z0-9]{2,10}\Z")
_BATCH_CODE_RE = re.compile(r"\A[A-Za-z0-9_-]{3,40}\Z")
_HOSTNAME_RE = re.compile(r"\A[A-Za-z0-9.-]+\.[A-Za-z]{2,}\Z")


def _validate_https_urls(urls: List[str]) -> List[str]:
    """Strict SSRF-safe public HTTPS URL validator (blocks credentials, loopback, RFC1918, IPv6 local)."""
    cleaned: List[str] = []
    for raw in urls:
        u = raw.strip()
        if not u:
            continue
        if len(u) > 500 or any(ch in u for ch in (" ", "<", ">", '"', "'", "\\", "\n", "\r")):
            raise ValueError("Invalid characters or length in URL")

        parsed = urlparse(u)
        if parsed.scheme != "https" or not parsed.hostname:
            raise ValueError("Only valid public https:// URLs are allowed")
        if parsed.username is not None or parsed.password is not None:
            raise ValueError("Embedded credentials in URLs are not allowed")

        host = parsed.hostname.lower().rstrip(".")
        if host in ("localhost",) or host.endswith(".local") or host.endswith(".internal"):
            raise ValueError("Internal or local hostnames are not allowed")

        try:
            ip_obj = ipaddress.ip_address(host)
            if (
                ip_obj.is_private
                or ip_obj.is_loopback
                or ip_obj.is_link_local
                or ip_obj.is_multicast
                or ip_obj.is_reserved
                or ip_obj.is_unspecified
            ):
                raise ValueError("Private or loopback IP URLs are not allowed")
        except ValueError as exc:
            if "not allowed" in str(exc):
                raise
            if not _HOSTNAME_RE.match(host) or ".." in host:
                raise ValueError("URL must use a valid public domain name")

        cleaned.append(u)
    return cleaned


class ProductCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title_en: str = Field(min_length=3, max_length=140)
    title_hi: Optional[str] = Field(default=None, max_length=160)
    craft_category: str = Field(min_length=2, max_length=80)
    district_id: str = Field(min_length=4, max_length=14, examples=["UP-KNP", "UP-VNS"])
    gi_tag_name: Optional[str] = Field(default=None, max_length=120)
    description_en: str = Field(min_length=10, max_length=2000)
    description_hi: Optional[str] = Field(default=None, max_length=2000)
    materials: List[str] = Field(default_factory=list, max_length=15)
    unit_price_inr: float = Field(ge=1.0, le=10000000.0)
    min_order_qty: int = Field(default=1, ge=1, le=10000)
    image_urls: List[str] = Field(default_factory=list, max_length=6)

    @field_validator("district_id")
    @classmethod
    def validate_district_id(cls, v: str) -> str:
        clean = v.strip().upper()
        if not _DISTRICT_ID_RE.match(clean):
            raise ValueError("district_id must match format like UP-KNP or UP-VNS")
        return clean

    @field_validator("image_urls")
    @classmethod
    def validate_image_urls(cls, v: List[str]) -> List[str]:
        return _validate_https_urls(v)


class ProductPublic(BaseModel):
    product_id: str
    artisan_id: str
    artisan_name: str
    district_id: str
    title_en: str
    title_hi: Optional[str] = None
    craft_category: str
    gi_tag_name: Optional[str] = None
    description_en: str
    description_hi: Optional[str] = None
    materials: List[str] = Field(default_factory=list)
    unit_price_inr: float
    min_order_qty: int
    image_urls: List[str] = Field(default_factory=list)
    status: str
    created_at: str


class BatchCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    product_id: str = Field(min_length=6, max_length=64)
    batch_code: str = Field(min_length=3, max_length=40, examples=["KNP-LTH-2026-001"])
    quantity: int = Field(ge=1, le=100000)
    production_location: str = Field(min_length=2, max_length=120)
    raw_material_origin: str = Field(min_length=2, max_length=160)
    craft_technique: str = Field(min_length=2, max_length=160)
    evidence_urls: List[str] = Field(default_factory=list, max_length=6)

    @field_validator("batch_code")
    @classmethod
    def validate_batch_code(cls, v: str) -> str:
        clean = v.strip().upper()
        if not _BATCH_CODE_RE.match(clean):
            raise ValueError("batch_code may only contain A-Z, 0-9, _ and - (3-40 chars)")
        return clean

    @field_validator("evidence_urls")
    @classmethod
    def validate_evidence_urls(cls, v: List[str]) -> List[str]:
        return _validate_https_urls(v)


class BatchSubmitRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    submission_note: Optional[str] = Field(default=None, max_length=400)
    additional_evidence_urls: List[str] = Field(default_factory=list, max_length=6)

    @field_validator("additional_evidence_urls")
    @classmethod
    def validate_urls(cls, v: List[str]) -> List[str]:
        return _validate_https_urls(v)


class BatchPublic(BaseModel):
    batch_id: str
    product_id: str
    artisan_id: str
    district_id: str
    batch_code: str
    quantity: int
    production_location: str
    raw_material_origin: str
    craft_technique: str
    evidence_urls: List[str] = Field(default_factory=list)
    lifecycle_status: Literal[
        "draft",
        "submitted_for_verification",
        "verified",
        "rejected",
        "revoked",
    ]
    passport_id: Optional[str] = None
    created_at: str
    submitted_at: Optional[str] = None
    verified_at: Optional[str] = None