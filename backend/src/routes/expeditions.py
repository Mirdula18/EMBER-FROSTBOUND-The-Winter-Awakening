"""Expedition start/complete routes. The client sends run stats; the server scores."""

from __future__ import annotations

from typing import Any

from aws_lambda_powertools.event_handler import APIGatewayHttpResolver, Response

from auth import player_id
from domain import game_config as C
from domain import snapshot
from domain.ids import new_ulid
from domain.progression import level_for
from domain.rewards import mission_reward, mission_score
from domain.time import iso, parse_iso, today_utc, utc_now
from errors import GameError
from http_responses import json_response
from repo import dynamo
from validation import validate_complete_run

def _require_playable(mission_id: str) -> dict[str, Any]:
    mission = next((item for item in C.MISSIONS if item["id"] == mission_id), None)
    if mission is None or not mission["playable"]:
        raise GameError(403, "LOCKED", "That adventure is not available yet.")
    return mission


def _run_invalid(message: str = "This run is no longer valid. Start a new adventure.") -> GameError:
    return GameError(409, "RUN_INVALID", message)


def register(app: APIGatewayHttpResolver) -> None:
    @app.post("/expeditions/<missionId>/start")
    def start_run(*, missionId: str) -> Response:
        pid = player_id(app)
        mission_id = missionId
        mission_config = _require_playable(mission_id)

        items = dynamo.load_player(pid)
        snap = snapshot.build(items, now=utc_now())
        if not any(item.get("SK") == "PROFILE" for item in items):
            raise GameError(404, "PLAYER_NOT_FOUND", "Create your Guardian first.")
        region = next(
            item for item in snap["regions"] if item["regionId"] == mission_config["region"]
        )
        mission = next(
            item for item in snap["missions"] if item["missionId"] == mission_id
        )
        if region["status"] == "LOCKED" or mission["status"] == "LOCKED":
            raise GameError(
                403,
                "LOCKED",
                mission_config["unlock"]["label"] or "This adventure is not open yet.",
            )

        now_dt = utc_now()
        now = iso(now_dt)
        run_id = new_ulid()
        dynamo.start_run(pid, run_id, mission_id, now)
        return json_response(
            201,
            {
                "runId": run_id,
                "startedAt": now,
                "level": mission_config["level"],
            },
        )

    @app.post("/expeditions/<missionId>/complete")
    def complete_run(*, missionId: str) -> Response:
        pid = player_id(app)
        mission_id = missionId
        mission_config = _require_playable(mission_id)
        body = validate_complete_run(app.current_event.json_body or {})

        now_dt = utc_now()
        now = iso(now_dt)
        today = today_utc(now_dt)
        run = dynamo.get_run(pid, body["runId"])
        if run is None or run.get("missionId") != mission_id:
            raise _run_invalid("We couldn't find this run. Start a new adventure.")
        status = run.get("status")
        if status == "CLAIMED":
            raise GameError(409, "ALREADY_CLAIMED", "This run has already been claimed.")
        if status != "STARTED":
            raise _run_invalid()

        seconds = max(0, int((now_dt - parse_iso(run["startedAt"])).total_seconds()))
        if seconds < C.RUN_MIN_SECONDS or seconds > C.RUN_MAX_SECONDS:
            raise _run_invalid(
                "That run finished outside the allowed window. Start a new adventure."
            )

        if not body["completed"]:
            try:
                dynamo.abandon_run(pid, body["runId"], mission_id, now)
            except dynamo.RunClaimed as exc:
                raise GameError(
                    409, "ALREADY_CLAIMED", "This run has already been claimed."
                ) from exc
            return json_response(
                200,
                {
                    "result": {
                        "completed": False,
                        "score": 0,
                        "firstClear": False,
                        "newBest": False,
                        "seconds": seconds,
                    },
                    "reward": {"xp": 0, "resources": {}},
                    "discoveredCreature": None,
                    "levelUp": None,
                    "snapshot": snapshot.build(dynamo.load_player(pid), now=now_dt),
                },
            )

        mission_raw = dynamo.get_item(pid, f"MISSION#{mission_id}") or {}
        daily = dynamo.get_item(pid, f"DAILY#{today}")
        creature_id = mission_config.get("creature")

        def current_state() -> tuple[bool, dict[str, Any], int, int, int, int, dict[str, int]]:
            mission_item = dynamo.get_item(pid, f"MISSION#{mission_id}") or {}
            profile_item = dynamo.get_item(pid, "PROFILE") or {}
            creature_item = (
                dynamo.get_item(pid, f"CREATURE#{creature_id}") if creature_id else None
            )
            today_item = dynamo.get_item(pid, f"DAILY#{today}") or {}
            repeats_by_mission = {
                str(name): int(value)
                for name, value in (today_item.get("missionRewardedRepeatsById") or {}).items()
            }
            if "rescue-trail" not in repeats_by_mission and "missionRewardedRepeats" in today_item:
                repeats_by_mission["rescue-trail"] = int(today_item["missionRewardedRepeats"])
            clears = int(mission_item.get("clears", 0))
            first_clear = clears == 0 and (creature_item is None if creature_id else True)
            repeats_left = max(
                0,
                C.MISSION_REPEAT_REWARDS_PER_DAY - int(repeats_by_mission.get(mission_id, 0)),
            )
            return (
                first_clear,
                mission_item,
                clears,
                int(mission_item.get("bestScore", 0)),
                repeats_left,
                int(profile_item.get("totalXP", 0)),
                repeats_by_mission,
            )

        (
            first_clear,
            mission_raw,
            clears,
            best_score,
            repeats_left,
            total_xp,
            repeats_by_mission,
        ) = current_state()
        profile = dynamo.get_item(pid, "PROFILE") or {}
        if not profile:
            raise GameError(404, "PLAYER_NOT_FOUND", "Create your Guardian first.")

        score = mission_score(
            body["crystalsCollected"], body["suppliesCollected"], seconds, mission_id
        )

        for attempt in range(2):
            (
                first_clear,
                mission_raw,
                clears,
                best_score,
                repeats_left,
                total_xp,
                repeats_by_mission,
            ) = current_state()
            new_best = score > best_score
            old_level = level_for(total_xp)
            reward = mission_reward(
                first_clear, body["crystalsCollected"], repeats_left, mission_id
            )
            auto_equip = bool(
                first_clear and creature_id and not profile.get("equippedCreature")
            )
            new_level = level_for(total_xp + reward["xp"])
            increment_repeat = bool(not first_clear and reward["xp"] > 0)
            updated_repeats = dict(repeats_by_mission)
            if increment_repeat:
                updated_repeats[mission_id] = updated_repeats.get(mission_id, 0) + 1
            try:
                dynamo.commit_run_completion(
                    pid,
                    body["runId"],
                    mission_id,
                    now=now,
                    score=score,
                    seconds=seconds,
                    stats=body,
                    mission_exists=bool(mission_raw),
                    clears=clears,
                    best_score=max(best_score, score),
                    first_clear=first_clear,
                    reward_xp=reward["xp"],
                    reward_resources=reward["resources"],
                    new_level=new_level,
                    discovered_creature=creature_id if first_clear else None,
                    auto_equip_creature=auto_equip,
                    increment_repeat=increment_repeat,
                    updated_repeats_by_mission=updated_repeats,
                    daily=daily,
                    today=today,
                )
                break
            except dynamo.RunClaimed as exc:
                raise GameError(
                    409, "ALREADY_CLAIMED", "This run has already been claimed."
                ) from exc
            except (dynamo.VersionConflict, dynamo.ConditionalFailure):
                if attempt == 1:
                    raise GameError(
                        409,
                        "CONFLICT_RETRY",
                        "The village changed while you were away. Try claiming again.",
                    )
                daily = dynamo.get_item(pid, f"DAILY#{today}")
                profile = dynamo.get_item(pid, "PROFILE") or {}
                continue
        else:  # pragma: no cover - loop always breaks or raises
            raise GameError(409, "CONFLICT_RETRY", "Please try again.")

        discovered = None
        if first_clear and creature_id:
            creature_config = next(
                item for item in C.CREATURES if item["id"] == creature_id
            )
            discovered = {"creatureId": creature_id, "name": creature_config["name"]}
        return json_response(
            200,
            {
                "result": {
                    "completed": True,
                    "score": score,
                    "firstClear": first_clear,
                    "newBest": new_best,
                    "seconds": seconds,
                },
                "reward": {"xp": reward["xp"], "resources": reward["resources"]},
                "discoveredCreature": discovered,
                "levelUp": {"from": old_level, "to": new_level}
                if new_level > old_level
                else None,
                "snapshot": snapshot.build(dynamo.load_player(pid), now=now_dt),
            },
        )
