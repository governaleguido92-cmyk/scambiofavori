"""«Il favore è ancora disponibile?»: prima di accettare si può chiedere a chi l'ha pubblicato, e si accetta solo dopo il suo «sì»."""
from datetime import datetime, timedelta, timezone

from conftest import auth, make_favor, make_user

CLIENT_FLAG = {"X-Availability-Check": "1"}


def active_favor(favor_id: str = "f1", creator: str = "owner", age: timedelta = timedelta(hours=4), **extra) -> dict:
    """Di solito un favore pubblicato da più di 3 ore: è quello per cui serve la conferma."""
    return make_favor(favor_id, creator_id=creator, creator_name=creator, status="active", accepted_by=None, accepted_by_name=None,
                      created_at=datetime.now(timezone.utc) - age, expires_at=datetime.now(timezone.utc) + timedelta(days=3), **extra)


async def setup(app_db, age: timedelta = timedelta(hours=4)):
    await app_db.users.insert_many([make_user("owner", email_verified=True), make_user("asker", email_verified=True), make_user("other", email_verified=True)])
    await app_db.favors.insert_one(active_favor(age=age))


async def ask(client, user: str = "asker", favor_id: str = "f1"):
    return await client.post(f"/api/favors/{favor_id}/availability", headers=auth(user))


async def status_of(client, user: str = "asker", favor_id: str = "f1") -> dict:
    response = await client.get(f"/api/favors/{favor_id}/availability", headers=auth(user))
    assert response.status_code == 200, response.text
    return response.json()


async def answer(client, check_id: str, available: bool, user: str = "owner"):
    return await client.post(f"/api/availability/{check_id}/answer", json={"available": available}, headers=auth(user))


async def accept(client, user: str = "asker", flagged: bool = True):
    return await client.post("/api/favors/accept", json={"favor_id": "f1"}, headers={**auth(user), **(CLIENT_FLAG if flagged else {})})


# ---------- la domanda ----------

async def test_asking_creates_a_pending_check_and_notifies_the_creator(client, app_db):
    await setup(app_db)
    response = await ask(client)
    assert response.status_code == 200 and response.json()["status"] == "pending"
    notes = await app_db.notifications.find({"user_id": "owner", "type": "availability_check"}).to_list(10)
    assert len(notes) == 1 and notes[0]["related_id"] == response.json()["check_id"] and "asker" in notes[0]["message"]


async def test_asking_twice_keeps_one_pending_check(client, app_db):
    await setup(app_db)
    first = (await ask(client)).json()
    second = (await ask(client)).json()
    assert first["check_id"] == second["check_id"]
    assert await app_db.availability_checks.count_documents({}) == 1
    assert await app_db.notifications.count_documents({"type": "availability_check"}) == 1


async def test_cannot_ask_about_your_own_favor(client, app_db):
    await setup(app_db)
    assert (await ask(client, "owner")).status_code == 400


async def test_cannot_ask_about_a_favor_that_is_not_open(client, app_db):
    await setup(app_db)
    await app_db.favors.update_one({"favor_id": "f1"}, {"$set": {"status": "accepted"}})
    assert (await ask(client)).status_code == 400


async def test_status_is_none_then_pending(client, app_db):
    await setup(app_db)
    assert (await status_of(client))["status"] == "none"
    await ask(client)
    assert (await status_of(client))["status"] == "pending"


async def test_creator_sees_the_waiting_questions(client, app_db):
    await setup(app_db)
    await ask(client)
    response = await client.get("/api/availability/pending", headers=auth("owner"))
    rows = response.json()["checks"]
    assert len(rows) == 1 and rows[0]["asker_name"] == "asker" and rows[0]["favor_title"] == "Aiuto spesa"


# ---------- la risposta ----------

async def test_yes_lets_the_asker_know(client, app_db):
    await setup(app_db)
    check_id = (await ask(client)).json()["check_id"]
    assert (await answer(client, check_id, True)).status_code == 200
    assert (await status_of(client))["status"] == "yes"
    note = await app_db.notifications.find_one({"user_id": "asker", "type": "availability_answer"})
    assert note is not None and "puoi accettarlo" in note["message"]


async def test_no_closes_the_favor_and_lets_the_asker_know(client, app_db):
    await setup(app_db)
    check_id = (await ask(client)).json()["check_id"]
    assert (await answer(client, check_id, False)).status_code == 200
    assert (await app_db.favors.find_one({"favor_id": "f1"}))["status"] == "cancelled"
    assert (await status_of(client))["status"] == "no"
    note = await app_db.notifications.find_one({"user_id": "asker", "type": "availability_answer"})
    assert note is not None and "non è più disponibile" in note["message"]


async def test_only_the_creator_can_answer_and_only_once(client, app_db):
    await setup(app_db)
    check_id = (await ask(client)).json()["check_id"]
    assert (await answer(client, check_id, True, user="other")).status_code == 403
    assert (await answer(client, check_id, True)).status_code == 200
    assert (await answer(client, check_id, False)).status_code == 400


# ---------- accettare ----------

async def test_accepting_needs_a_yes_from_the_creator(client, app_db, mongo_like_find_one_and_update):
    await setup(app_db)
    refused = await accept(client)
    assert refused.status_code == 409 and "ancora disponibile" in refused.json()["detail"]

    check_id = (await ask(client)).json()["check_id"]
    assert (await accept(client)).status_code == 409  # ancora in attesa
    await answer(client, check_id, True)
    assert (await accept(client)).status_code == 200


async def test_a_yes_is_personal(client, app_db, mongo_like_find_one_and_update):
    await setup(app_db)
    check_id = (await ask(client)).json()["check_id"]
    await answer(client, check_id, True)
    assert (await accept(client, "other")).status_code == 409


async def test_an_old_yes_expires(client, app_db, mongo_like_find_one_and_update):
    await setup(app_db)
    check_id = (await ask(client)).json()["check_id"]
    await answer(client, check_id, True)
    await app_db.availability_checks.update_one({"check_id": check_id}, {"$set": {"answered_at": datetime.now(timezone.utc) - timedelta(hours=25)}})
    assert (await accept(client)).status_code == 409


async def test_older_apps_that_do_not_send_the_flag_can_still_accept(client, app_db, mongo_like_find_one_and_update):
    await setup(app_db)
    assert (await accept(client, flagged=False)).status_code == 200


# ---------- solo i favori pubblicati da più di 3 ore ----------

async def test_a_recent_favor_can_be_accepted_without_asking(client, app_db, mongo_like_find_one_and_update):
    await setup(app_db, age=timedelta(hours=2, minutes=59))
    assert (await accept(client)).status_code == 200


async def test_a_favor_older_than_three_hours_needs_the_confirmation(client, app_db, mongo_like_find_one_and_update):
    await setup(app_db, age=timedelta(hours=3, minutes=1))
    assert (await accept(client)).status_code == 409
