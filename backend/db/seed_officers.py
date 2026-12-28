"""Idempotent CLI script to seed pre-provisioned UP District Officer (Verifier) login-only accounts.

Usage (from backend/ folder with .venv active):
    python -m db.seed_officers

Security Design:
- District Officers DO NOT self-register publicly; they are pre-provisioned with official district badges.
- Uses Argon2id password hashing via `core.security.hash_password`.
- In production (`APP_ENV=production`), explicitly requires `OFFICER_SEED_PASSWORD` env var (>= 14 chars)
  and refuses any hardcoded fallback password.
"""

import asyncio
import os
from datetime import datetime, timezone
from uuid import uuid4

from config import get_settings
from core.security import hash_password, normalize_email
from db.indexes import ensure_indexes
from db.mongo import close_db, connect_db


PREPROVISIONED_OFFICERS = [
    {
        "badge_id": "UP-ODOP-KNP-001",
        "full_name": "Kanpur District ODOP Officer",
        "email": "officer.kanpur@odopbharat.gov.in",
        "district_id": "UP-KNP",
    },
    {
        "badge_id": "UP-ODOP-MBD-002",
        "full_name": "Moradabad District ODOP Officer",
        "email": "officer.moradabad@odopbharat.gov.in",
        "district_id": "UP-MBD",
    },
    {
        "badge_id": "UP-ODOP-VNS-003",
        "full_name": "Varanasi District ODOP Officer",
        "email": "officer.varanasi@odopbharat.gov.in",
        "district_id": "UP-VNS",
    },
    {
        "badge_id": "UP-ODOP-LKO-004",
        "full_name": "Lucknow District ODOP Officer",
        "email": "officer.lucknow@odopbharat.gov.in",
        "district_id": "UP-LKO",
    },
]


async def seed_officers() -> None:
    settings = get_settings()
    env_pw = os.getenv("OFFICER_SEED_PASSWORD", "").strip()
    if settings.APP_ENV == "production":
        if len(env_pw) < 14:
            raise RuntimeError(
                "In production, OFFICER_SEED_PASSWORD env var (>= 14 chars) is mandatory; fallback passwords are disabled."
            )
        seed_password = env_pw
    else:
        seed_password = env_pw or "OdopOfficer#2026!"
        if len(seed_password) < 10:
            raise ValueError("OFFICER_SEED_PASSWORD must be at least 10 characters long.")

    db = await connect_db()
    await ensure_indexes(db)

    now = datetime.now(timezone.utc)
    created = 0
    skipped = 0

    for officer in PREPROVISIONED_OFFICERS:
        email_norm = normalize_email(officer["email"])
        existing = await db["users"].find_one({"email_normalized": email_norm}, {"_id": 1})
        if existing is not None:
            skipped += 1
            print(f"[SKIP] Officer already exists: {officer['email']} ({officer['district_id']})")
            continue

        pw_hash = await hash_password(seed_password)
        doc = {
            "_id": f"usr_off_{uuid4().hex[:12]}",
            "badge_id": officer["badge_id"],
            "full_name": officer["full_name"],
            "email": officer["email"],
            "email_normalized": email_norm,
            "password_hash": pw_hash,
            "role": "verifier",
            "district_id": officer["district_id"],
            "kyc_verified": True,
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
        await db["users"].insert_one(doc)
        created += 1
        print(f"[CREATED] {officer['badge_id']} | {officer['email']} | district={officer['district_id']}")

    print(f"\nOfficer seeding complete: created={created}, skipped={skipped}")
    await close_db()


if __name__ == "__main__":
    asyncio.run(seed_officers())
