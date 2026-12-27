import hmac
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Path, Query, Request, status

from core.crypto_passport import hash_ip_privacy, parse_qr_token, verify_passport_signature
from core.security import check_rate_limit, get_client_ip
from db.mongo import get_db
from schemas.passport import PassportVerifyRequest, PassportVerifyResponse, ProvenanceStep

router = APIRouter(prefix="/api/passport", tags=["Public QR Passport"])

_VELOCITY_WINDOW_MINUTES = 10
_VELOCITY_THRESHOLD = 15
_GEO_WINDOW_MINUTES = 60
_GEO_CITY_THRESHOLD = 3
_SAFE_CITY_RE = re.compile(r"\A[A-Za-z0-9 .,'-]{1,80}\Z")


async def _run_passport_verification(
    request: Request,
    qr_token: Optional[str],
    passport_id: Optional[str],
    scanner_city: Optional[str],
) -> PassportVerifyResponse:
    client_ip = get_client_ip(request)
    check_rate_limit(f"passport_scan:{client_ip}", max_requests=60, window_seconds=60)

    parsed_token: Optional[Dict[str, str]] = None
    target_passport_id = (passport_id or "").strip()

    if qr_token and qr_token.strip():
        parsed_token = parse_qr_token(qr_token.strip())
        if parsed_token is None:
            return PassportVerifyResponse(
                authentic=False,
                verification_code="MALFORMED_QR_TOKEN",
                trust_status="invalid",
                anomaly_flag=True,
                anomaly_warning="QR token format is invalid or corrupted.",
            )
        if target_passport_id and target_passport_id != parsed_token["passport_id"]:
            return PassportVerifyResponse(
                authentic=False,
                verification_code="PASSPORT_ID_MISMATCH",
                trust_status="invalid",
                anomaly_flag=True,
                anomaly_warning="QR token does not match the requested passport ID.",
            )
        target_passport_id = parsed_token["passport_id"]

    if not target_passport_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide a valid qr_token or passport_id.",
        )

    db = get_db()
    passport = await db["passports"].find_one({"passport_id": target_passport_id})
    if passport is None:
        return PassportVerifyResponse(
            authentic=False,
            verification_code="PASSPORT_NOT_FOUND",
            trust_status="unknown",
            passport_id=target_passport_id,
            anomaly_flag=True,
            anomaly_warning="No verified ODOP Passport exists for this code. Beware of counterfeits.",
        )

    # If a QR token was scanned, verify its key_id and signature match the issued passport in constant time
    if parsed_token is not None:
        if parsed_token["key_id"] != passport["key_id"] or not hmac.compare_digest(
            parsed_token["signature"], passport["signature"]
        ):
            return PassportVerifyResponse(
                authentic=False,
                verification_code="QR_SIGNATURE_MISMATCH",
                trust_status="tampered",
                passport_id=target_passport_id,
                anomaly_flag=True,
                anomaly_warning="Cryptographic QR signature does not match the official ODOP registry.",
            )

    signed_payload: Dict[str, Any] = passport.get("signed_payload") or {}
    sig_ok, sig_code = verify_passport_signature(
        payload=signed_payload,
        key_id=str(passport["key_id"]),
        stored_payload_hash=str(passport["payload_hash"]),
        signature=str(passport["signature"]),
    )

    trust_status = str(passport.get("trust_status", "unknown"))
    is_authentic = sig_ok and trust_status == "active"
    verification_code = sig_code if not sig_ok else (
        "VERIFIED_AUTHENTIC" if trust_status == "active" else f"PASSPORT_{trust_status.upper()}"
    )

    # Record privacy-preserving scan telemetry (salted IP hash only — never raw IP)
    now = datetime.now(timezone.utc)
    raw_city = scanner_city.strip()[:80] if scanner_city and scanner_city.strip() else None
    clean_city = raw_city if (raw_city and _SAFE_CITY_RE.match(raw_city)) else None
    await db["scan_events"].insert_one(
        {
            "passport_id": target_passport_id,
            "ip_hash": hash_ip_privacy(client_ip),
            "scanner_city": clean_city,
            "verification_code": verification_code,
            "scanned_at": now,
        }
    )

    # Blue-Team Clone / Replay Anomaly Detection (anti-griefing: multi-city requires distinct ip_hash)
    total_scans = await db["scan_events"].count_documents({"passport_id": target_passport_id})
    recent_burst = await db["scan_events"].count_documents(
        {
            "passport_id": target_passport_id,
            "scanned_at": {"$gte": now - timedelta(minutes=_VELOCITY_WINDOW_MINUTES)},
        }
    )
    geo_docs = await db["scan_events"].find(
        {
            "passport_id": target_passport_id,
            "scanner_city": {"$ne": None},
            "scanned_at": {"$gte": now - timedelta(minutes=_GEO_WINDOW_MINUTES)},
        },
        {"scanner_city": 1, "ip_hash": 1},
    ).limit(200).to_list(length=200)

    distinct_cities = {str(d["scanner_city"]).lower() for d in geo_docs if d.get("scanner_city")}
    distinct_ips = {str(d["ip_hash"]) for d in geo_docs if d.get("ip_hash")}

    anomaly_flag = False
    anomaly_warning: Optional[str] = None
    if not is_authentic:
        anomaly_flag = True
        anomaly_warning = (
            "This passport has been revoked by the district verifier."
            if trust_status == "revoked"
            else f"Cryptographic integrity check failed ({verification_code})."
        )
    elif len(distinct_cities) >= _GEO_CITY_THRESHOLD and len(distinct_ips) >= _GEO_CITY_THRESHOLD:
        anomaly_flag = True
        anomaly_warning = (
            f"Clone alert: scanned from {len(distinct_cities)} distinct cities/devices within "
            f"{_GEO_WINDOW_MINUTES} minutes. Inspect physical craft carefully."
        )
    elif recent_burst >= _VELOCITY_THRESHOLD:
        anomaly_flag = True
        anomaly_warning = (
            f"High scan velocity ({recent_burst} scans in {_VELOCITY_WINDOW_MINUTES} min). "
            "Verify physical seal integrity."
        )

    # Build Zero-PII Provenance Timeline
    batch = await db["product_batches"].find_one(
        {"_id": passport["batch_id"]},
        {"created_at": 1, "submitted_at": 1, "verified_at": 1, "production_location": 1},
    )
    location = str(signed_payload.get("production_location") or passport["district_id"])
    timeline: List[ProvenanceStep] = []

    if batch and batch.get("created_at"):
        timeline.append(
            ProvenanceStep(
                stage="crafted",
                title=f"Craft Batch Registered ({signed_payload.get('batch_code', '')})",
                timestamp=batch["created_at"].isoformat(),
                location=location,
                verified_badge=True,
            )
        )
    if batch and batch.get("submitted_at"):
        timeline.append(
            ProvenanceStep(
                stage="submitted",
                title="Submitted for District ODOP Verification",
                timestamp=batch["submitted_at"].isoformat(),
                location=str(passport["district_id"]),
                verified_badge=True,
            )
        )
    issued_iso = (
        passport["issued_at"].isoformat()
        if isinstance(passport.get("issued_at"), datetime)
        else str(signed_payload.get("issued_at") or "")
    )
    timeline.append(
        ProvenanceStep(
            stage="verified_and_sealed",
            title="Physically Verified & Cryptographically Sealed (HMAC-SHA256 v1)",
            timestamp=issued_iso,
            location=str(passport["district_id"]),
            verified_badge=is_authentic,
        )
    )

    return PassportVerifyResponse(
        authentic=is_authentic,
        verification_code=verification_code,
        trust_status=trust_status,
        passport_id=target_passport_id,
        schema_version=str(passport.get("schema_version", "v1")),
        key_id=str(passport.get("key_id")),
        payload_hash=str(passport.get("payload_hash")),
        district_id=str(passport.get("district_id")),
        craft_category=signed_payload.get("craft_category"),
        gi_tag_name=signed_payload.get("gi_tag_name"),
        product_title_en=signed_payload.get("product_title_en"),
        product_title_hi=signed_payload.get("product_title_hi"),
        artisan_display_name=signed_payload.get("artisan_display_name"),
        batch_code=signed_payload.get("batch_code"),
        batch_quantity=signed_payload.get("quantity"),
        issued_at=issued_iso,
        total_scans=int(total_scans),
        anomaly_flag=anomaly_flag,
        anomaly_warning=anomaly_warning,
        provenance_timeline=timeline,
    )


@router.post("/verify", response_model=PassportVerifyResponse)
async def verify_passport_post(
    payload: PassportVerifyRequest,
    request: Request,
) -> PassportVerifyResponse:
    """Zero-login public endpoint to verify an ODOP QR token or Passport ID."""
    return await _run_passport_verification(
        request=request,
        qr_token=payload.qr_token,
        passport_id=payload.passport_id,
        scanner_city=payload.scanner_city,
    )


@router.get("/{passport_id}", response_model=PassportVerifyResponse)
async def verify_passport_get(
    request: Request,
    passport_id: str = Path(..., min_length=6, max_length=64, pattern=r"^[A-Za-z0-9_-]{6,64}$"),
    qr_token: Optional[str] = Query(default=None, max_length=256),
    scanner_city: Optional[str] = Query(default=None, max_length=80),
) -> PassportVerifyResponse:
    """Zero-login direct URL verification for phone camera QR scans."""
    return await _run_passport_verification(
        request=request,
        qr_token=qr_token,
        passport_id=passport_id,
        scanner_city=scanner_city,
    )