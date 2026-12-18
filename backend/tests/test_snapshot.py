from datetime import UTC, datetime

from domain.snapshot import build, is_returning
from domain.time import iso


def _profile(**overrides):
    item = {
        "SK": "PROFILE",
        "displayName": "Astra",
        "avatar": "guardian-1",
        "preferredActivities": ["walk"],
        "totalXP": 60,
        "activityCount": 1,
        "attributes": {
            "exploration": 20,
            "agility": 0,
            "traversal": 0,
            "construction": 0,
            "bonding": 0,
        },
        "equippedCreature": None,
        "createdAt": iso(datetime(2026, 12, 1, tzinfo=UTC)),
        "lastSeenAt": iso(datetime(2026, 12, 18, tzinfo=UTC)),
    }
    item.update(overrides)
    return item


def _inventory(**overrides):
    return {
        "SK": "INVENTORY",
        "timber": 6,
        "crystal": 0,
        "warmstone": 0,
        "guildTokens": 0,
        **overrides,
    }


NOW = datetime(2026, 12, 18, 12, tzinfo=UTC)


def test_new_player_snapshot() -> None:
    snap = build([_profile(activityCount=0, totalXP=0), _inventory(timber=4)], now=NOW)
    assert snap["profile"]["level"] == 1
    assert snap["profile"]["xpIntoLevel"] == 0
    assert snap["inventory"]["timber"] == 4
    assert snap["today"] == {
        "date": "2026-12-18",
        "activityXP": 0,
        "activityXPCap": 300,
        "activities": 0,
        "activitiesCap": 10,
    }
    assert any(item["id"] == "first-steps" and not item["unlocked"] for item in snap["achievements"])


def test_first_activity_unlocks_frostwood() -> None:
    snap = build([_profile(), _inventory()], now=NOW)
    frostwood = next(item for item in snap["regions"] if item["regionId"] == "frostwood")
    assert frostwood["status"] == "AVAILABLE"
    mission = next(item for item in snap["missions"] if item["missionId"] == "rescue-trail")
    assert mission["status"] == "AVAILABLE"


def test_sleigh_rush_stays_locked_until_first_rescue_clear() -> None:
    snap = build([_profile(), _inventory()], now=NOW)
    mission = next(item for item in snap["missions"] if item["missionId"] == "sleigh-rush")
    assert mission["status"] == "LOCKED"
    region = next(item for item in snap["regions"] if item["regionId"] == "blizzard-peaks")
    assert region["lockedReason"] == "Clear the Rescue Trail to open Blizzard Peaks."


def test_first_rescue_clear_unlocks_sleigh_rush() -> None:
    items = [
        _profile(),
        _inventory(),
        {
            "SK": "MISSION#rescue-trail",
            "type": "MISSION",
            "missionId": "rescue-trail",
            "clears": 1,
            "bestScore": 0,
        },
    ]
    snap = build(items, now=NOW)
    mission = next(item for item in snap["missions"] if item["missionId"] == "sleigh-rush")
    assert mission["status"] == "AVAILABLE"
    region = next(item for item in snap["regions"] if item["regionId"] == "blizzard-peaks")
    assert region["status"] == "AVAILABLE"


def test_cabin_can_be_restored_with_six_timber() -> None:
    snap = build([_profile(), _inventory()], now=NOW)
    cabin = next(item for item in snap["structures"] if item["structureId"] == "cabin")
    assert cabin["stage"] == 0
    assert cabin["canAfford"] is True
    assert cabin["nextCost"] == {"timber": 6}


def test_sanctuary_locked_without_snowfox() -> None:
    snap = build([_profile(), _inventory()], now=NOW)
    sanctuary = next(item for item in snap["structures"] if item["structureId"] == "sanctuary")
    assert sanctuary["locked"] is True
    assert sanctuary["canAfford"] is False


def test_discovered_creature_unlocks_sanctuary() -> None:
    items = [
        _profile(),
        _inventory(crystal=4, timber=6),
        {
            "SK": "CREATURE#snowfox",
            "creatureId": "snowfox",
            "bondPoints": 25,
            "discoveredAt": iso(NOW),
        },
    ]
    snap = build(items, now=NOW)
    sanctuary = next(item for item in snap["structures"] if item["structureId"] == "sanctuary")
    assert sanctuary["locked"] is False
    assert sanctuary["canAfford"] is True
    creature = snap["creatures"][0]
    assert creature["bondTier"] == "Curious"


def test_is_returning_after_48_hours() -> None:
    items = [_profile(lastSeenAt=iso(datetime(2026, 12, 15, tzinfo=UTC)))]
    assert is_returning(items, NOW) is True
    assert is_returning([_profile()], NOW) is False
