"""Guardian profile routes."""

from __future__ import annotations

from aws_lambda_powertools.event_handler import APIGatewayHttpResolver, Response

from auth import player_id
from domain import snapshot
from domain.time import iso, utc_now
from errors import GameError
from http_responses import json_response
from repo import dynamo
from validation import validate_create_player


def register(app: APIGatewayHttpResolver) -> None:
    @app.post("/players")
    def create_player() -> Response:
        pid = player_id(app)
        body = validate_create_player(app.current_event.json_body or {})
        now = iso(utc_now())
        try:
            dynamo.create_player(pid, body, now)
        except dynamo.Duplicate as exc:
            raise GameError(409, "PLAYER_EXISTS", "A Guardian already exists for this account.") from exc
        except dynamo.ConditionalFailure as exc:
            raise GameError(409, "CONFLICT_RETRY", "Please try again.") from exc

        snap = snapshot.build(dynamo.load_player(pid), now=utc_now())
        return json_response(201, {"snapshot": snap})

    @app.get("/players/me")
    def get_me() -> Response:
        pid = player_id(app)
        now = utc_now()
        items = dynamo.load_player(pid)
        if not any(item.get("SK") == "PROFILE" for item in items):
            raise GameError(404, "PLAYER_NOT_FOUND", "Create your Guardian first.")

        welcome_back = snapshot.is_returning(items, now)
        dynamo.update_last_seen(pid, iso(now))
        for item in items:
            if item.get("SK") == "PROFILE":
                item["lastSeenAt"] = iso(now)
        return json_response(200, {"snapshot": snapshot.build(items, now=now, welcome_back=welcome_back)})
