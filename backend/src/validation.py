"""Small hand-written validators. No pydantic (native wheels break Lambda builds)."""

from __future__ import annotations

import re
from typing import Any

from domain import game_config as C
from errors import GameError

ULID_PATTERN = re.compile(r"^[0-9A-HJKMNP-TV-Z]{26}$")
DISPLAY_NAME_PATTERN = re.compile(r"^[A-Za-z0-9 _-]{2,20}$")
CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def validation_error(field: str, message: str) -> GameError:
    return GameError(400, "VALIDATION_ERROR", message, {"field": field})


def require_int(body: dict[str, Any], field: str, minimum: int, maximum: int) -> int:
    value = body.get(field)
    if isinstance(value, bool) or not isinstance(value, int):
        raise validation_error(field, f"{field} must be an integer.")
    if value < minimum or value > maximum:
        raise validation_error(field, f"{field} must be between {minimum} and {maximum}.")
    return value


def optional_float(
    body: dict[str, Any], field: str, minimum: float, maximum: float
) -> float | None:
    if field not in body or body[field] is None:
        return None
    value = body[field]
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise validation_error(field, f"{field} must be a number.")
    if value < minimum or value > maximum:
        raise validation_error(field, f"{field} must be between {minimum} and {maximum}.")
    return float(value)


def optional_str(body: dict[str, Any], field: str, maximum: int) -> str | None:
    if field not in body or body[field] is None:
        return None
    value = body[field]
    if not isinstance(value, str):
        raise validation_error(field, f"{field} must be text.")
    value = CONTROL_CHARS.sub("", value).strip()
    if len(value) > maximum:
        raise validation_error(field, f"{field} must be {maximum} characters or fewer.")
    return value or None


def require_enum(body: dict[str, Any], field: str, allowed: list[str]) -> str:
    value = body.get(field)
    if not isinstance(value, str) or value not in allowed:
        raise validation_error(field, f"{field} must be one of: {', '.join(allowed)}.")
    return value


def require_bool(body: dict[str, Any], field: str) -> bool:
    value = body.get(field)
    if not isinstance(value, bool):
        raise validation_error(field, f"{field} must be true or false.")
    return value


def require_ulid(body: dict[str, Any], field: str) -> str:
    value = body.get(field)
    if not isinstance(value, str) or not ULID_PATTERN.fullmatch(value):
        raise validation_error(field, f"{field} must be a 26-character ULID.")
    return value


def display_name(body: dict[str, Any]) -> str:
    value = body.get("displayName")
    if not isinstance(value, str) or not DISPLAY_NAME_PATTERN.fullmatch(value):
        raise validation_error(
            "displayName",
            "Display name must be 2–20 letters, digits, spaces, hyphens, or underscores.",
        )
    return value


def validate_create_player(body: dict[str, Any]) -> dict[str, Any]:
    name = display_name(body)
    avatar = require_enum(body, "avatar", C.AVATARS)
    preferred = body.get("preferredActivities", [])
    allowed = [item["id"] for item in C.ACTIVITY_TYPES]
    if not isinstance(preferred, list) or len(preferred) > len(allowed):
        raise validation_error("preferredActivities", "Choose up to six activity types.")
    if any(not isinstance(item, str) or item not in allowed for item in preferred):
        raise validation_error("preferredActivities", "Unknown activity type.")
    return {
        "displayName": name,
        "avatar": avatar,
        "preferredActivities": preferred,
    }


def validate_activity(body: dict[str, Any]) -> dict[str, Any]:
    activity_type = require_enum(body, "type", [item["id"] for item in C.ACTIVITY_TYPES])
    return {
        "clientActivityId": require_ulid(body, "clientActivityId"),
        "type": activity_type,
        "durationMin": require_int(body, "durationMin", C.MIN_DURATION, C.MAX_DURATION),
        "distanceKm": optional_float(body, "distanceKm", 0, C.MAX_DISTANCE_KM),
        "note": optional_str(body, "note", C.MAX_NOTE_LENGTH),
    }


def validate_complete_run(body: dict[str, Any]) -> dict[str, Any]:
    """Validate the client's claimed run stats. Rewards are never taken from this body."""
    return {
        "runId": require_ulid(body, "runId"),
        "completed": require_bool(body, "completed"),
        "crystalsCollected": require_int(body, "crystalsCollected", 0, C.MAX_CRYSTALS),
        "suppliesCollected": require_int(body, "suppliesCollected", 0, C.MAX_SUPPLIES),
        "checkpointsReached": require_int(body, "checkpointsReached", 0, C.MAX_CHECKPOINTS),
        "clientTimeMs": require_int(
            body, "clientTimeMs", 0, C.RUN_MAX_SECONDS * 1000 + 60_000
        ),
    }


def validate_restore(body: dict[str, Any]) -> int:
    return require_int(body, "expectedStage", 0, 2)
