"""HTTP routes: contatto privato da un avviso o da un evento del quartiere.
Chi ha perso (o trovato) qualcosa può scrivere a chi ha pubblicato l'avviso, senza scambiarsi numeri o email."""
import uuid
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from core import *  # noqa: F401,F403
import trust
from public_text import ensure_public_text_allowed
from routers import area_chat_routes as chat

api_router = APIRouter(prefix="/api")

MAX_MESSAGE_LENGTH = 500
MAX_MESSAGES_PER_MINUTE = 10
TITLE_LENGTH = 80
PREVIEW_LENGTH = 60
KEEP_AFTER_EXPIRY = timedelta(days=2)  # il contatto resta ancora un po' dopo la scadenza dell'avviso, poi si cancella da solo
MAX_THREADS_LISTED = 100


class OpenContactBody(BaseModel):
    kind: Literal["notice", "event"]
    ref_id: str


class ContactMessageBody(BaseModel):
    content: str


def _aware(moment: datetime) -> datetime:
    return moment if moment.tzinfo else moment.replace(tzinfo=timezone.utc)


def _shorten(text: str, limit: int) -> str:
    return text if len(text) <= limit else text[:limit].rstrip() + "…"


_indexes_ready = False


async def _ensure_indexes() -> None:
    """MongoDB cancella da solo contatti e messaggi scaduti (indice creato al primo contatto)."""
    global _indexes_ready
    if _indexes_ready:
        return
    try:
        await db.contact_threads.create_index("expires_at", expireAfterSeconds=0)
        await db.contact_messages.create_index("expires_at", expireAfterSeconds=0)
        await db.contact_messages.create_index("thread_id")
        _indexes_ready = True
    except Exception:  # non deve mai impedire di scrivere
        logger.exception("Indici dei contatti non creati")


async def _reference(kind: str, ref_id: str) -> dict:
    """L'avviso o l'evento da cui parte il contatto: deve esistere, essere visibile e non scaduto."""
    now = datetime.now(timezone.utc)
    if kind == "notice":
        doc = await db.neighborhood_notices.find_one({"notice_id": ref_id, "hidden": {"$ne": True}}, {"_id": 0})
        title = _shorten(doc["text"], TITLE_LENGTH) if doc else ""
    else:
        doc = await db.neighborhood_events.find_one({"event_id": ref_id, "hidden": {"$ne": True}}, {"_id": 0})
        title = doc["title"] if doc else ""
    if not doc or _aware(doc["expires_at"]) <= now:
        raise HTTPException(status_code=404, detail="Questo avviso non c'è più")
    return {"title": title, "author_id": doc["author_id"], "author_name": doc["author_name"], "expires_at": _aware(doc["expires_at"])}


def _other(thread: dict, user_id: str) -> tuple:
    return (thread["author_id"], thread["author_name"]) if thread["asker_id"] == user_id else (thread["asker_id"], thread["asker_name"])


async def _my_thread(thread_id: str, user_id: str) -> dict:
    thread = await db.contact_threads.find_one({"thread_id": thread_id}, {"_id": 0})
    if not thread:
        raise HTTPException(status_code=404, detail="Conversazione non trovata")
    if user_id not in (thread["author_id"], thread["asker_id"]):
        raise HTTPException(status_code=403, detail="Questa conversazione non è tua")
    return thread


def _public(thread: dict, user_id: str) -> dict:
    other_id, other_name = _other(thread, user_id)
    return {"thread_id": thread["thread_id"], "kind": thread["kind"], "ref_id": thread["ref_id"], "ref_title": thread["ref_title"],
            "other_id": other_id, "other_name": other_name}


@api_router.post("/contacts")
@limiter.limit("30/minute")
async def open_contact(request: Request, body: OpenContactBody, current_user: User = Depends(get_current_user)):
    """«Scrivi a…»: apre (o ritrova) la conversazione con chi ha pubblicato l'avviso o l'evento."""
    await chat._require_access(current_user.user_id)
    reference = await _reference(body.kind, body.ref_id)
    if reference["author_id"] == current_user.user_id:
        raise HTTPException(status_code=400, detail="È il tuo avviso")
    if reference["author_id"] in await get_blocked_user_ids(current_user.user_id):
        raise HTTPException(status_code=403, detail="Non puoi scrivere a questo utente")

    thread = await db.contact_threads.find_one({"kind": body.kind, "ref_id": body.ref_id, "asker_id": current_user.user_id}, {"_id": 0})
    if not thread:
        thread = {
            "thread_id": f"contact_{uuid.uuid4().hex[:12]}", "kind": body.kind, "ref_id": body.ref_id, "ref_title": reference["title"],
            "author_id": reference["author_id"], "author_name": reference["author_name"],
            "asker_id": current_user.user_id, "asker_name": current_user.name,
            "created_at": datetime.now(timezone.utc), "last_message_at": None, "last_message": None,
            "expires_at": reference["expires_at"] + KEEP_AFTER_EXPIRY,
        }
        await db.contact_threads.insert_one(thread)
        await _ensure_indexes()
    return _public(thread, current_user.user_id)


async def _notify_message(thread: dict, sender: "User", content: str, now: datetime) -> None:
    """Una sola notifica per conversazione: un nuovo messaggio aggiorna quella ancora da leggere."""
    recipient_id, _ = _other(thread, sender.user_id)
    text = f"{sender.name}: «{_shorten(content, PREVIEW_LENGTH)}»"
    title = f"Messaggio per «{_shorten(thread['ref_title'], 40)}»"
    existing = await db.notifications.update_one(
        {"user_id": recipient_id, "type": "contact_message", "related_id": thread["thread_id"], "read": False},
        {"$set": {"message": text, "title": title, "created_at": now}})
    if not existing.matched_count:
        await db.notifications.insert_one({
            "notification_id": f"notif_{uuid.uuid4().hex[:12]}", "user_id": recipient_id, "type": "contact_message",
            "title": title, "message": text, "related_id": thread["thread_id"], "read": False, "created_at": now})
    await send_push_notification(recipient_id, title, text, {"type": "contact_message", "thread_id": thread["thread_id"]})


@api_router.post("/contacts/{thread_id}/messages")
async def send_contact_message(thread_id: str, body: ContactMessageBody, current_user: User = Depends(get_current_user)):
    thread = await _my_thread(thread_id, current_user.user_id)
    other_id, _ = _other(thread, current_user.user_id)
    if other_id in await get_blocked_user_ids(current_user.user_id):
        raise HTTPException(status_code=403, detail="Non puoi scrivere a questo utente")
    await trust.ensure_not_on_hold(current_user.user_id)

    content = body.content.strip()
    ensure_public_text_allowed(content, MAX_MESSAGE_LENGTH)
    now = datetime.now(timezone.utc)
    recent = await db.contact_messages.count_documents({"sender_id": current_user.user_id, "created_at": {"$gt": now - timedelta(minutes=1)}})
    if recent >= MAX_MESSAGES_PER_MINUTE:
        raise HTTPException(status_code=429, detail="Stai scrivendo troppo in fretta: aspetta un minuto.")

    message = {
        "message_id": f"cm_{uuid.uuid4().hex[:12]}", "thread_id": thread_id, "sender_id": current_user.user_id,
        "sender_name": current_user.name, "content": content, "created_at": now, "read_by": [current_user.user_id],
        "expires_at": _aware(thread["expires_at"]),
    }
    await db.contact_messages.insert_one(message)
    await db.contact_threads.update_one({"thread_id": thread_id}, {"$set": {"last_message_at": now, "last_message": _shorten(content, PREVIEW_LENGTH)}})
    await _notify_message(thread, current_user, content, now)
    return {"message_id": message["message_id"], "created_at": now.isoformat()}


@api_router.get("/contacts/{thread_id}")
async def read_contact(thread_id: str, current_user: User = Depends(get_current_user)):
    """La conversazione: aprirla la segna come letta (anche la notifica)."""
    thread = await _my_thread(thread_id, current_user.user_id)
    rows = await db.contact_messages.find({"thread_id": thread_id}, {"_id": 0}).sort("created_at", 1).to_list(500)
    await db.contact_messages.update_many({"thread_id": thread_id, "read_by": {"$ne": current_user.user_id}}, {"$addToSet": {"read_by": current_user.user_id}})
    await db.notifications.update_many({"user_id": current_user.user_id, "type": "contact_message", "related_id": thread_id, "read": False}, {"$set": {"read": True}})
    return {
        "thread": _public(thread, current_user.user_id),
        "messages": [{"message_id": m["message_id"], "content": m["content"], "created_at": _aware(m["created_at"]).isoformat(),
                      "mine": m["sender_id"] == current_user.user_id, "sender_name": m["sender_name"]} for m in rows],
    }


@api_router.get("/contacts")
async def my_contacts(current_user: User = Depends(get_current_user)):
    """Le mie conversazioni (solo quelle con almeno un messaggio), le più recenti per prime."""
    mine = {"$or": [{"author_id": current_user.user_id}, {"asker_id": current_user.user_id}], "last_message_at": {"$ne": None}}
    threads = await db.contact_threads.find(mine, {"_id": 0}).sort("last_message_at", -1).to_list(MAX_THREADS_LISTED)
    result = []
    for thread in threads:
        unread = await db.contact_messages.count_documents(
            {"thread_id": thread["thread_id"], "sender_id": {"$ne": current_user.user_id}, "read_by": {"$ne": current_user.user_id}})
        result.append({**_public(thread, current_user.user_id), "last_message": thread["last_message"],
                       "last_message_at": _aware(thread["last_message_at"]).isoformat(), "unread": unread > 0})
    return {"threads": result}


async def delete_user_contacts(user_id: str) -> None:
    """Cancellando l'account spariscono le sue conversazioni, anche per l'altra persona."""
    ids = [t["thread_id"] for t in await db.contact_threads.find(
        {"$or": [{"author_id": user_id}, {"asker_id": user_id}]}, {"_id": 0, "thread_id": 1}).to_list(10000)]
    if ids:
        await db.contact_messages.delete_many({"thread_id": {"$in": ids}})
        await db.contact_threads.delete_many({"thread_id": {"$in": ids}})
