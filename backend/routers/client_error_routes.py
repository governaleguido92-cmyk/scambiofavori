"""HTTP routes: errori dell'app segnalati dai telefoni (senza accesso: un errore può capitare anche prima del login)."""
from typing import Optional

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field, field_validator

from core import *  # noqa: F401,F403
import client_errors

api_router = APIRouter(prefix="/api")

MAX_MESSAGE = 500
MAX_STACK = 4000
MAX_SHORT = 100


class ClientErrorBody(BaseModel):
    message: str = Field(max_length=MAX_MESSAGE)
    stack: str = Field(default="", max_length=MAX_STACK)
    app_version: str = Field(default="", max_length=MAX_SHORT)
    platform: str = Field(default="", max_length=MAX_SHORT)
    route: str = Field(default="", max_length=MAX_SHORT)
    fatal: bool = False

    @field_validator("message")
    @classmethod
    def message_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Messaggio vuoto")
        return value


@api_router.post("/client-errors")
@limiter.limit("10/minute")
async def report_client_error(request: Request, body: ClientErrorBody):
    """Un errore dell'app: si raggruppa con gli altri uguali e si riassume nel rapporto mensile."""
    await client_errors.record(
        db, message=body.message, stack=body.stack, app_version=body.app_version,
        platform=body.platform, route=body.route, fatal=body.fatal,
    )
    return {"ok": True}
