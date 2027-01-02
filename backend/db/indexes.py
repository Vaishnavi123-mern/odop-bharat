from typing import Dict
from pymongo import ASCENDING, DESCENDING
from motor.motor_asyncio import AsyncIOMotorDatabase
from db.customer_indexes import ensure_customer_indexes
from db.payment_indexes import ensure_payment_indexes
from db.escrow_indexes import ensure_escrow_indexes
from db.sentinel_indexes import ensure_sentinel_indexes


async def ensure_indexes(db: AsyncIOMotorDatabase) -> Dict[str, object]:
    """Idempotently creates all unique, compound, partial, and TTL indexes across all 19 collections."""

    # 1. users
    await db["users"].create_index([("email_normalized", ASCENDING)], unique=True, name="uniq_email_norm")
    await db["users"].create_index(
        [("phone", ASCENDING)],
        unique=True,
        partialFilterExpression={"phone": {"$type": "string", "$gt": ""}},
        name="uniq_nonempty_phone",
    )
    await db["users"].create_index([("role", ASCENDING), ("district_id", ASCENDING)], name="idx_role_district")

    # 2. revoked_tokens (TTL is cleanup only; middleware explicitly checks exp + revoked_tokens)
    await db["revoked_tokens"].create_index([("jti", ASCENDING)], unique=True, name="uniq_revoked_jti")
    await db["revoked_tokens"].create_index(
        [("expires_at", ASCENDING)], expireAfterSeconds=0, name="ttl_revoked_tokens_exp"
    )

    # 3. artisans
    await db["artisans"].create_index([("user_id", ASCENDING)], unique=True, name="uniq_artisan_user")
    await db["artisans"].create_index([("district_id", ASCENDING)], name="idx_artisan_district")

    # 4. products
    await db["products"].create_index([("artisan_id", ASCENDING)], name="idx_product_artisan")
    await db["products"].create_index(
        [("district_id", ASCENDING), ("status", ASCENDING)], name="idx_product_dist_status"
    )
    await db["products"].create_index(
        [("status", ASCENDING), ("created_at", DESCENDING)], name="idx_product_status_recent"
    )

    # 5. product_batches
    await db["product_batches"].create_index(
        [("artisan_id", ASCENDING), ("batch_code", ASCENDING)], unique=True, name="uniq_artisan_batch_code"
    )
    await db["product_batches"].create_index(
        [("district_id", ASCENDING), ("lifecycle_status", ASCENDING), ("created_at", DESCENDING)],
        name="idx_verifier_queue",
    )
    await db["product_batches"].create_index(
        [("artisan_id", ASCENDING), ("created_at", DESCENDING)], name="idx_artisan_batches_recent"
    )

    # 6. verification_records
    await db["verification_records"].create_index(
        [("batch_id", ASCENDING), ("created_at", DESCENDING)], name="idx_verif_batch_recent"
    )

    # 7. passports
    await db["passports"].create_index([("passport_id", ASCENDING)], unique=True, name="uniq_passport_id")
    await db["passports"].create_index([("batch_id", ASCENDING)], unique=True, name="uniq_passport_batch")
    await db["passports"].create_index([("artisan_id", ASCENDING)], name="idx_passport_artisan")
    await db["passports"].create_index(
        [("trust_status", ASCENDING), ("issued_at", DESCENDING)], name="idx_passport_trust_recent"
    )

    # 8. scan_events (90-day privacy-preserving retention)
    await db["scan_events"].create_index(
        [("passport_id", ASCENDING), ("scanned_at", DESCENDING)], name="idx_scan_passport_recent"
    )
    await db["scan_events"].create_index(
        [("scanned_at", ASCENDING)], expireAfterSeconds=90 * 24 * 3600, name="ttl_scan_events_90d"
    )

    # 9. audit_events
    await db["audit_events"].create_index([("seq_no", ASCENDING)], unique=True, name="uniq_audit_seq")
    await db["audit_events"].create_index(
        [("entity_type", ASCENDING), ("entity_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_audit_entity_recent",
    )

    # 10. audit_checkpoints
    await db["audit_checkpoints"].create_index(
        [("up_to_seq_no", ASCENDING)], unique=True, name="uniq_checkpoint_seq"
    )

    # 11. inquiries
    await db["inquiries"].create_index(
        [("buyer_user_id", ASCENDING), ("status", ASCENDING)], name="idx_inq_buyer_status"
    )
    await db["inquiries"].create_index(
        [("artisan_user_id", ASCENDING), ("status", ASCENDING)], name="idx_inq_artisan_user_status"
    )
    await db["inquiries"].create_index(
        [("artisan_id", ASCENDING), ("status", ASCENDING)], name="idx_inq_artisan_status"
    )

    # 12. orders
    await db["orders"].create_index(
        [("buyer_user_id", ASCENDING), ("status", ASCENDING)], name="idx_ord_buyer_status"
    )
    await db["orders"].create_index(
        [("artisan_id", ASCENDING), ("status", ASCENDING)], name="idx_ord_artisan_status"
    )

    # 13. bulk_orders
    await db["bulk_orders"].create_index(
        [("buyer_user_id", ASCENDING), ("status", ASCENDING)], name="idx_bulk_buyer_status"
    )
    await db["bulk_orders"].create_index(
        [("district_id", ASCENDING), ("status", ASCENDING)], name="idx_bulk_dist_status"
    )

    # 14. order_allocations
    await db["order_allocations"].create_index(
        [("bulk_order_id", ASCENDING), ("artisan_id", ASCENDING)], unique=True, name="uniq_bulk_artisan_alloc"
    )
    await db["order_allocations"].create_index(
        [("artisan_user_id", ASCENDING), ("consent_status", ASCENDING)], name="idx_alloc_artisan_user_consent"
    )
    await db["order_allocations"].create_index(
        [("reservation_expires_at", ASCENDING)], name="idx_alloc_res_expiry"
    )

    # 15. idempotency_keys
    await db["idempotency_keys"].create_index(
        [("key", ASCENDING), ("actor_user_id", ASCENDING)], unique=True, name="uniq_idempotency_actor"
    )
    await db["idempotency_keys"].create_index(
        [("expires_at", ASCENDING)], expireAfterSeconds=0, name="ttl_idempotency_exp"
    )

    # 16. kyc_vault (Race-proof unique constraints for UIDAI-style Aadhaar ADV Vault)
    await db["kyc_vault"].create_index([("user_id", ASCENDING)], unique=True, name="uniq_kyc_user")
    await db["kyc_vault"].create_index([("blind_index", ASCENDING)], unique=True, name="uniq_kyc_blind_index")
    await db["kyc_vault"].create_index([("vault_ref_id", ASCENDING)], unique=True, name="uniq_kyc_vault_ref")

    # 17. otp_challenges (Mandatory Email OTP MFA for Register & Login; auto-expired via TTL)
    await db["otp_challenges"].create_index([("challenge_id", ASCENDING)], unique=True, name="uniq_otp_challenge_id")
    await db["otp_challenges"].create_index(
        [("expires_at", ASCENDING)], expireAfterSeconds=0, name="ttl_otp_challenges_exp"
    )

    # 18. device_registry (Cursor-style anti-abuse device lockout tracking)
    await db["device_registry"].create_index([("device_hash", ASCENDING)], unique=True, name="uniq_device_hash")
    await db["device_registry"].create_index([("status", ASCENDING)], name="idx_device_status")

    # 19. device_appeals (Help Center unblock appeals reviewed by District Officers)
    await db["device_appeals"].create_index([("appeal_id", ASCENDING)], unique=True, name="uniq_appeal_id")
    await db["device_appeals"].create_index(
        [("status", ASCENDING), ("created_at", DESCENDING)], name="idx_appeal_status_recent"
    )

    # 20-23. Customer extensions (user_addresses, user_carts, user_wishlists, product_reviews)
    await ensure_customer_indexes(db)
    await ensure_payment_indexes(db)
    await ensure_escrow_indexes(db)
    await ensure_sentinel_indexes(db)

    return {"collections_indexed": 27, "status": "ok"}
