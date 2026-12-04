"""HTTP routes: «Il favore è ancora disponibile?». Prima di accettare si chiede a chi l'ha pubblicato: si accetta dopo il suo «sì»."""
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Request
from pydantic import BaseModel

from core import *  # noqa: F401,F403

api_router = APIRouter(prefix="/api")

# Intestazione che le app nuove mandano per dire «so chiedere la disponibilità»: le app vecchie non la mandano e accettano come prima.
CLIENT_HEADER = "X-Availability-Check"
YES_VALID_FOR = timedelta(hours=24)
# La conferma serve solo per i favori pubblicati da più di 3 ore: quelli freschi si accettano subito
CONFIRM_AFTER = timedelta(hours=3)
MAX_PENDING_LIST = 50


class AnswerBody(BaseModel):
    available: bool


def _aware(moment: datetime) -> datetime:
    return moment if moment.tzinfo else moment.replace(tzinfo=timezone.utc)


def _public(check: dict) -> dict:
    return {"check_id": check["check_id"], "status": check["status"], "created_at": _aware(check["created_at"]).isoformat()}


async def _notify(user_id: str, kind: str, title: str, message: str, related_id: str, now: datetime) -> None:
    await db.notifications.insert_one({
        "notification_id": f"notif_{uuid.uuid4().hex[:12]}", "user_id": user_id, "type": kind,
        "title": title, "message": message, "related_id": related_id, "read": False, "created_at": now,
    })
    await send_push_notification(user_id, title, message, {"type": kind, "related_id": related_id})


def needs_confirmation(favor: "Favor") -> bool:
    """Un favore pubblicato da più di 3 ore potrebbe non servire più: prima di accettarlo si chiede a chi l'ha pubblicato."""
    return datetime.now(timezone.utc) - _aware(favor.created_at) > CONFIRM_AFTER


async def ensure_confirmed(asker_id: str, favor: "Favor") -> None:
    """Per i favori vecchi di più di 3 ore si accetta solo dopo un «sì» recente di chi li ha pubblicati."""
    if not needs_confirmation(favor):
        return
    since = datetime.now(timezone.utc) - YES_VALID_FOR
    confirmed = await db.availability_checks.find_one(
        {"favor_id": favor.favor_id, "asker_id": asker_id, "status": "yes", "answered_at": {"$gte": since}}, {"_id": 0, "check_id": 1})
    if not confirmed:
        raise HTTPException(status_code=409, detail=f"Prima chiedi a {favor.creator_name} se il favore è ancora disponibile.")


@api_router.post("/favors/{favor_id}/availability")
@limiter.limit("20/minute")
async def ask_if_available(request: Request, favor_id: str, current_user: User = Depends(get_current_user)):
    """«Il favore è ancora disponibile?»: la domanda arriva a chi l'ha pubblicato. Una sola domanda in attesa per persona."""
    favor = await db.favors.find_one({"favor_id": favor_id}, {"_id": 0})
    if not favor:
        raise HTTPException(status_code=404, detail="Favore non trovato")
    if favor["creator_id"] == current_user.user_id:
        raise HTTPException(status_code=400, detail="È il tuo favore")
    if favor["status"] != "active":
        raise HTTPException(status_code=400, detail="Il favore non è più disponibile")
    if favor["creator_id"] in await get_blocked_user_ids(current_user.user_id):
        raise HTTPException(status_code=403, detail="Non puoi scrivere a questo utente")

    pending = await db.availability_checks.find_one(
        {"favor_id": favor_id, "asker_id": current_user.user_id, "status": "pending"}, {"_id": 0})
    if pending:
        return _public(pending)

    now = datetime.now(timezone.utc)
    check = {
        "check_id": f"avail_{uuid.uuid4().hex[:12]}", "favor_id": favor_id, "favor_title": favor["title"],
        "creator_id": favor["creator_id"], "asker_id": current_user.user_id, "asker_name": current_user.name,
        "status": "pending", "created_at": now, "answered_at": None,
    }
    await db.availability_checks.insert_one(check)
    await _notify(favor["creator_id"], "availability_check", "Il favore è ancora disponibile?",
                  f"{current_user.name} vuole accettare «{favor['title']}»: è ancora disponibile?", check["check_id"], now)
    return _public(check)


@api_router.get("/favors/{favor_id}/availability")
async def my_availability_answer(favor_id: str, current_user: User = Depends(get_current_user)):
    """Come sta andando la mia domanda su questo favore: nessuna, in attesa, sì o no."""
    check = await db.availability_checks.find_one(
        {"favor_id": favor_id, "asker_id": current_user.user_id}, {"_id": 0}, sort=[("created_at", -1)])
    if not check:
        return {"status": "none"}
    if check["status"] == "yes" and _aware(check["answered_at"]) < datetime.now(timezone.utc) - YES_VALID_FOR:
        return {"status": "none"}  # un «sì» vecchio non vale più: va richiesto
    return _public(check)


@api_router.get("/availability/pending")
async def questions_waiting_for_me(current_user: User = Depends(get_current_user)):
    """Le domande «è ancora disponibile?» che aspettano la mia risposta."""
    rows = await db.availability_checks.find(
        {"creator_id": current_user.user_id, "status": "pending"}, {"_id": 0}).sort("created_at", -1).to_list(MAX_PENDING_LIST)
    return {"checks": [{**_public(row), "favor_id": row["favor_id"], "favor_title": row["favor_title"], "asker_name": row["asker_name"]} for row in rows]}


@api_router.post("/availability/{check_id}/answer")
async def answer_availability(check_id: str, body: AnswerBody, current_user: User = Depends(get_current_user)):
    """Chi ha pubblicato risponde sì (si può accettare) o no (il favore si chiude, non serve più)."""
    check = await db.availability_checks.find_one({"check_id": check_id}, {"_id": 0})
    if not check:
        raise HTTPException(status_code=404, detail="Domanda non trovata")
    if check["creator_id"] != current_user.user_id:
        raise HTTPException(status_code=403, detail="Solo chi ha pubblicato il favore può rispondere")
    if check["status"] != "pending":
        raise HTTPException(status_code=400, detail="Hai già risposto")

    now = datetime.now(timezone.utc)
    status = "yes" if body.available else "no"
    await db.availability_checks.update_one({"check_id": check_id}, {"$set": {"status": status, "answered_at": now}})
    if body.available:
        await _notify(check["asker_id"], "availability_answer", "Sì, è ancora disponibile",
                      f"«{check['favor_title']}» è ancora disponibile: puoi accettarlo ora.", check["favor_id"], now)
    else:
        # «Non serve più»: il favore si chiude e nessun altro può accettarlo per sbaglio
        await db.favors.update_one(
            {"favor_id": check["favor_id"], "status": "active"},
            {"$set": {"status": "cancelled", "cancelled_by": current_user.user_id, "cancelled_at": now, "cancelled_after_accept": False}})
        await db.availability_checks.update_many(
            {"favor_id": check["favor_id"], "status": "pending"}, {"$set": {"status": "no", "answered_at": now}})
        await _notify(check["asker_id"], "availability_answer", "Il favore non è più disponibile",
                      f"«{check['favor_title']}» non è più disponibile.", check["favor_id"], now)
    return {"status": status}
