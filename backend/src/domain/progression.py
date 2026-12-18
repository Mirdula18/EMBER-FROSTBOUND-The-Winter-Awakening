"""Level and bond math. Pure functions."""

from __future__ import annotations

from . import game_config as C


def xp_required(level: int) -> int:
    return 25 * (level - 1) * (level + 2)


def level_for(total_xp: int, max_level: int = C.MAX_LEVEL) -> int:
    level = 1
    while level < max_level and total_xp >= C.LEVELS[level]:
        level += 1
    return level


def bond_tier(points: int) -> str:
    tier = C.BOND_TIERS[0]["tier"]
    for entry in C.BOND_TIERS:
        if points >= entry["min"]:
            tier = entry["tier"]
        else:
            break
    return tier


def xp_progress(total_xp: int) -> dict[str, int]:
    level = level_for(total_xp)
    floor_xp = C.LEVELS[level - 1]
    xp_into_level = total_xp - floor_xp

    if level >= C.MAX_LEVEL:
        xp_for_next_level = 0
    else:
        xp_for_next_level = C.LEVELS[level] - floor_xp

    return {
        "level": level,
        "xpIntoLevel": xp_into_level,
        "xpForNextLevel": xp_for_next_level,
    }
