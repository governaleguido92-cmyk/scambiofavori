"""Errori dell'app: arrivano dai telefoni, si raggruppano per tipo e non contengono dati personali."""
from datetime import datetime, timezone

import pytest

URL = "/api/client-errors"


def report(**over):
    body = {"message": "Cannot read property 'name' of undefined", "stack": "at render (Home.tsx:42)\nat commit",
            "app_version": "1.1.0", "platform": "android", "route": "/profile", "fatal": False}
    return {**body, **over}


async def stored(app_db):
    return await app_db.client_errors.find({}, {"_id": 0}).to_list(50)


async def test_error_can_be_reported_without_login(client, app_db):
    response = await client.post(URL, json=report())
    assert response.status_code == 200
    docs = await stored(app_db)
    assert len(docs) == 1 and docs[0]["count"] == 1 and docs[0]["platform"] == "android"


async def test_same_error_is_counted_not_duplicated(client, app_db):
    await client.post(URL, json=report())
    await client.post(URL, json=report())
    docs = await stored(app_db)
    assert len(docs) == 1 and docs[0]["count"] == 2


async def test_numbers_do_not_make_a_new_error_type(client, app_db):
    await client.post(URL, json=report(message="Item 41 not found"))
    await client.post(URL, json=report(message="Item 977 not found"))
    assert len(await stored(app_db)) == 1


async def test_different_errors_stay_separate(client, app_db):
    await client.post(URL, json=report(message="Network request failed"))
    await client.post(URL, json=report(message="Invalid hook call"))
    assert len(await stored(app_db)) == 2


async def test_emails_and_tokens_are_removed(client, app_db):
    await client.post(URL, json=report(
        message="Login failed for guido@example.com",
        stack="token eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.abcdefghij.klmnopqrst failed"))
    dumped = str(await stored(app_db))
    assert "guido@example.com" not in dumped and "eyJhbGci" not in dumped


async def test_oversized_report_is_refused(client, app_db):
    assert (await client.post(URL, json=report(message="x" * 501))).status_code == 422
    assert (await client.post(URL, json=report(stack="x" * 4001))).status_code == 422
    assert await stored(app_db) == []


async def test_empty_message_is_refused(client, app_db):
    assert (await client.post(URL, json=report(message="  "))).status_code == 422


async def test_reports_are_rate_limited(client, app_db, rate_limited):
    codes = [(await client.post(URL, json=report(message=f"error {chr(97 + i)}"))).status_code for i in range(12)]
    assert codes[:10] == [200] * 10 and 429 in codes[10:]
