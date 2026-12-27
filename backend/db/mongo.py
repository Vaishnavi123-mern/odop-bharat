import asyncio
from typing import Awaitable, Callable, Optional, TypeVar
from motor.motor_asyncio import (
    AsyncIOMotorClient,
    AsyncIOMotorClientSession,
    AsyncIOMotorDatabase,
)
from pymongo import ReturnDocument
from pymongo.errors import OperationFailure, PyMongoError
from config import get_settings

T = TypeVar("T")

_client: Optional[AsyncIOMotorClient] = None
_db: Optional[AsyncIOMotorDatabase] = None
_connect_lock = asyncio.Lock()


async def connect_db() -> AsyncIOMotorDatabase:
    global _client, _db
    async with _connect_lock:
        if _client is not None and _db is not None:
            return _db
        settings = get_settings()
        client = AsyncIOMotorClient(
            settings.MONGO_URI,
            serverSelectionTimeoutMS=5000,
            connectTimeoutMS=5000,
            socketTimeoutMS=10000,
            maxPoolSize=50,
            uuidRepresentation="standard",
        )
        try:
            await client.admin.command("ping")
        except Exception:
            client.close()
            raise
        _client = client
        _db = client[settings.MONGO_DB_NAME]
        return _db


async def close_db() -> None:
    global _client, _db
    async with _connect_lock:
        if _client is not None:
            _client.close()
            _client = None
            _db = None


def get_db() -> AsyncIOMotorDatabase:
    if _db is None:
        raise RuntimeError("Database is not initialized. Call connect_db() first.")
    return _db


def get_client() -> AsyncIOMotorClient:
    if _client is None:
        raise RuntimeError("Mongo client is not initialized.")
    return _client


async def check_db_ready() -> bool:
    try:
        if _client is None:
            return False
        await _client.admin.command("ping")
        return True
    except Exception:
        return False


async def get_next_sequence(
    counter_name: str,
    session: Optional[AsyncIOMotorClientSession] = None,
) -> int:
    """Atomic monotonically increasing sequence number for audit_events & passports."""
    db = get_db()
    doc = await db["counters"].find_one_and_update(
        {"_id": counter_name},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
        session=session,
    )
    return int(doc["seq"])


async def run_in_transaction(
    fn: Callable[[Optional[AsyncIOMotorClientSession]], Awaitable[T]],
    max_retries: int = 3,
) -> T:
    """
    Executes an async callback inside a MongoDB Atlas replica-set transaction
    with bounded retry on TransientTransactionError / UnknownTransactionCommitResult.
    Falls back to non-transactional execution ONLY on local standalone MongoDB in development.
    """
    client = get_client()
    settings = get_settings()
    attempts = max(1, min(max_retries, 5))

    for attempt in range(1, attempts + 1):
        async with await client.start_session() as session:
            try:
                async with session.start_transaction():
                    return await fn(session)
            except PyMongoError as exc:
                if (
                    isinstance(exc, OperationFailure)
                    and exc.code == 20
                    and settings.APP_ENV == "development"
                ):
                    return await fn(None)
                retryable = exc.has_error_label("TransientTransactionError") or exc.has_error_label(
                    "UnknownTransactionCommitResult"
                )
                if retryable and attempt < attempts:
                    await asyncio.sleep(0.05 * attempt)
                    continue
                raise

    raise RuntimeError("Transaction failed after maximum retry attempts")