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


def test_playable_missions() -> None:
    config = game_config.public_config()
    playable = [item["id"] for item in config["missions"] if item["playable"]]
    assert playable == [
        "rescue-trail",
        "sleigh-rush",
        "workshop-siege",
        "lost-dispatch",
        "gift-frenzy",
    ]


def test_each_playable_mission_has_its_own_profile() -> None:
    config = game_config.public_config()
    by_mission = config["missionRules"]["byMission"]
    assert by_mission["rescue-trail"]["score"]["parSeconds"] == 120
    assert by_mission["sleigh-rush"]["score"]["parSeconds"] == 90
    assert by_mission["sleigh-rush"]["firstClear"]["resources"] == {
        "timber": 4,
        "guildTokens": 8,
    }
    for mission in config["missions"]:
        if mission["playable"]:
            assert mission["id"] in by_mission
    assert by_mission["workshop-siege"]["firstClear"]["resources"] == {
        "timber": 3,
        "warmstone": 1,
        "guildTokens": 4,
    }
    assert by_mission["lost-dispatch"]["score"]["perSupply"] == 350
    assert by_mission["gift-frenzy"]["score"]["parSeconds"] == 100


def test_sleigh_rush_unlocks_after_first_rescue() -> None:
    config = game_config.public_config()
    sleigh = next(item for item in config["missions"] if item["id"] == "sleigh-rush")
    assert sleigh["unlock"] == {
        "kind": "mission",
        "id": "rescue-trail",
        "clears": 1,
        "label": "Clear the Rescue Trail to open Blizzard Peaks.",
    }


def test_new_missions_form_an_unlock_chain() -> None:
    config = game_config.public_config()
    by_id = {item["id"]: item for item in config["missions"]}
    chain = [
        ("sleigh-rush", "rescue-trail"),
        ("workshop-siege", "sleigh-rush"),
        ("lost-dispatch", "workshop-siege"),
        ("gift-frenzy", "lost-dispatch"),
    ]
    for mission_id, prerequisite in chain:
        assert by_id[mission_id]["playable"] is True
        assert by_id[mission_id]["level"] == f"{mission_id}-v1"
        assert by_id[mission_id]["unlock"]["kind"] == "mission"
        assert by_id[mission_id]["unlock"]["id"] == prerequisite
        assert by_id[mission_id]["unlock"]["clears"] == 1
