"""MongoDB indexes for Payment Intents (Atlas M0 DoS, TTL auto-cleanup & Anti-Replay)."""

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ASCENDING


async def ensure_payment_indexes(db: AsyncIOMotorDatabase) -> None:
    """Creates TTL auto-delete (24h), active-intent lookup, and anti-replay unique indexes."""
    await db["payment_intents"].create_index(
        [("ttl_delete_at", ASCENDING)],
        expireAfterSeconds=0,
        name="ttl_payment_intents_24h",
    )
    await db["payment_intents"].create_index(
        [
            ("order_id", ASCENDING),
            ("buyer_user_id", ASCENDING),
            ("used", ASCENDING),
            ("expires_at", ASCENDING),
        ],
        name="idx_payment_intents_active_lookup",
    )
    # Prevents replaying the same payment_ref / Razorpay payment_id across multiple orders
    await db["payment_intents"].create_index(
        [("payment_ref", ASCENDING)],
        unique=True,
        partialFilterExpression={"payment_ref": {"$type": "string"}},
        name="uniq_payment_intents_payment_ref",
    )
