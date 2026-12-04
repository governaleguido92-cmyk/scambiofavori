"""Quartiere: si può rispondere al messaggio di qualcuno, e chi riceve la risposta trova una notifica nell'icona della casa."""
from datetime import datetime, timedelta, timezone

from conftest import auth, make_favor, make_user

LAT, LON = 37.9300, 12.3300
URL = "/api/area-chat"


def open_favor(favor_id: str, user: str) -> dict:
    return make_favor(favor_id, creator_id=user, creator_name=user, status="active", accepted_by=None, accepted_by_name=None,
                      approximate_latitude=LAT, approximate_longitude=LON, expires_at=datetime.now(timezone.utc) + timedelta(days=3))


async def two_neighbors(app_db):
    await app_db.users.insert_many([make_user("anna", email_verified=True), make_user("marco", email_verified=True)])
    await app_db.favors.insert_many([open_favor("f1", "anna"), open_favor("f2", "marco")])


async def say(client, user: str, text: str, **extra):
    return await client.post(URL, json={"content": text, **extra}, headers=auth(user))


async def messages(client, user: str):
    response = await client.get(URL, headers=auth(user))
    assert response.status_code == 200, response.text
    return response.json()["messages"]


async def first_message_id(client, user: str) -> str:
    return (await messages(client, user))[0]["message_id"]


async def test_reply_is_stored_and_shown_with_the_original_text(client, app_db):
    await two_neighbors(app_db)
    await say(client, "anna", "Qualcuno ha una scala?")
    original = await first_message_id(client, "anna")

    response = await say(client, "marco", "Io, te la porto domani", reply_to=original)

    assert response.status_code == 200
    reply = (await messages(client, "anna"))[-1]
    assert reply["reply_to"] == original
    assert reply["reply_preview"] == {"author_name": "anna", "content": "Qualcuno ha una scala?"}


async def test_reply_preview_is_shortened(client, app_db):
    await two_neighbors(app_db)
    await say(client, "anna", "x" * 200)
    original = await first_message_id(client, "anna")
    await say(client, "marco", "ok", reply_to=original)
    preview = (await messages(client, "anna"))[-1]["reply_preview"]["content"]
    assert len(preview) <= 81 and preview.endswith("…")


async def test_author_of_the_original_gets_a_notification(client, app_db):
    await two_neighbors(app_db)
    await say(client, "anna", "Qualcuno ha una scala?")
    original = await first_message_id(client, "anna")

    reply_id = (await say(client, "marco", "Io, te la porto domani", reply_to=original)).json()["message_id"]

    notes = await app_db.notifications.find({"user_id": "anna", "type": "area_reply"}).to_list(10)
    assert len(notes) == 1 and notes[0]["read"] is False
    # Toccando la notifica si apre la risposta, che mostra citato il messaggio originale
    assert notes[0]["related_id"] == reply_id and notes[0]["related_id"] != original
    assert "marco" in notes[0]["message"] and "scala" not in notes[0]["title"]


async def test_replying_to_yourself_sends_no_notification(client, app_db):
    await two_neighbors(app_db)
    await say(client, "anna", "Primo messaggio")
    original = await first_message_id(client, "anna")
    await say(client, "anna", "Aggiungo una cosa", reply_to=original)
    assert await app_db.notifications.count_documents({"type": "area_reply"}) == 0


async def test_reply_to_a_missing_message_is_refused(client, app_db):
    await two_neighbors(app_db)
    response = await say(client, "marco", "Ciao", reply_to="area_inesistente")
    assert response.status_code == 404


async def test_reply_to_a_hidden_message_is_refused(client, app_db):
    await two_neighbors(app_db)
    await say(client, "anna", "Messaggio nascosto")
    await app_db.area_messages.update_many({}, {"$set": {"hidden": True}})
    response = await say(client, "marco", "Ciao", reply_to="qualunque")
    assert response.status_code == 404


async def test_unread_count_is_real_and_goes_away_when_seen(client, app_db):
    await two_neighbors(app_db)
    await say(client, "anna", "Qualcuno ha una scala?")
    original = await first_message_id(client, "anna")

    assert (await client.get(f"{URL}/unread", headers=auth("anna"))).json() == {"count": 0}
    await say(client, "marco", "Io!", reply_to=original)
    assert (await client.get(f"{URL}/unread", headers=auth("anna"))).json() == {"count": 1}

    assert (await client.post(f"{URL}/seen", headers=auth("anna"))).status_code == 200
    assert (await client.get(f"{URL}/unread", headers=auth("anna"))).json() == {"count": 0}


async def test_unread_count_needs_login(client):
    assert (await client.get(f"{URL}/unread")).status_code == 401
