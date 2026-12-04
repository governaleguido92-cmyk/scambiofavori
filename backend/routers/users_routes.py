"""HTTP routes: users."""
from fastapi import APIRouter, Request
from core import *  # noqa: F401,F403
import trust
from storage import delete_profile_picture, save_profile_picture

api_router = APIRouter(prefix="/api")

@api_router.post("/report")
async def report_content(report: GeneralReportCreate, current_user: User = Depends(get_current_user)):
    """Universal report endpoint for favors and user profiles"""
    
    # Validate report type
    if report.report_type not in ["favor", "user"]:
        raise HTTPException(status_code=400, detail="Tipo segnalazione non valido")
    
    # Cannot report yourself
    if report.report_type == "user" and report.target_id == current_user.user_id:
        raise HTTPException(status_code=400, detail="Non puoi segnalare te stesso")
    
    # Validate target exists
    if report.report_type == "favor":
        target = await db.favors.find_one({"favor_id": report.target_id})
        if not target:
            raise HTTPException(status_code=404, detail="Favore non trovato")
        # Cannot report your own favor
        if target["creator_id"] == current_user.user_id:
            raise HTTPException(status_code=400, detail="Non puoi segnalare il tuo favore")
    else:
        target = await db.users.find_one({"user_id": report.target_id})
        if not target:
            raise HTTPException(status_code=404, detail="Utente non trovato")
    
    # Check for duplicate report
    existing = await db.general_reports.find_one({
        "reporter_id": current_user.user_id,
        "report_type": report.report_type,
        "target_id": report.target_id
    })
    if existing:
        raise HTTPException(status_code=400, detail="Hai già segnalato questo contenuto")
    
    report_id = f"greport_{uuid.uuid4().hex[:12]}"
    report_doc = {
        "report_id": report_id,
        "reporter_id": current_user.user_id,
        "report_type": report.report_type,
        "target_id": report.target_id,
        "reason": report.reason,
        "description": report.description,
        "status": "pending",
        "created_at": datetime.now(timezone.utc)
    }
    await db.general_reports.insert_one(report_doc)
    
    # Check for auto-moderation threshold (5+ reports)
    # Contano solo segnalatori distinti con account vero (email o telefono verificati):
    # cinque account usa e getta non devono bastare per nascondere o silenziare qualcuno.
    reporter_ids = await db.general_reports.distinct("reporter_id", {
        "target_id": report.target_id,
        "report_type": report.report_type
    })
    total_reports = await trust.trusted_reporter_count(reporter_ids)

    if total_reports >= 5:
        if report.report_type == "favor":
            # Hide the favor
            await db.favors.update_one(
                {"favor_id": report.target_id},
                {"$set": {"status": "hidden_reported", "hidden_at": datetime.now(timezone.utc)}}
            )
        elif report.report_type == "user":
            # Shadow ban the user
            await db.users.update_one(
                {"user_id": report.target_id},
                {"$set": {"banned_from_chat": True, "shadow_banned": True}}
            )
    
    return {
        "message": "Segnalazione inviata. Grazie per aiutarci a mantenere la community sicura.",
        "report_id": report_id
    }

@api_router.post("/users/block")
async def block_user(block_req: BlockUserRequest, current_user: User = Depends(get_current_user)):
    """Block a user bidirectionally - both users won't see each other"""
    
    if block_req.user_id == current_user.user_id:
        raise HTTPException(status_code=400, detail="Non puoi bloccare te stesso")
    
    # Check target user exists
    target_user = await db.users.find_one({"user_id": block_req.user_id})
    if not target_user:
        raise HTTPException(status_code=404, detail="Utente non trovato")
    
    # Check if already blocked
    existing = await db.blocked_users.find_one({
        "$or": [
            {"blocker_id": current_user.user_id, "blocked_id": block_req.user_id},
            {"blocker_id": block_req.user_id, "blocked_id": current_user.user_id}
        ]
    })
    if existing:
        raise HTTPException(status_code=400, detail="Utente già bloccato")
    
    block_id = f"block_{uuid.uuid4().hex[:12]}"
    block_doc = {
        "block_id": block_id,
        "blocker_id": current_user.user_id,
        "blocked_id": block_req.user_id,
        "reason": block_req.reason,
        "created_at": datetime.now(timezone.utc)
    }
    await db.blocked_users.insert_one(block_doc)
    
    return {"message": "Utente bloccato. Non vedrai più questo utente e lui non vedrà te."}

@api_router.delete("/users/block/{user_id}")
async def unblock_user(user_id: str, current_user: User = Depends(get_current_user)):
    """Unblock a user"""
    
    # Solo chi ha bloccato può sbloccare: chi è bloccato non può togliere il blocco
    result = await db.blocked_users.delete_one({
        "blocker_id": current_user.user_id,
        "blocked_id": user_id,
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Blocco non trovato")
    
    return {"message": "Utente sbloccato"}

@api_router.get("/users/blocked")
async def get_blocked_users(current_user: User = Depends(get_current_user)):
    """Get list of blocked users"""
    
    # Solo gli utenti che ho bloccato io (non chi ha bloccato me)
    blocks = await db.blocked_users.find({"blocker_id": current_user.user_id}, {"_id": 0}).to_list(100)
    blocked_ids = {block["blocked_id"] for block in blocks}
    
    # Get user info for blocked users
    blocked_users = []
    for user_id in blocked_ids:
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
        if user:
            blocked_users.append({
                "user_id": user["user_id"],
                "name": user["name"],
                "title": user.get("title", "Nuovo Vicino")
            })
    
    return {"blocked_users": blocked_users}

@api_router.get("/users/{user_id}/public")
@limiter.limit("60/minute")
async def get_user_public_profile(request: Request, user_id: str, current_user: User = Depends(get_current_user)):
    """Profilo pubblico: serve a conoscere con chi si scambia un favore (fiducia, reputazione, badge). Mai email, telefono,
    posizione, saldo o altri dati privati. Chi si è bloccato non si vede."""
    if user_id != current_user.user_id and user_id in await get_blocked_user_ids(current_user.user_id):
        raise HTTPException(status_code=404, detail="Utente non trovato")

    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=404, detail="Utente non trovato")

    recent = await db.reviews.find({"reviewed_id": user_id}, {"_id": 0}).sort("created_at", -1).limit(5).to_list(5)
    created = user_doc.get("created_at")
    badges = user_doc.get("badges", [])
    reputation = await trust.reputation_stats(user_id)
    return {
        "user_id": user_doc["user_id"],
        "name": user_doc.get("name", "Utente"),
        "picture": user_doc.get("picture"),
        "title": get_user_title(user_doc),
        "bio": user_doc.get("bio"),
        "badges": badges,
        "badge_details": [{"id": b, "name": BADGES[b]["name"], "icon": BADGES[b]["icon"], "color": BADGES[b]["color"]}
                          for b in badges if b in BADGES],
        "skills": user_doc.get("skills", []),
        "average_rating": user_doc.get("average_rating", 0),
        "average_kindness": user_doc.get("average_kindness", 0),
        "average_impact": user_doc.get("average_impact", 0),
        "total_favors_given": user_doc.get("total_favors_given", 0),
        "total_favors_received": user_doc.get("total_favors_received", 0),
        "reviews_count": await db.reviews.count_documents({"reviewed_id": user_id}),
        "recent_reviews": [
            {"reviewer_name": r.get("reviewer_name", "Un vicino"), "rating": r["rating"], "comment": r.get("comment"),
             "created_at": r["created_at"]}
            for r in recent
        ],
        "member_since": created.strftime("%Y-%m") if hasattr(created, "strftime") else None,
        "phone_verified": bool(user_doc.get("phone_verified")),
        "identity_verified": bool(user_doc.get("identity_verified")),
        "late_cancellations": reputation["late_cancellations"],
        "cancel_rate": reputation["cancel_rate"],
        "is_supporter": user_doc.get("is_supporter", False),
        "vouch_count": await trust.vouch_count(user_id),
        "trust_level": trust.trust_level(user_doc),
    }

@api_router.get("/users/{user_id}/is-blocked")
async def check_if_blocked(user_id: str, current_user: User = Depends(get_current_user)):
    """Check if a user is blocked"""
    
    block = await db.blocked_users.find_one({
        "$or": [
            {"blocker_id": current_user.user_id, "blocked_id": user_id},
            {"blocker_id": user_id, "blocked_id": current_user.user_id}
        ]
    })
    
    return {"is_blocked": block is not None}

# ========================
# PROFILE COMPLETION TRACKING
# ========================

@api_router.get("/users/me/profile-completion")
async def get_profile_completion(current_user: User = Depends(get_current_user)):
    """Get profile completion percentage and missing items - 4 steps, 25% each"""
    
    completion_items = []
    total_items = 4
    completed_items = 0
    
    user_doc = await db.users.find_one({"user_id": current_user.user_id}, {"_id": 0})
    
    # 1. Nome profilo (25%)
    has_name = bool(user_doc.get("name") and len(user_doc.get("name", "")) > 1)
    completion_items.append({
        "id": "name",
        "label": "Nome profilo",
        "completed": has_name,
        "points": 25
    })
    if has_name:
        completed_items += 1
    
    # 2. Foto profilo (25%)
    has_photo = bool(user_doc.get("avatar_url") or user_doc.get("picture"))
    completion_items.append({
        "id": "photo",
        "label": "Foto profilo",
        "completed": has_photo,
        "points": 25
    })
    if has_photo:
        completed_items += 1
    
    # 3. Competenze - almeno 3 (25%)
    db_skills = user_doc.get("skills", [])
    has_skills = bool(db_skills and len(db_skills) >= 3)
    completion_items.append({
        "id": "skills",
        "label": "Competenze (min. 3)",
        "completed": has_skills,
        "points": 25
    })
    if has_skills:
        completed_items += 1
    
    # 4. Primo favore completato (25%)
    completed_favors = await db.favors.count_documents({
        "$or": [
            {"creator_id": current_user.user_id, "status": "completed"},
            {"accepted_by": current_user.user_id, "status": "completed"}
        ]
    })
    has_completed_favor = completed_favors > 0
    completion_items.append({
        "id": "first_favor",
        "label": "Primo favore completato",
        "completed": has_completed_favor,
        "points": 25
    })
    if has_completed_favor:
        completed_items += 1
    
    percentage = int((completed_items / total_items) * 100)
    
    # Check if eligible for completion badge
    badge_earned = False
    if percentage == 100:
        # Award "Profilo Completo" badge if not already earned
        if "profilo_completo" not in (current_user.badges or []):
            await db.users.update_one(
                {"user_id": current_user.user_id},
                {"$addToSet": {"badges": "profilo_completo"}}
            )
            badge_earned = True
    
    return {
        "percentage": int(percentage),
        "items": completion_items,
        "completed_count": completed_items,
        "total_count": total_items,
        "badge_earned": badge_earned,
        "badge_name": "Profilo Completo" if badge_earned else None
    }

@api_router.post("/users/me/picture")
async def upload_profile_picture(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user)
):
    """Upload profile picture"""
    
    # Si legge al massimo un byte oltre il limite: un file enorme non finisce tutto in memoria
    from storage import MAX_IMAGE_BYTES
    content = await file.read(MAX_IMAGE_BYTES + 1)
    picture_url = await save_profile_picture(current_user.user_id, content, UPLOAD_DIR)
    
    # Update user in database
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$set": {"picture": picture_url, "avatar_url": picture_url}}
    )
    
    return {"picture": picture_url, "message": "Foto profilo aggiornata!"}

# ========================
# USER PROFILE ENDPOINTS
# ========================

@api_router.get("/users/{user_id}")
async def get_user_profile(user_id: str, current_user: User = Depends(get_current_user)):
    """Il profilo completo (con email e Granelli) si legge solo per sé; per gli altri c'è /users/{id}/public."""
    if user_id != current_user.user_id:
        raise HTTPException(status_code=403, detail="Puoi vedere solo il tuo profilo completo")
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0, "exact_latitude": 0, "exact_longitude": 0})
    if not user_doc:
        raise HTTPException(status_code=404, detail="Utente non trovato")
    
    user_doc["title"] = get_user_title(user_doc)
    if "credits" in user_doc:
        user_doc["granelli"] = user_doc.pop("credits")
    
    return User(**user_doc)

# ========================
# GDPR & LEGAL COMPLIANCE
# ========================

@api_router.post("/legal/accept")
async def accept_legal_terms(current_user: User = Depends(get_current_user)):
    """Accept Terms of Service and Privacy Policy"""
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {
            "$set": {
                "legal_accepted": True,
                "legal_accepted_at": datetime.now(timezone.utc)
            }
        }
    )
    return {"message": "Termini e condizioni accettati", "legal_accepted": True}

@api_router.get("/legal/status")
async def get_legal_status(current_user: User = Depends(get_current_user)):
    """Check if user has accepted legal terms"""
    user_doc = await db.users.find_one(
        {"user_id": current_user.user_id},
        {"_id": 0, "legal_accepted": 1, "legal_accepted_at": 1}
    )
    return {
        "legal_accepted": user_doc.get("legal_accepted", False) if user_doc else False,
        "legal_accepted_at": user_doc.get("legal_accepted_at") if user_doc else None
    }

@api_router.delete("/account")
async def delete_account(
    request: DeleteAccountRequest,
    current_user: User = Depends(get_current_user)
):
    """
    GDPR Diritto all'Oblio - Cancellazione definitiva account
    Elimina tutti i dati sensibili dell'utente
    """
    # Verifica email per conferma
    if request.confirm_email.lower() != current_user.email.lower():
        raise HTTPException(status_code=400, detail="Email di conferma non corrisponde")
    
    user_id = current_user.user_id
    
    # 1. Elimina tutti i messaggi dell'utente
    await db.messages.delete_many({"sender_id": user_id})
    
    # 2. Elimina notifiche, blocchi (in entrambe le direzioni), stato di lettura e richieste di codici SMS
    await db.notifications.delete_many({"user_id": user_id})
    await db.blocked_users.delete_many({"$or": [{"blocker_id": user_id}, {"blocked_id": user_id}]})
    await db.chat_reads.delete_many({"user_id": user_id})
    await db.phone_requests.delete_many({"user_id": user_id})
    
    # 3. Elimina i favori creati dall'utente con tutto ciò che li riguarda: i messaggi scambiati (anche
    #    quelli dell'altra persona), recensioni, ringraziamenti, notifiche e stato di lettura delle chat.
    created_ids = [doc["favor_id"] async for doc in db.favors.find({"creator_id": user_id}, {"_id": 0, "favor_id": 1})]
    if created_ids:
        await db.messages.delete_many({"favor_id": {"$in": created_ids}})
        await db.reviews.delete_many({"favor_id": {"$in": created_ids}})
        await db.thanks.delete_many({"favor_id": {"$in": created_ids}})
        await db.chat_reads.delete_many({"favor_id": {"$in": created_ids}})
        await db.notifications.delete_many(
            {"$or": [{"related_id": {"$in": created_ids}}, {"favor_id": {"$in": created_ids}}]}
        )
        await db.favors.delete_many({"favor_id": {"$in": created_ids}})

    # Recensioni e ringraziamenti ricevuti dall'utente: sono dati che lo riguardano
    await db.reviews.delete_many({"reviewed_id": user_id})
    await db.thanks.delete_many({"receiver_id": user_id})

    # 4. Anonimizza favori accettati
    await db.favors.update_many(
        {"accepted_by": user_id},
        {
            "$set": {
                "accepted_by_name": "[Utente Eliminato]",
                "accepted_by": "deleted_user"
            }
        }
    )
    
    # 4b. Garanzie date e ricevute, segnalazioni su di lui; quelle fatte da lui restano anonime
    await db.vouches.delete_many({"$or": [{"voucher_id": user_id}, {"vouchee_id": user_id}]})
    await db.area_messages.delete_many({"author_id": user_id})
    await db.neighborhood_notices.delete_many({"author_id": user_id})
    from routers.contact_routes import delete_user_contacts
    await delete_user_contacts(user_id)
    from routers.neighborhood_social_routes import delete_user_social_data
    await delete_user_social_data(user_id)
    await db.general_reports.delete_many({"report_type": "user", "target_id": user_id})
    await db.general_reports.update_many({"reporter_id": user_id}, {"$set": {"reporter_id": "deleted_user"}})
    await db.favors.update_many({"cancelled_by": user_id}, {"$set": {"cancelled_by": "deleted_user"}})

    # 5. Anonimizza recensioni
    await db.reviews.update_many(
        {"reviewer_id": user_id},
        {"$set": {"reviewer_name": "[Utente Eliminato]", "reviewer_id": "deleted_user"}}
    )
    
    # 6. Rimuovi la foto profilo dallo storage (solo il file dell'utente)
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0, "picture": 1, "avatar_url": 1})
    for picture_url in {(user_doc or {}).get("picture"), (user_doc or {}).get("avatar_url")}:
        await delete_profile_picture(user_id, picture_url, UPLOAD_DIR)

    # 7. Elimina definitivamente l'account utente
    await db.users.delete_one({"user_id": user_id})
    # Solo un contatore anonimo (la data), per il rapporto mensile: nessun id, nome o email
    await db.account_deletions.insert_one({"deleted_at": datetime.now(timezone.utc)})
    
    return {
        "message": "Account eliminato con successo",
        "details": "Tutti i tuoi dati personali sono stati cancellati in conformità al GDPR"
    }

@api_router.put("/user/name")
async def update_user_name(name_data: NameUpdate, current_user: User = Depends(get_current_user)):
    """Update user's display name"""
    name = name_data.name.strip()
    if not name or len(name) < 2:
        raise HTTPException(status_code=400, detail="Il nome deve avere almeno 2 caratteri")
    if len(name) > 50:
        raise HTTPException(status_code=400, detail="Il nome non può superare i 50 caratteri")
    ensure_text_allowed(name)

    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$set": {"name": name}}
    )
    return {"message": "Nome aggiornato", "name": name}

BIO_MAX_LENGTH = 200


class BioUpdate(BaseModel):
    bio: str


@api_router.put("/user/bio")
async def update_user_bio(data: BioUpdate, current_user: User = Depends(get_current_user)):
    """"Chi sono": una breve presentazione che gli altri leggono nel tuo profilo. Vuota = si toglie."""
    from public_text import ensure_public_text_allowed

    bio = data.bio.strip()
    if not bio:
        await db.users.update_one({"user_id": current_user.user_id}, {"$unset": {"bio": ""}})
        return {"message": "Presentazione tolta", "bio": None}
    ensure_public_text_allowed(bio, BIO_MAX_LENGTH)  # niente soldi, truffe, offese, link, telefono, inviti a WhatsApp
    await db.users.update_one({"user_id": current_user.user_id}, {"$set": {"bio": bio}})
    return {"message": "Presentazione salvata", "bio": bio}

@api_router.put("/user/skills")
async def update_user_skills(skills_data: SkillsUpdate, current_user: User = Depends(get_current_user)):
    """Update user's skills/competencies"""
    # Validate skills against available categories
    valid_categories = [c["name"] for c in FAVOR_CATEGORIES]
    valid_skills = [s for s in skills_data.skills if s in valid_categories]
    
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$set": {"skills": valid_skills}}
    )
    
    return {"message": "Competenze aggiornate", "skills": valid_skills}

@api_router.get("/user/skills")
async def get_user_skills(current_user: User = Depends(get_current_user)):
    """Get user's skills"""
    user_doc = await db.users.find_one({"user_id": current_user.user_id}, {"_id": 0, "skills": 1})
    return {"skills": user_doc.get("skills", []) if user_doc else []}
