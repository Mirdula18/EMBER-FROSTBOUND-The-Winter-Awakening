"""Pure reward math. No AWS, no I/O."""

from __future__ import annotations

from dataclasses import dataclass, field
from math import floor
from typing import Any

from . import game_config as C


@dataclass(frozen=True)
class ActivityReward:
    raw_xp: int
    xp: int
    resources: dict[str, int] = field(default_factory=dict)
    attribute: str = ""
    attribute_minutes: int = 0
    bond_points: int = 0
    capped: bool = False


def _resource_amount(rule: dict[str, Any], units: int) -> int:
    amount = floor(units * rule["multiplier"] / rule["divisor"])
    return max(rule["min"], amount)


def activity_reward(
    activity_type: str,
    duration_min: int,
    xp_today: int,
    equipped_affinity: list[str] | None,
) -> ActivityReward:
    rule = C.ACTIVITY_RULES[activity_type]
    minutes = min(duration_min, C.MAX_REWARD_MINUTES)
    units = max(1, floor(minutes / C.MINUTES_PER_UNIT))
    raw_xp = C.BASE_XP + C.XP_PER_MINUTE * minutes
    raw_resources = {
        resource_rule["resource"]: _resource_amount(resource_rule, units)
        for resource_rule in rule["resourceRules"]
    }

    remaining = max(0, C.DAILY_XP_CAP - xp_today)
    xp = min(raw_xp, remaining)
    ratio = xp / raw_xp if raw_xp else 0
    resources = {
        name: floored
        for name, amount in raw_resources.items()
        if (floored := floor(amount * ratio)) > 0
    }

    bond_points = 0
    if equipped_affinity is not None:
        bond_points = units * (
            C.BOND_AFFINITY_MULTIPLIER
            if activity_type in equipped_affinity
            else 1
        )

    return ActivityReward(
        raw_xp=raw_xp,
        xp=xp,
        resources=resources,
        attribute=rule["attribute"],
        attribute_minutes=duration_min,
        bond_points=bond_points,
        capped=xp < raw_xp,
    )


def mission_score(crystals: int, supplies: int, seconds: int, mission_id: str = "rescue-trail") -> int:
    score = C.MISSION_REWARDS.get(mission_id, C.MISSION_REWARDS["rescue-trail"])["score"]
    return (
        crystals * score["perCrystal"]
        + supplies * score["perSupply"]
        + max(0, score["parSeconds"] - seconds) * score["perSecondUnderPar"]
    )


def mission_reward(
    first_clear: bool,
    crystals: int,
    repeats_left_today: int,
    mission_id: str = "rescue-trail",
) -> dict[str, Any]:
    profile = C.MISSION_REWARDS.get(mission_id, C.MISSION_REWARDS["rescue-trail"])
    tier = profile["firstClear"] if first_clear else profile["repeat"]

    if not first_clear and repeats_left_today <= 0:
        return {"xp": 0, "resources": {}, "creature": None}

    crystal_amount = floor(crystals * tier["crystalMultiplier"] / tier["crystalDivisor"])
    resources: dict[str, int] = dict(tier["resources"])
    if crystal_amount > 0:
        resources["crystal"] = crystal_amount

    return {
        "xp": tier["xp"],
        "resources": resources,
        "creature": tier.get("creature") if first_clear else None,
    }
