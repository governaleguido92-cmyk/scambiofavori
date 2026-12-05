"""HTTP routes: notifications."""
from fastapi import APIRouter
from core import *  # noqa: F401,F403
import trust

api_router = APIRouter(prefix="/api")

EXPIRY_REMINDER_WINDOW = timedelta(hours=24)
# Gli annunci brevi (da 1 ora) si ricordano nell'ultimo quarto della loro vita, non appena pubblicati
EXPIRY_REMINDER_SHARE = 4


def expiry_reminder_window(favor: dict) -> timedelta:
    """Quanto prima della scadenza avvisare: 24 ore, o meno per un annuncio che dura poco."""
    hours = favor.get("validity_hours") or (favor.get("validity_days") or 0) * HOURS_PER_DAY
    if not hours:
        return EXPIRY_REMINDER_WINDOW
    return min(EXPIRY_REMINDER_WINDOW, timedelta(hours=hours) / EXPIRY_REMINDER_SHARE)
STALLED_AFTER = timedelta(hours=24)


BLOCKING_REQUEST_AFTER = timedelta(hours=24)


async def remind_blocking_requests(user_id: str) -> None:
    """Una sola notifica (per gruppo di favori) a chi ha richieste senza risposta da più di 24 ore."""
    now = datetime.now(timezone.utc)
    waiting = await db.favors.find({
        "type": "request", "status": "active", "creator_id": user_id, "waiting_reminded": {"$ne": True},
        "created_at": {"$lte": now - BLOCKING_REQUEST_AFTER}, "expires_at": {"$gt": now},
    }, {"_id": 0, "favor_id": 1, "granelli_cost": 1}).to_list(50)
    claimed = []
    for favor in waiting:
        done = await db.favors.update_one({"favor_id": favor["favor_id"], "waiting_reminded": {"$ne": True}},
                                          {"$set": {"waiting_reminded": True}})
        if done.modified_count:
            claimed.append(favor)
    if not claimed:
        return
    held = sum(int(favor.get("granelli_cost") or 1) for favor in claimed)
    many = len(claimed) > 1
    await db.notifications.insert_one({
        "notification_id": f"notif_{uuid.uuid4().hex[:12]}", "user_id": user_id, "type": "favor_waiting",
        "title": "Richieste ancora senza risposta ⏳",
        "message": (f"{len(claimed)} tue richieste sono senza risposta da più di un giorno."
                    if many else "Una tua richiesta è senza risposta da più di un giorno.")
                   + " Vuoi modificarla o annullarla da «I Miei»?",
        "related_id": claimed[0]["favor_id"], "count": len(claimed), "read": False, "created_at": now,
    })


async def remind_stalled_favors(user_id: str) -> None:
    """Avvisa (una sola volta a testa) chi ha un favore accettato da più di 24 ore e non ancora concluso."""
    now = datetime.now(timezone.utc)
    stalled = await db.favors.find({
        "status": "accepted", "accepted_at": {"$lte": now - STALLED_AFTER},
        "$or": [{"creator_id": user_id}, {"accepted_by": user_id}], "stalled_reminded": {"$ne": user_id},
    }, {"_id": 0, "favor_id": 1, "title": 1, "accepted_at": 1}).to_list(20)
    for favor in stalled:
        claimed = await db.favors.update_one(
            {"favor_id": favor["favor_id"], "stalled_reminded": {"$ne": user_id}}, {"$addToSet": {"stalled_reminded": user_id}})
        if not claimed.modified_count:
            continue
        accepted_at = favor["accepted_at"] if favor["accepted_at"].tzinfo else favor["accepted_at"].replace(tzinfo=timezone.utc)
        days = max(1, (now - accepted_at).days)
        since = "1 giorno" if days == 1 else f"{days} giorni"
        await db.notifications.insert_one({
            "notification_id": f"notif_{uuid.uuid4().hex[:12]}", "user_id": user_id, "type": "favor_stalled",
            "title": "Il favore è ancora in corso ⏳",
            "message": f"\"{favor['title']}\" è in corso da {since}: l'avete concluso? Se sì, mostrate e scansionate il QR; altrimenti scrivetevi in chat.",
            "related_id": favor["favor_id"], "read": False, "created_at": now,
        })


async def remind_expiring_favors(user_id: str) -> None:
    """Avvisa (una sola volta) chi ha un favore ancora senza risposta che scade entro 24 ore."""
    await trust.release_stalled_favors(user_id)
    await remind_stalled_favors(user_id)
    await remind_blocking_requests(user_id)
    now = datetime.now(timezone.utc)
    expiring = await db.favors.find({
        "creator_id": user_id, "status": "active", "expiry_reminded": {"$ne": True},
        "expires_at": {"$gt": now, "$lte": now + EXPIRY_REMINDER_WINDOW},
    }, {"_id": 0, "favor_id": 1, "title": 1, "expires_at": 1, "validity_hours": 1, "validity_days": 1}).to_list(20)
    for favor in expiring:
        window = expiry_reminder_window(favor)
        expires_at = favor["expires_at"] if favor["expires_at"].tzinfo else favor["expires_at"].replace(tzinfo=timezone.utc)
        if expires_at > now + window:
            continue
        # Il segno sul favore va messo per primo: due richieste insieme non devono duplicare l'avviso
        claimed = await db.favors.update_one(
            {"favor_id": favor["favor_id"], "expiry_reminded": {"$ne": True}}, {"$set": {"expiry_reminded": True}})
        if not claimed.modified_count:
            continue
        await db.notifications.insert_one({
            "notification_id": f"notif_{uuid.uuid4().hex[:12]}", "user_id": user_id, "type": "favor_expiring",
            "title": "Il tuo favore sta per scadere ⏳",
            "message": f"\"{favor['title']}\" {'scade entro 24 ore' if window == EXPIRY_REMINDER_WINDOW else 'scade tra poco'} e nessuno l'ha ancora accettato. Puoi modificarlo o pubblicarlo di nuovo.",
            "related_id": favor["favor_id"], "read": False, "created_at": now,
        })

@api_router.get("/notifications")
async def get_notifications(current_user: User = Depends(get_current_user)):
    """Get user's notifications"""
    await remind_expiring_favors(current_user.user_id)
    notifications = await db.notifications.find(
        {"user_id": current_user.user_id},
        {"_id": 0}
    ).sort("created_at", -1).limit(50).to_list(50)
    return notifications

@api_router.post("/notifications/read/{notification_id}")
async def mark_notification_read(notification_id: str, current_user: User = Depends(get_current_user)):
    """Mark notification as read"""
    await db.notifications.update_one(
        {"notification_id": notification_id, "user_id": current_user.user_id},
        {"$set": {"read": True}}
    )
    return {"message": "Notifica segnata come letta"}

@api_router.post("/notifications/read-all")
async def mark_all_notifications_read(current_user: User = Depends(get_current_user)):
    """Segna come lette tutte le notifiche dell'utente (si chiama quando apre l'elenco)."""
    result = await db.notifications.update_many(
        {"user_id": current_user.user_id, "read": False},
        {"$set": {"read": True}}
    )
    return {"message": "Notifiche segnate come lette", "marked": result.modified_count}

@api_router.get("/notifications/unread-count")
async def get_unread_count(current_user: User = Depends(get_current_user)):
    """Get count of unread notifications"""
    await remind_expiring_favors(current_user.user_id)
    count = await db.notifications.count_documents({
        "user_id": current_user.user_id,
        "read": False
    })
    return {"unread_count": count}

@api_router.post("/push-token")
async def register_push_token(data: PushTokenRequest, current_user: User = Depends(get_current_user)):
    """Register or update user's Expo push token"""
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$set": {"push_token": data.push_token, "push_token_updated": datetime.now(timezone.utc)}}
    )
    logger.info(f"Push token registered for user {current_user.user_id}")
    return {"message": "Push token registrato"}

@api_router.delete("/push-token")
async def remove_push_token(current_user: User = Depends(get_current_user)):
    """Remove user's push token (on logout)"""
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$unset": {"push_token": "", "push_token_updated": ""}}
    )
    return {"message": "Push token rimosso"}

@api_router.get("/notification-preferences")
async def get_notification_preferences(current_user: User = Depends(get_current_user)):
    """Get user's notification preferences"""
    user_doc = await db.users.find_one(
        {"user_id": current_user.user_id},
        {"_id": 0, "notification_preferences": 1}
    )
    defaults = {
        "favor_accepted": True,
        "favor_completed": True,
        "new_message": True,
        "new_review": True,
        "skill_match": True,
    }
    prefs = user_doc.get("notification_preferences", defaults) if user_doc else defaults
    return {**defaults, **prefs}

@api_router.put("/notification-preferences")
async def update_notification_preferences(prefs: NotificationPreferences, current_user: User = Depends(get_current_user)):
    """Update user's notification preferences"""
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$set": {"notification_preferences": prefs.dict()}}
    )
    return {"message": "Preferenze aggiornate", "preferences": prefs.dict()}
