"""Build the full PlayerSnapshot from raw DynamoDB items. Pure function."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

from . import game_config as C
from .achievements import compute_achievements
from .progression import bond_tier, level_for, xp_progress
from .time import iso, parse_iso, today_utc


def _item_by_skill(items: list[dict[str, Any]], sk: str) -> dict[str, Any] | None:
    return next((item for item in items if item.get("SK") == sk), None)


def _prefixed(items: list[dict[str, Any]], prefix: str) -> list[dict[str, Any]]:
    return [item for item in items if str(item.get("SK", "")).startswith(prefix)]


def _structure_state(
    config: dict[str, Any],
    raw: dict[str, Any] | None,
    inventory: dict[str, int],
    all_stages: dict[str, int],
    creature_ids: set[str],
) -> dict[str, Any]:
    stage = int(raw.get("stage", 0)) if raw else 0
    costs = config["costs"]
    next_cost = costs[stage] if stage < len(costs) else None
    can_afford = bool(next_cost) and all(
        inventory.get(name, 0) >= amount for name, amount in next_cost.items()
    )

    locked = False
    locked_reason: str | None = None
    prerequisite = config["prerequisite"]
    if prerequisite:
        if prerequisite["kind"] == "structure":
            satisfied = all_stages.get(prerequisite["id"], 0) >= prerequisite["stage"]
        else:
            satisfied = prerequisite["id"] in creature_ids
        if not satisfied:
            locked = True
            locked_reason = prerequisite["label"]

    return {
        "structureId": config["id"],
        "stage": stage,
        "stageName": config["stages"][stage],
        "maxStage": 2,
        "nextCost": next_cost,
        "canAfford": bool(can_afford and not locked),
        "locked": locked,
        "lockedReason": locked_reason,
    }


def _next_goal(
    *,
    activity_count: int,
    mission_clears: dict[str, int],
    inventory: dict[str, int],
    structures: list[dict[str, Any]],
) -> str:
    if activity_count == 0:
        return "Log any activity to thaw the Frostwood trail."
    if mission_clears.get("rescue-trail", 0) == 0:
        return "A creature is stranded on the Frozen North trail. Ready to help?"

    by_id = {item["structureId"]: item for item in structures}
    cabin = by_id["cabin"]
    if cabin["stage"] == 0:
        if cabin["canAfford"]:
            return "You have enough timber to repair the cabin!"
        missing = max(0, (cabin["nextCost"] or {}).get("timber", 0) - inventory.get("timber", 0))
        return f"Gather {missing} more timber to repair the cabin."

    if mission_clears.get("sleigh-rush", 0) == 0:
        return "The Blizzard Peaks supply pass is open. Ride Sleigh Rush to carry supplies home."
    if mission_clears.get("workshop-siege", 0) == 0:
        return "Rogue toys are rattling the workshop. Defend it to keep Emberforge safe."
    if mission_clears.get("lost-dispatch", 0) == 0:
        return "A frozen signal is flickering in Emberforge. Solve the Lost Dispatch."
    if mission_clears.get("gift-frenzy", 0) == 0:
        return "The festival sleigh is almost ready. Help in the Gift Factory Frenzy."

    for structure in structures:
        if structure["stage"] >= 2 or structure["locked"]:
            continue
        name = next(item["name"] for item in C.STRUCTURES if item["id"] == structure["structureId"])
        cost = structure["nextCost"] or {}
        if structure["canAfford"]:
            return f"You have enough resources to restore the {name}!"
        missing_parts = [
            f"{amount - inventory.get(resource, 0)} {resource}"
            for resource, amount in cost.items()
            if amount > inventory.get(resource, 0)
        ]
        if missing_parts:
            return f"Gather {', '.join(missing_parts)} more for the {name}."
    return "Emberforge is alive again. More of the kingdom awakens soon."


def is_returning(items: list[dict[str, Any]], now: datetime) -> bool:
    profile = _item_by_skill(items, "PROFILE")
    if not profile or not profile.get("lastSeenAt"):
        return False
    return now - parse_iso(profile["lastSeenAt"]) > timedelta(hours=48)


def build(
    items: list[dict[str, Any]],
    *,
    now: datetime,
    welcome_back: bool = False,
) -> dict[str, Any]:
    profile_raw = _item_by_skill(items, "PROFILE") or {}
    inventory_raw = _item_by_skill(items, "INVENTORY") or {}
    daily_raw = _item_by_skill(items, f"DAILY#{today_utc(now)}") or {}

    total_xp = int(profile_raw.get("totalXP", 0))
    progress = xp_progress(total_xp)
    attributes_raw = profile_raw.get("attributes", {})
    attributes = {
        name: int(attributes_raw.get(name, 0))
        for name in ("exploration", "agility", "traversal", "construction", "bonding")
    }
    inventory = {
        name: int(inventory_raw.get(name, C.STARTER_INVENTORY[name]))
        for name in C.STARTER_INVENTORY
    }

    creature_items = _prefixed(items, "CREATURE#")
    creatures = []
    for raw in creature_items:
        points = int(raw.get("bondPoints", 0))
        creatures.append(
            {
                "creatureId": raw["creatureId"],
                "discoveredAt": raw.get("discoveredAt", iso(now)),
                "bondPoints": points,
                "bondTier": bond_tier(points),
            }
        )
    creature_ids = {item["creatureId"] for item in creatures}

    structure_items = {
        item["structureId"]: item for item in _prefixed(items, "STRUCTURE#")
    }
    all_stages = {
        name: int(raw.get("stage", 0)) for name, raw in structure_items.items()
    }
    structures = [
        _structure_state(config, structure_items.get(config["id"]), inventory, all_stages, creature_ids)
        for config in C.STRUCTURES
    ]

    mission_items = {
        item.get("missionId", ""): item for item in _prefixed(items, "MISSION#")
    }
    mission = mission_items.get("rescue-trail", {})
    clears = int(mission.get("clears", 0))
    activity_count = int(profile_raw.get("activityCount", 0))
    legacy_repeats = int(daily_raw.get("missionRewardedRepeats", 0))
    repeats_by_mission = daily_raw.get("missionRewardedRepeatsById") or {}

    def unlocked(config: dict[str, Any]) -> bool:
        rule = config["unlock"]
        if rule["kind"] == "activity":
            return activity_count >= int(rule["count"])
        return int(mission_items.get(rule["id"], {}).get("clears", 0)) >= int(rule["clears"])

    missions = []
    for config in C.MISSIONS:
        mission_id = config["id"]
        raw = mission_items.get(mission_id, {})
        mission_clears = int(raw.get("clears", 0))
        if not config["playable"]:
            status = "COMING_SOON"
        elif mission_clears > 0:
            status = "COMPLETED"
        elif unlocked(config):
            status = "AVAILABLE"
        else:
            status = "LOCKED"
        used = int(
            repeats_by_mission.get(mission_id, legacy_repeats if mission_id == "rescue-trail" else 0)
        )
        missions.append(
            {
                "missionId": mission_id,
                "status": status,
                "clears": mission_clears,
                "bestScore": int(raw.get("bestScore", 0)),
                "rewardedRepeatsLeftToday": max(
                    0, C.MISSION_REPEAT_REWARDS_PER_DAY - used
                ) if config["playable"] else 0,
            }
        )

    missions_by_region: dict[str, list[dict[str, Any]]] = {}
    for config in C.MISSIONS:
        missions_by_region.setdefault(config["region"], []).append(config)
    state_by_mission = {item["missionId"]: item for item in missions}
    regions = []
    for config in C.REGIONS:
        region_missions = missions_by_region.get(config["id"], [])
        # DECISION: a region opens when any mission in it opens, so later missions cannot lock earlier ones.
        if region_missions and all(
            state_by_mission[item["id"]]["status"] == "LOCKED" for item in region_missions
        ):
            status = "LOCKED"
            reason = region_missions[0]["unlock"]["label"]
        elif region_missions or not config["comingSoon"]:
            status, reason = "AVAILABLE", None
        else:
            status, reason = "COMING_SOON", None
        regions.append(
            {
                "regionId": config["id"],
                "status": status,
                "lockedReason": reason,
            }
        )

    achievements = compute_achievements(
        activity_count=int(profile_raw.get("activityCount", 0)),
        mission_clears=clears,
        creature_ids=creature_ids,
        structure_stages=all_stages,
        max_bond=max((item["bondPoints"] for item in creatures), default=0),
    )

    activity_count = int(profile_raw.get("activityCount", 0))
    profile = {
        "displayName": profile_raw.get("displayName", "Guardian"),
        "avatar": profile_raw.get("avatar", C.AVATARS[0]),
        "preferredActivities": profile_raw.get("preferredActivities", []),
        "level": level_for(total_xp),
        "totalXP": total_xp,
        "xpIntoLevel": progress["xpIntoLevel"],
        "xpForNextLevel": progress["xpForNextLevel"],
        "attributes": attributes,
        "activityCount": activity_count,
        "equippedCreature": profile_raw.get("equippedCreature"),
        "createdAt": profile_raw.get("createdAt", iso(now)),
        "lastSeenAt": profile_raw.get("lastSeenAt", iso(now)),
    }

    mission_clears = {item["missionId"]: int(item["clears"]) for item in missions}
    return {
        "profile": profile,
        "inventory": inventory,
        "creatures": creatures,
        "structures": structures,
        "missions": missions,
        "regions": regions,
        "achievements": achievements,
        "today": {
            "date": today_utc(now),
            "activityXP": int(daily_raw.get("activityXP", 0)),
            "activityXPCap": C.DAILY_XP_CAP,
            "activities": int(daily_raw.get("activities", 0)),
            "activitiesCap": C.DAILY_ACTIVITY_CAP,
        },
        "nextGoal": _next_goal(
            activity_count=activity_count,
            mission_clears=mission_clears,
            inventory=inventory,
            structures=structures,
        ),
        "welcomeBack": welcome_back,
    }
