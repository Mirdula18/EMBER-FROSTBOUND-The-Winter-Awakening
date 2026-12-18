"""Player identity comes only from the JWT sub claim."""

from __future__ import annotations

from aws_lambda_powertools.event_handler import APIGatewayHttpResolver

from errors import GameError


def player_id(app: APIGatewayHttpResolver) -> str:
    claims = app.current_event.request_context.authorizer.jwt_claim
    sub = claims.get("sub") if claims else None
    if not sub:
        raise GameError(401, "UNAUTHORIZED", "Please sign in again.")
    return sub
