"""Errori dell'app inviati dai telefoni: si puliscono dai dati personali e si raggruppano per tipo."""
import hashlib
import re
from datetime import datetime, timezone
from typing import Any

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
JWT = re.compile(r"eyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]{5,}")
LONG_TOKEN = re.compile(r"\b[A-Za-z0-9_\-]{32,}\b")
NUMBERS = re.compile(r"\d+")
FIRST_STACK_LINES = 2
TTL_DAYS = 90
SECONDS_PER_DAY = 86400
REDACTED = "[rimosso]"


def scrub(text: str) -> str:
    """Toglie email, token di accesso e chiavi lunghe: un errore non deve mai portare dati di una persona."""
    return LONG_TOKEN.sub(REDACTED, JWT.sub(REDACTED, EMAIL.sub(REDACTED, text)))


def fingerprint(message: str, stack: str) -> str:
    """Stesso errore = stessa impronta, anche se cambiano i numeri (id, posizioni, righe)."""
    lines = [line.strip() for line in stack.splitlines() if line.strip()][:FIRST_STACK_LINES]
    key = NUMBERS.sub("#", message) + "|" + "|".join(NUMBERS.sub("#", line) for line in lines)
    return hashlib.sha1(key.encode("utf-8")).hexdigest()[:16]


_indexes_ready = False


async def ensure_indexes(db: Any) -> None:
    """Gli errori vecchi si cancellano da soli dopo 90 giorni (indice creato al primo errore)."""
    global _indexes_ready
    if _indexes_ready:
        return
    try:
        await db.client_errors.create_index("last_seen", expireAfterSeconds=TTL_DAYS * SECONDS_PER_DAY)
        await db.client_errors.create_index("fingerprint", unique=True)
        _indexes_ready = True
    except Exception:  # non deve mai impedire di registrare un errore
        pass


async def record(db: Any, *, message: str, stack: str, app_version: str, platform: str, route: str, fatal: bool) -> str:
    """Registra l'errore, o aumenta il contatore se è già noto. Ritorna l'impronta."""
    message, stack = scrub(message.strip()), scrub(stack.strip())
    key = fingerprint(message, stack)
    now = datetime.now(timezone.utc)
    await ensure_indexes(db)
    await db.client_errors.update_one(
        {"fingerprint": key},
        {
            "$inc": {"count": 1},
            "$set": {"last_seen": now, "app_version": app_version, "fatal": fatal},
            "$setOnInsert": {"message": message, "stack": stack, "platform": platform, "route": route, "first_seen": now},
        },
        upsert=True,
    )
    return key
