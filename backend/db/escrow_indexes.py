"""MongoDB Indexes for Phase 4 Government Escrow, DBT Payouts, Support Tickets & District Notices."""

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ASCENDING, DESCENDING


async def ensure_escrow_indexes(db: AsyncIOMotorDatabase) -> None:
    """Idempotently creates indexes for Phase 4 governance & seller payout collections."""
    await db["seller_payout_profiles"].create_index(
        [("artisan_id", ASCENDING)],
        unique=True,
        name="uniq_seller_payout_artisan",
    )
    await db["seller_payout_profiles"].create_index(
        [("user_id", ASCENDING)],
        unique=True,
        name="uniq_seller_payout_user",
    )
    await db["support_tickets"].create_index(
        [("district_id", ASCENDING), ("status", ASCENDING), ("created_at", DESCENDING)],
        name="idx_support_tickets_district",
    )
    await db["support_tickets"].create_index(
        [("artisan_user_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_support_tickets_artisan",
    )
    await db["district_notices"].create_index(
        [("district_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_district_notices_recent",
    )
    await db["orders"].create_index(
        [("district_id", ASCENDING), ("status", ASCENDING), ("settlement_status", ASCENDING)],
        name="idx_orders_district_settlement",
    )
