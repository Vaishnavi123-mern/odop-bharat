"""
MongoDB indexes for Phase 5 Officer AI Governance, Load Balancing & 24/7 Security Sentinel.
- Enforces 5-minute dedup uniqueness on security_incidents (Atlas M0 flood protection).
- Enforces 30-day TTL auto-cleanup on security_incidents.
- Optimizes district-scoped multi-officer round-robin workload & SLA queries.
"""

from pymongo import ASCENDING, DESCENDING


async def ensure_sentinel_indexes(db) -> None:
    # 1. security_incidents (5-min dedup + 30-day TTL Atlas M0 guard)
    await db["security_incidents"].create_index(
        [("dedup_key", ASCENDING)],
        unique=True,
        name="uniq_sentinel_dedup_key",
    )
    await db["security_incidents"].create_index(
        [("district_id", ASCENDING), ("status", ASCENDING), ("last_seen_at", DESCENDING)],
        name="idx_sentinel_district_status_seen",
    )
    await db["security_incidents"].create_index(
        [("expires_at", ASCENDING)],
        expireAfterSeconds=0,
        name="ttl_sentinel_incidents_30d",
    )

    # 2. support_tickets (multi-officer assignment + buyer/artisan unified lookup)
    await db["support_tickets"].create_index(
        [("district_id", ASCENDING), ("assigned_officer_id", ASCENDING), ("status", ASCENDING)],
        name="idx_tickets_district_officer_status",
    )
    await db["support_tickets"].create_index(
        [("requester_user_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_tickets_requester_created",
    )

    # 3. users (fast district verifier availability lookup for round-robin)
    await db["users"].create_index(
        [("role", ASCENDING), ("district_id", ASCENDING), ("availability_status", ASCENDING)],
        name="idx_users_role_district_avail",
    )
