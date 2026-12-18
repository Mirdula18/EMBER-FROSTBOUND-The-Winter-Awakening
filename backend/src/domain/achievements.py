"""Achievements computed from player state, never stored."""

from __future__ import annotations

from typing import Any

from . import game_config as C


def compute_achievements(
    *,
    activity_count: int,
    mission_clears: int,
    creature_ids: set[str],
    structure_stages: dict[str, int],
    max_bond: int,
) -> list[dict[str, Any]]:
    conditions = {
        "first-steps": activity_count >= 1,
        "first-expedition": mission_clears >= 1,
        "new-friend": len(creature_ids) >= 1,
        "hearthkeeper": any(stage >= 1 for stage in structure_stages.values()),
        "warm-hearth": structure_stages.get("cabin", 0) >= 2,
        "kindred": max_bond >= 100,
    }

    return [
        {
            "id": item["id"],
            "name": item["name"],
            "unlocked": conditions[item["id"]],
        }
        for item in C.ACHIEVEMENTS
    ]
