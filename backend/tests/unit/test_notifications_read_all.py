"""Aprire le notifiche le segna tutte come lette: sparisce il pallino sulla campanella."""
from datetime import datetime, timezone

from conftest import auth, make_user


async def add(app_db, user_id: str, notification_id: str, read: bool) -> None:
    await app_db.notifications.insert_one({
        "notification_id": notification_id, "user_id": user_id, "type": "welcome", "title": "Titolo", "message": "Testo",
        "read": read, "created_at": datetime.now(timezone.utc)})


async def unread(client, user: str) -> int:
    return (await client.get("/api/notifications/unread-count", headers=auth(user))).json()["unread_count"]


async def test_read_all_marks_every_notification_of_the_user(client, app_db):
    await app_db.users.insert_many([make_user("anna"), make_user("marco")])
    await add(app_db, "anna", "n1", False)
    await add(app_db, "anna", "n2", False)
    await add(app_db, "anna", "n3", True)
    await add(app_db, "marco", "m1", False)
    assert await unread(client, "anna") == 2

    response = await client.post("/api/notifications/read-all", headers=auth("anna"))

    assert response.status_code == 200
    assert response.json()["marked"] == 2
    assert await unread(client, "anna") == 0
    assert await unread(client, "marco") == 1  # le notifiche degli altri non si toccano


async def test_read_all_is_harmless_when_there_is_nothing_to_read(client, app_db):
    await app_db.users.insert_one(make_user("anna"))
    response = await client.post("/api/notifications/read-all", headers=auth("anna"))
    assert response.status_code == 200 and response.json()["marked"] == 0
    again = await client.post("/api/notifications/read-all", headers=auth("anna"))
    assert again.status_code == 200 and again.json()["marked"] == 0


async def test_read_all_needs_a_login(client, app_db):
    assert (await client.post("/api/notifications/read-all")).status_code == 401
