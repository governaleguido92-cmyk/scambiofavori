"""Contatto privato da un avviso o un evento: chi ha trovato (o perso) qualcosa e chi l'ha pubblicato si scrivono, senza numeri né email."""
from datetime import datetime, timedelta, timezone

from conftest import auth, make_favor, make_user

LAT, LON = 37.9300, 12.3300


def future(**kw) -> datetime:
    return datetime.now(timezone.utc) + timedelta(**kw)


def open_favor(favor_id: str, user: str) -> dict:
    return make_favor(favor_id, creator_id=user, creator_name=user, status="active", accepted_by=None, accepted_by_name=None,
                      approximate_latitude=LAT, approximate_longitude=LON, expires_at=future(days=3))


async def setup(app_db):
    """anna ha pubblicato un avviso e un evento; marco, luca e gina sono vicini che possono scriverle."""
    names = ("anna", "marco", "luca", "gina")
    await app_db.users.insert_many([make_user(n, email_verified=True) for n in names])
    await app_db.favors.insert_many([open_favor(f"f_{n}", n) for n in names if n != "gina"])
    await app_db.neighborhood_notices.insert_one({
        "notice_id": "n1", "author_id": "anna", "author_name": "anna", "category": "smarrito", "text": "Trovato un mazzo di chiavi vicino al municipio",
        "latitude": LAT, "longitude": LON, "hidden": False, "created_at": datetime.now(timezone.utc), "expires_at": future(days=3)})
    await app_db.neighborhood_events.insert_one({
        "event_id": "e1", "author_id": "anna", "author_name": "anna", "kind": "evento", "title": "Pane e olio in piazza", "description": "",
        "place": "Piazza", "starts_at": future(days=1), "expires_at": future(days=1, hours=6), "latitude": LAT, "longitude": LON,
        "attendees": [], "hidden": False, "created_at": datetime.now(timezone.utc)})


async def open_thread(client, user="marco", kind="notice", ref_id="n1"):
    return await client.post("/api/contacts", json={"kind": kind, "ref_id": ref_id}, headers=auth(user))


async def write(client, thread_id, text, user="marco"):
    return await client.post(f"/api/contacts/{thread_id}/messages", json={"content": text}, headers=auth(user))


async def read(client, thread_id, user):
    response = await client.get(f"/api/contacts/{thread_id}", headers=auth(user))
    assert response.status_code == 200, response.text
    return response.json()


# ---------- aprire il contatto ----------

async def test_a_neighbor_can_open_a_contact_on_a_notice(client, app_db):
    await setup(app_db)
    response = await open_thread(client)
    assert response.status_code == 200
    body = response.json()
    assert body["kind"] == "notice" and body["other_name"] == "anna" and "mazzo di chiavi" in body["ref_title"]


async def test_a_neighbor_can_open_a_contact_on_an_event(client, app_db):
    await setup(app_db)
    body = (await open_thread(client, kind="event", ref_id="e1")).json()
    assert body["kind"] == "event" and body["ref_title"] == "Pane e olio in piazza"


async def test_opening_twice_gives_the_same_thread(client, app_db):
    await setup(app_db)
    first = (await open_thread(client)).json()["thread_id"]
    second = (await open_thread(client)).json()["thread_id"]
    assert first == second and await app_db.contact_threads.count_documents({}) == 1


async def test_cannot_open_a_contact_on_your_own_notice(client, app_db):
    await setup(app_db)
    assert (await open_thread(client, user="anna")).status_code == 400


async def test_missing_hidden_or_expired_notices_are_refused(client, app_db):
    await setup(app_db)
    assert (await open_thread(client, ref_id="nessuno")).status_code == 404
    await app_db.neighborhood_notices.update_one({"notice_id": "n1"}, {"$set": {"hidden": True}})
    assert (await open_thread(client)).status_code == 404
    await app_db.neighborhood_notices.update_one({"notice_id": "n1"}, {"$set": {"hidden": False, "expires_at": datetime.now(timezone.utc) - timedelta(hours=1)}})
    assert (await open_thread(client)).status_code == 404


async def test_someone_outside_the_neighborhood_cannot_open_a_contact(client, app_db):
    await setup(app_db)
    assert (await open_thread(client, user="gina")).status_code == 403


async def test_blocked_people_cannot_contact_each_other(client, app_db):
    await setup(app_db)
    await app_db.blocked_users.insert_one({"block_id": "b1", "blocker_id": "anna", "blocked_id": "marco", "created_at": datetime.now(timezone.utc)})
    assert (await open_thread(client)).status_code == 403


# ---------- scriversi ----------

async def test_a_message_reaches_the_author_with_one_notification(client, app_db):
    await setup(app_db)
    thread_id = (await open_thread(client)).json()["thread_id"]
    assert (await write(client, thread_id, "Ciao, le chiavi sono mie! Dove posso ritirarle?")).status_code == 200
    assert (await write(client, thread_id, "Sono libero dopo le 17")).status_code == 200

    notes = await app_db.notifications.find({"user_id": "anna", "type": "contact_message"}).to_list(10)
    assert len(notes) == 1 and notes[0]["related_id"] == thread_id and notes[0]["read"] is False
    assert "marco" in notes[0]["message"] and "Sono libero" in notes[0]["message"]


async def test_the_author_answers_and_both_see_the_conversation(client, app_db):
    await setup(app_db)
    thread_id = (await open_thread(client)).json()["thread_id"]
    await write(client, thread_id, "Sono il proprietario delle chiavi")
    await write(client, thread_id, "Passa dal municipio domani, le ho lasciate lì", user="anna")

    for viewer in ("marco", "anna"):
        thread = await read(client, thread_id, viewer)
        assert [m["content"] for m in thread["messages"]] == ["Sono il proprietario delle chiavi", "Passa dal municipio domani, le ho lasciate lì"]
        assert [m["mine"] for m in thread["messages"]] == ([True, False] if viewer == "marco" else [False, True])


async def test_unsafe_messages_are_refused(client, app_db):
    await setup(app_db)
    thread_id = (await open_thread(client)).json()["thread_id"]
    assert (await write(client, thread_id, "Scrivimi su WhatsApp")).status_code == 400
    assert (await write(client, thread_id, "Ti do 20 euro di mancia")).status_code == 400
    assert (await write(client, thread_id, "   ")).status_code == 400
    assert (await write(client, thread_id, "x" * 501)).status_code == 400
    assert (await read(client, thread_id, "marco"))["messages"] == []


async def test_only_the_two_people_can_read_or_write(client, app_db):
    await setup(app_db)
    thread_id = (await open_thread(client)).json()["thread_id"]
    await write(client, thread_id, "Ciao")
    assert (await client.get(f"/api/contacts/{thread_id}", headers=auth("luca"))).status_code == 403
    assert (await write(client, thread_id, "Intrusione", user="luca")).status_code == 403


async def test_too_many_messages_in_a_minute_are_slowed_down(client, app_db):
    await setup(app_db)
    thread_id = (await open_thread(client)).json()["thread_id"]
    codes = [(await write(client, thread_id, f"Messaggio {chr(97 + n)}")).status_code for n in range(12)]
    assert codes[:10] == [200] * 10 and 429 in codes[10:]


# ---------- elenco e non letti ----------

async def test_list_shows_only_threads_with_messages_and_the_unread_flag(client, app_db):
    await setup(app_db)
    thread_id = (await open_thread(client)).json()["thread_id"]
    assert (await client.get("/api/contacts", headers=auth("anna"))).json()["threads"] == []

    await write(client, thread_id, "Ciao, sono io quello delle chiavi")
    anna = (await client.get("/api/contacts", headers=auth("anna"))).json()["threads"]
    marco = (await client.get("/api/contacts", headers=auth("marco"))).json()["threads"]
    assert len(anna) == 1 and anna[0]["unread"] is True and anna[0]["other_name"] == "marco"
    assert len(marco) == 1 and marco[0]["unread"] is False and marco[0]["other_name"] == "anna"

    await read(client, thread_id, "anna")
    assert (await client.get("/api/contacts", headers=auth("anna"))).json()["threads"][0]["unread"] is False


async def test_opening_the_conversation_marks_the_notification_read(client, app_db):
    await setup(app_db)
    thread_id = (await open_thread(client)).json()["thread_id"]
    await write(client, thread_id, "Ciao")
    await read(client, thread_id, "anna")
    note = await app_db.notifications.find_one({"user_id": "anna", "type": "contact_message"})
    assert note["read"] is True


# ---------- privacy ----------

async def test_deleting_the_account_removes_the_contacts(client, app_db):
    await setup(app_db)
    thread_id = (await open_thread(client)).json()["thread_id"]
    await write(client, thread_id, "Ciao")
    await client.request("DELETE", "/api/account", json={"confirm_email": "marco@example.com"}, headers=auth("marco"))
    assert await app_db.contact_threads.count_documents({}) == 0
    assert await app_db.contact_messages.count_documents({}) == 0
