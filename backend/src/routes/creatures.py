"""Creature collection and equipping routes."""

from __future__ import annotations

from aws_lambda_powertools.event_handler import APIGatewayHttpResolver, Response

from auth import player_id
from domain import game_config as C
from domain import snapshot
from domain.time import iso, utc_now
from errors import GameError
from http_responses import json_response
from repo import dynamo


def register(app: APIGatewayHttpResolver) -> None:
    @app.get("/creatures")
    def list_creatures() -> Response:
        pid = player_id(app)
        snap = snapshot.build(dynamo.load_player(pid), now=utc_now())
        discovered = {item["creatureId"] for item in snap["creatures"]}
        catalog = [
            {
                "id": item["id"],
                "name": item["name"],
                "rarity": item["rarity"],
                "habitat": item["habitat"],
                "discovered": item["id"] in discovered,
                "hint": item["hint"],
            }
            for item in C.CREATURES
        ]
        return json_response(200, {"owned": snap["creatures"], "catalog": catalog})

    @app.post("/creatures/<creatureId>/equip")
    def equip(*, creatureId: str) -> Response:
        pid = player_id(app)
        creature_id = creatureId
        config = next((item for item in C.CREATURES if item["id"] == creature_id), None)
        if config is None:
            raise GameError(404, "NOT_FOUND", "That creature is not in the catalog.")
        if dynamo.get_item(pid, "PROFILE") is None:
            raise GameError(404, "PLAYER_NOT_FOUND", "Create your Guardian first.")
        if dynamo.get_item(pid, f"CREATURE#{creature_id}") is None:
            raise GameError(404, "NOT_FOUND", "Discover this companion before equipping it.")

        dynamo.equip_creature(pid, creature_id, iso(utc_now()))
        return json_response(
            200, {"snapshot": snapshot.build(dynamo.load_player(pid), now=utc_now())}
        )
