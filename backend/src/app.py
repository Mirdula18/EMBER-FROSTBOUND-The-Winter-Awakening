"""Lambda entry point and internal router."""

from __future__ import annotations

import json

from aws_lambda_powertools import Logger, Metrics
from aws_lambda_powertools.event_handler import (
    APIGatewayHttpResolver,
    Response,
    content_types,
)
from aws_lambda_powertools.logging import correlation_paths

from errors import GameError

logger = Logger()
metrics = Metrics()
app = APIGatewayHttpResolver()

from routes import (  # noqa: E402 — route modules need the app instance above
    activities,
    creatures,
    expeditions,
    health_config,
    players,
    structures,
    world,
)

health_config.register(app)
players.register(app)
activities.register(app)
world.register(app)
expeditions.register(app)
creatures.register(app)
structures.register(app)


@app.exception_handler(GameError)
def handle_game_error(ex: GameError) -> Response:
    logger.info("game_error", extra={"code": ex.code, "status": ex.status})
    return Response(
        status_code=ex.status,
        content_type=content_types.APPLICATION_JSON,
        body=json.dumps(
            {"error": {"code": ex.code, "message": ex.message, "details": ex.details}}
        ),
    )


@app.exception_handler(Exception)
def handle_unexpected(ex: Exception) -> Response:
    logger.exception("unhandled_error")
    return Response(
        status_code=500,
        content_type=content_types.APPLICATION_JSON,
        body=json.dumps(
            {
                "error": {
                    "code": "INTERNAL",
                    "message": "The blizzard interrupted us. Please try again.",
                }
            }
        ),
    )


@logger.inject_lambda_context(correlation_id_path=correlation_paths.API_GATEWAY_HTTP)
@metrics.log_metrics(capture_cold_start_metric=True)
def handler(event: dict, context: object) -> dict:
    return app.resolve(event, context)
