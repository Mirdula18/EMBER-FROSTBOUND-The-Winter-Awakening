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


def test_only_rescue_trail_is_playable() -> None:
    config = game_config.public_config()
    playable = [item["id"] for item in config["missions"] if item["playable"]]
    assert playable == ["rescue-trail"]
