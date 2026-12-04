"""Push: l'API di Expo risponde 200 anche quando la consegna fallisce; l'errore sta nel «ticket» dentro la risposta."""
import logging

import httpx
import pytest

import core
from conftest import make_user

TOKEN = "ExponentPushToken[abcdefghijklmnopqrstuv]"
SENT = []


class FakeResponse:
    status_code = 200

    def __init__(self, body):
        self._body = body

    def json(self):
        return self._body


def fake_expo(monkeypatch, body):
    """Sostituisce la chiamata a Expo: restituisce `body` e ricorda cosa è stato inviato."""
    SENT.clear()

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        async def post(self, url, json=None, headers=None, timeout=None):
            SENT.append(json)
            return FakeResponse(body)

    monkeypatch.setattr(httpx, "AsyncClient", FakeClient)


async def user_with_token(app_db):
    await app_db.users.insert_one(make_user("u1", push_token=TOKEN))
    return "u1"


async def test_ok_ticket_counts_as_sent(app_db, monkeypatch):
    uid = await user_with_token(app_db)
    fake_expo(monkeypatch, {"data": {"status": "ok", "id": "t1"}})
    assert await core.send_push_notification(uid, "Titolo", "Testo", {"type": "new_message"}) is True
    assert (await app_db.users.find_one({"user_id": uid}))["push_token"] == TOKEN


async def test_device_not_registered_removes_the_dead_token(app_db, monkeypatch):
    uid = await user_with_token(app_db)
    fake_expo(monkeypatch, {"data": {"status": "error", "message": "x", "details": {"error": "DeviceNotRegistered"}}})
    assert await core.send_push_notification(uid, "Titolo", "Testo") is False
    assert "push_token" not in await app_db.users.find_one({"user_id": uid})


async def test_other_ticket_errors_are_reported_and_keep_the_token(app_db, monkeypatch, caplog):
    uid = await user_with_token(app_db)
    fake_expo(monkeypatch, {"data": {"status": "error", "message": "Unable to retrieve the FCM server key", "details": {"error": "InvalidCredentials"}}})
    with caplog.at_level(logging.ERROR):
        assert await core.send_push_notification(uid, "Titolo", "Testo") is False
    assert "InvalidCredentials" in caplog.text
    assert (await app_db.users.find_one({"user_id": uid}))["push_token"] == TOKEN


async def test_list_of_tickets_is_understood(app_db, monkeypatch):
    uid = await user_with_token(app_db)
    fake_expo(monkeypatch, {"data": [{"status": "ok", "id": "t1"}]})
    assert await core.send_push_notification(uid, "Titolo", "Testo") is True


async def test_android_channel_and_priority_are_sent(app_db, monkeypatch):
    uid = await user_with_token(app_db)
    fake_expo(monkeypatch, {"data": {"status": "ok", "id": "t1"}})
    await core.send_push_notification(uid, "Titolo", "Testo")
    assert SENT[0]["channelId"] == "default" and SENT[0]["priority"] == "high"


async def test_user_without_token_gets_nothing(app_db, monkeypatch):
    await app_db.users.insert_one(make_user("u2"))
    fake_expo(monkeypatch, {"data": {"status": "ok"}})
    assert await core.send_push_notification("u2", "Titolo", "Testo") is False
    assert SENT == []
