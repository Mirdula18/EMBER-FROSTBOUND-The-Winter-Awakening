"""Convenience alias for world state from the snapshot."""

from __future__ import annotations

from aws_lambda_powertools.event_handler import APIGatewayHttpResolver, Response

from auth import player_id
from domain import snapshot
from domain.time import utc_now
from errors import GameError
from http_responses import json_response
from repo import dynamo


def register(app: APIGatewayHttpResolver) -> None:
    @app.get("/world")
    def world() -> Response:
        snap = snapshot.build(dynamo.load_player(player_id(app)), now=utc_now())
        if snap["profile"]["displayName"] == "Guardian" and snap["profile"]["activityCount"] == 0:
            raise GameError(404, "PLAYER_NOT_FOUND", "Create your Guardian first.")
        return json_response(
            200,
            {
                "regions": snap["regions"],
                "structures": snap["structures"],
                "missions": snap["missions"],
            },
        )
