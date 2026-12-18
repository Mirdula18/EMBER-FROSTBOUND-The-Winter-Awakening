"""Activity logging and history routes."""

from __future__ import annotations

from typing import Any

from aws_lambda_powertools.event_handler import APIGatewayHttpResolver, Response

from auth import player_id
from domain import game_config as C
from domain import snapshot
from domain.progression import level_for
from domain.rewards import activity_reward
from domain.time import iso, today_utc, utc_now
from errors import GameError
from http_responses import json_response
from repo import dynamo
from validation import validate_activity


def _activity_record(raw: dict[str, Any]) -> dict[str, Any]:
    return {
        "activityId": raw.get("activityId", ""),
        "activityType": raw.get("activityType", "walk"),
        "durationMin": int(raw.get("durationMin", 0)),
        "distanceKm": raw.get("distanceKm"),
        "note": raw.get("note"),
        "awardedXP": int(raw.get("awardedXP", 0)),
        "resources": raw.get("resources", {}),
        "capped": bool(raw.get("capped", False)),
        "createdAt": raw.get("createdAt", ""),
    }


def _reward_message(xp: int, resources: dict[str, int], capped: bool) -> str:
    if capped:
        return (
            "You've earned today's full reward — this activity is still recorded "
            "in your journal. Rest well, Guardian."
        )
    parts = [f"+{xp} XP"]
    labels = {"timber": "Timber", "crystal": "Frost Crystal", "warmstone": "Warmstone", "guildTokens": "Guild Tokens"}
    parts.extend(f"+{amount} {labels[name]}" for name, amount in resources.items())
    return " · ".join(parts) + " — the Frostwood trail is thawing!"


def register(app: APIGatewayHttpResolver) -> None:
    @app.post("/activities")
    def log_activity() -> Response:
        pid = player_id(app)
        body = validate_activity(app.current_event.json_body or {})
        existing = dynamo.get_activity_by_client_id(pid, body["clientActivityId"])
        if existing:
            snap = snapshot.build(dynamo.load_player(pid), now=utc_now())
            return json_response(
                200,
                {
                    "activity": _activity_record(existing),
                    "reward": {"xp": 0, "resources": {}, "bond": None, "capped": False, "message": "Already recorded — no extra reward this time."},
                    "levelUp": None,
                    "unlocks": [],
                    "duplicate": True,
                    "snapshot": snap,
                },
            )

        now_dt = utc_now()
        now = iso(now_dt)
        today = today_utc(now_dt)
        profile = dynamo.get_item(pid, "PROFILE")
        if profile is None:
            raise GameError(404, "PLAYER_NOT_FOUND", "Create your Guardian first.")
        state = dynamo.load_for_activity(pid, today, profile.get("equippedCreature"))
        if state.profile is None:
            raise GameError(404, "PLAYER_NOT_FOUND", "Create your Guardian first.")
        if int((state.daily or {}).get("activities", 0)) >= C.DAILY_ACTIVITY_CAP:
            raise GameError(
                429,
                "DAILY_LIMIT",
                "You've logged plenty today. Your journal is full until tomorrow — rest well!",
            )

        affinity = None
        if state.creature:
            creature_config = next(
                (item for item in C.CREATURES if item["id"] == state.creature["creatureId"]),
                None,
            )
            if creature_config:
                affinity = creature_config["affinity"]

        reward = activity_reward(
            body["type"],
            body["durationMin"],
            int((state.daily or {}).get("activityXP", 0)),
            affinity,
        )
        old_level = int(state.profile.get("level", 1))
        old_activity_count = int(state.profile.get("activityCount", 0))
        old_bond = int(state.creature.get("bondPoints", 0)) if state.creature else 0
        new_level = level_for(int(state.profile.get("totalXP", 0)) + reward.xp)
        new_bond = min(C.MAX_BOND, old_bond + reward.bond_points)
        activity_sk = f"ACTIVITY#{now}#{body['clientActivityId']}"

        for attempt in range(2):
            try:
                dynamo.commit_activity(
                    pid,
                    body,
                    reward,
                    state,
                    today=today,
                    now=now,
                    new_level=new_level,
                    new_bond=new_bond,
                    activity_sk=activity_sk,
                )
                break
            except dynamo.Duplicate:
                stored = dynamo.get_activity_by_client_id(pid, body["clientActivityId"]) or {}
                snap = snapshot.build(dynamo.load_player(pid), now=utc_now())
                return json_response(
                    200,
                    {
                        "activity": _activity_record(stored),
                        "reward": {"xp": 0, "resources": {}, "bond": None, "capped": False, "message": "Already recorded — no extra reward this time."},
                        "levelUp": None,
                        "unlocks": [],
                        "duplicate": True,
                        "snapshot": snap,
                    },
                )
            except dynamo.VersionConflict:
                if attempt == 1:
                    raise GameError(409, "CONFLICT_RETRY", "The village changed — please try again.")
                state = dynamo.load_for_activity(pid, today, state.profile.get("equippedCreature"))
                reward = activity_reward(
                    body["type"],
                    body["durationMin"],
                    int((state.daily or {}).get("activityXP", 0)),
                    affinity,
                )
                new_level = level_for(int(state.profile.get("totalXP", 0)) + reward.xp)

        snap = snapshot.build(dynamo.load_player(pid), now=utc_now())
        activity = {
            "activityId": body["clientActivityId"],
            "activityType": body["type"],
            "durationMin": body["durationMin"],
            "distanceKm": body.get("distanceKm"),
            "note": body.get("note"),
            "awardedXP": reward.xp,
            "resources": reward.resources,
            "capped": reward.capped,
            "createdAt": now,
        }
        unlocks = []
        if old_activity_count == 0:
            unlocks.append(
                {
                    "kind": "region",
                    "id": "frostwood",
                    "message": "Frostwood Forest is now open!",
                }
            )
        return json_response(
            201,
            {
                "activity": activity,
                "reward": {
                    "xp": reward.xp,
                    "resources": reward.resources,
                    "bond": {
                        "creatureId": state.creature["creatureId"],
                        "points": reward.bond_points,
                    }
                    if state.creature and reward.bond_points
                    else None,
                    "capped": reward.capped,
                    "message": _reward_message(reward.xp, reward.resources, reward.capped),
                },
                "levelUp": {"from": old_level, "to": new_level} if new_level > old_level else None,
                "unlocks": unlocks,
                "duplicate": False,
                "snapshot": snap,
            },
        )

    @app.get("/activities")
    def list_activities() -> Response:
        pid = player_id(app)
        raw_limit = (app.current_event.query_string_parameters or {}).get("limit", "20")
        try:
            limit = int(raw_limit)
        except (TypeError, ValueError) as exc:
            raise GameError(400, "VALIDATION_ERROR", "limit must be an integer.", {"field": "limit"}) from exc
        if limit < 1 or limit > 50:
            raise GameError(400, "VALIDATION_ERROR", "limit must be between 1 and 50.", {"field": "limit"})
        items = dynamo.load_recent_activities(pid, limit)
        return json_response(200, {"items": [_activity_record(item) for item in items]})
