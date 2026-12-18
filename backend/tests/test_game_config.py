from domain import game_config


def test_public_config_has_expected_sections() -> None:
    config = game_config.public_config()
    assert config["version"] == "2026-12-19"
    assert len(config["activityTypes"]) == 6
    assert len(config["structures"]) == 3
    assert len(config["creatures"]) == 2
    assert len(config["missions"]) == 5
    assert len(config["regions"]) == 5
    assert len(config["levels"]) == game_config.MAX_LEVEL


def test_public_config_is_a_copy() -> None:
    first = game_config.public_config()
    first["rewardRules"]["dailyXPCap"] = 1
    assert game_config.public_config()["rewardRules"]["dailyXPCap"] == 300


def test_demo_economy_values() -> None:
    config = game_config.public_config()
    assert config["starterInventory"]["timber"] == 4
    cabin = next(item for item in config["structures"] if item["id"] == "cabin")
    assert cabin["costs"][0] == {"timber": 6}


def test_two_adventures_are_playable() -> None:
    config = game_config.public_config()
    playable = [item["id"] for item in config["missions"] if item["playable"]]
    assert playable == ["rescue-trail", "sleigh-rush"]


def test_each_playable_mission_has_its_own_profile() -> None:
    config = game_config.public_config()
    assert config["missionRules"]["byMission"]["rescue-trail"]["score"]["parSeconds"] == 120
    assert config["missionRules"]["byMission"]["sleigh-rush"]["score"]["parSeconds"] == 90
    assert config["missionRules"]["byMission"]["sleigh-rush"]["firstClear"]["resources"] == {
        "timber": 4,
        "guildTokens": 8,
    }


def test_sleigh_rush_unlocks_after_first_rescue() -> None:
    config = game_config.public_config()
    sleigh = next(item for item in config["missions"] if item["id"] == "sleigh-rush")
    assert sleigh["unlock"] == {
        "kind": "mission",
        "id": "rescue-trail",
        "clears": 1,
        "label": "Clear the Rescue Trail to open Blizzard Peaks.",
    }
