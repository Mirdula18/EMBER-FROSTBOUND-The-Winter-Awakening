import pytest

from errors import GameError
from validation import validate_activity, validate_create_player


def test_valid_create_player() -> None:
    result = validate_create_player(
        {"displayName": "Snow Ranger", "avatar": "guardian-2", "preferredActivities": ["walk", "hike"]}
    )
    assert result["displayName"] == "Snow Ranger"
    assert result["preferredActivities"] == ["walk", "hike"]


@pytest.mark.parametrize("name", ["a", "Name with ! symbol", "", "x" * 21])
def test_invalid_display_name(name: str) -> None:
    with pytest.raises(GameError) as exc:
        validate_create_player({"displayName": name, "avatar": "guardian-1"})
    assert exc.value.code == "VALIDATION_ERROR"


def test_invalid_avatar() -> None:
    with pytest.raises(GameError):
        validate_create_player({"displayName": "Guardian", "avatar": "unknown"})


def test_valid_activity() -> None:
    result = validate_activity(
        {
            "clientActivityId": "01JGX8Z5K9M3N7P2R4T6V8W0XY",
            "type": "walk",
            "durationMin": 20,
            "distanceKm": 2.5,
            "note": "Around the frozen lake",
        }
    )
    assert result["durationMin"] == 20
    assert result["note"] == "Around the frozen lake"


@pytest.mark.parametrize(
    "body",
    [
        {"clientActivityId": "bad", "type": "walk", "durationMin": 20},
        {"clientActivityId": "01JGX8Z5K9M3N7P2R4T6V8W0XY", "type": "fly", "durationMin": 20},
        {"clientActivityId": "01JGX8Z5K9M3N7P2R4T6V8W0XY", "type": "walk", "durationMin": 1},
        {"clientActivityId": "01JGX8Z5K9M3N7P2R4T6V8W0XY", "type": "walk", "durationMin": 20, "note": "x" * 200},
    ],
)
def test_invalid_activity(body: dict) -> None:
    with pytest.raises(GameError):
        validate_activity(body)
