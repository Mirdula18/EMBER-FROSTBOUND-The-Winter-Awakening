"""Settlement restoration route — conditional, idempotent stage changes."""

from __future__ import annotations

from aws_lambda_powertools.event_handler import APIGatewayHttpResolver, Response

from auth import player_id
from domain import game_config as C
from domain import snapshot
from domain.time import iso, utc_now
from errors import GameError
from http_responses import json_response
from repo import dynamo
from validation import validate_restore


def register(app: APIGatewayHttpResolver) -> None:
    @app.post("/structures/<structureId>/restore")
    def restore(*, structureId: str) -> Response:
        pid = player_id(app)
        structure_id = structureId
        config = next((item for item in C.STRUCTURES if item["id"] == structure_id), None)
        if config is None:
            raise GameError(404, "NOT_FOUND", "That structure is not in the village.")

        expected_stage = validate_restore(app.current_event.json_body or {})
        items = dynamo.load_player(pid)
        if not any(item.get("SK") == "PROFILE" for item in items):
            raise GameError(404, "PLAYER_NOT_FOUND", "Create your Guardian first.")
        now_dt = utc_now()
        snap = snapshot.build(items, now=now_dt)
        state = next(
            item for item in snap["structures"] if item["structureId"] == structure_id
        )

        if state["stage"] >= state["maxStage"]:
            raise GameError(400, "VALIDATION_ERROR", "This structure is fully restored.")
        if state["locked"]:
            raise GameError(
                403,
                "LOCKED",
                state["lockedReason"] or "This structure is not ready yet.",
            )
        if state["stage"] != expected_stage:
            raise GameError(
                409,
                "STAGE_CONFLICT",
                "The village changed in another tab. Refresh and try again.",
            )

        cost = state["nextCost"] or {}
        missing = {
            name: amount - snap["inventory"].get(name, 0)
            for name, amount in cost.items()
            if amount > snap["inventory"].get(name, 0)
        }
        if missing:
            raise GameError(
                409,
                "INSUFFICIENT_RESOURCES",
                "You need more supplies before this restoration can begin.",
                {"missing": missing},
            )

        next_stage = int(state["stage"]) + 1
        discovered_creature = (
            "frost-owl"
            if structure_id == "sanctuary"
            and next_stage == 1
            and "frost-owl" not in {item["creatureId"] for item in snap["creatures"]}
            else None
        )
        profile_raw = next(item for item in items if item.get("SK") == "PROFILE")
        auto_equip = bool(discovered_creature and not profile_raw.get("equippedCreature"))

        try:
            dynamo.restore_structure(
                pid,
                structure_id,
                expected_stage,
                next_stage,
                cost,
                now=iso(now_dt),
                discovered_creature=discovered_creature,
                auto_equip=auto_equip,
            )
        except dynamo.InsufficientResources as exc:
            raise GameError(
                409,
                "INSUFFICIENT_RESOURCES",
                "You need more supplies before this restoration can begin.",
                {"missing": missing},
            ) from exc
        except dynamo.StageConflict as exc:
            raise GameError(
                409,
                "STAGE_CONFLICT",
                "The village changed in another tab. Refresh and try again.",
            ) from exc
        except dynamo.ConditionalFailure as exc:
            raise GameError(
                409, "CONFLICT_RETRY", "The village changed — please try again."
            ) from exc

        result_snapshot = snapshot.build(dynamo.load_player(pid), now=utc_now())
        return json_response(
            200,
            {
                "structure": {
                    "structureId": structure_id,
                    "from": expected_stage,
                    "to": next_stage,
                    "stageName": config["stages"][next_stage],
                },
                "spent": cost,
                "discoveredCreature": (
                    {
                        "creatureId": discovered_creature,
                        "name": next(
                            item["name"]
                            for item in C.CREATURES
                            if item["id"] == discovered_creature
                        ),
                    }
                    if discovered_creature
                    else None
                ),
                "message": config["messages"][next_stage - 1],
                "snapshot": result_snapshot,
            },
        )
