"""Public health and game-catalog routes."""

from __future__ import annotations

import json
import os

from aws_lambda_powertools.event_handler import (
    APIGatewayHttpResolver,
    Response,
    content_types,
)

from domain import game_config


def register(app: APIGatewayHttpResolver) -> None:
    @app.get("/health")
    def health() -> Response:
        return Response(
            status_code=200,
            content_type=content_types.APPLICATION_JSON,
            body=json.dumps({"ok": True, "stage": os.getenv("STAGE", "dev")}),
        )

    @app.get("/config")
    def config() -> Response:
        return Response(
            status_code=200,
            content_type=content_types.APPLICATION_JSON,
            body=json.dumps(game_config.public_config()),
        )
