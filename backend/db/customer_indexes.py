"""MongoDB Indexes for Customer Extension Collections."""

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ASCENDING, DESCENDING


async def ensure_customer_indexes(db: AsyncIOMotorDatabase) -> None:
    """Call this inside db/indexes.py -> ensure_indexes(db)."""
    await db["user_addresses"].create_index([("user_id", ASCENDING)], name="idx_user_addresses_uid")
    await db["user_carts"].create_index([("user_id", ASCENDING)], unique=True, name="uniq_user_cart_uid")
    await db["user_wishlists"].create_index([("user_id", ASCENDING)], unique=True, name="uniq_user_wishlist_uid")
    await db["product_reviews"].create_index(
        [("product_id", ASCENDING), ("buyer_user_id", ASCENDING)],
        unique=True,
        name="uniq_product_buyer_review",
    )
    await db["product_reviews"].create_index(
        [("product_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_product_reviews_recent",
    )
