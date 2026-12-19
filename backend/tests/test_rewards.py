from domain.rewards import activity_reward, mission_reward, mission_score


def test_walk_20_minutes_matches_demo() -> None:
    reward = activity_reward("walk", 20, 0, None)
    assert reward.raw_xp == 60
    assert reward.xp == 60
    assert reward.resources == {"timber": 2}
    assert reward.attribute == "exploration"
    assert reward.attribute_minutes == 20
    assert reward.capped is False


def test_walk_5_minutes_uses_minimum_unit() -> None:
    reward = activity_reward("walk", 5, 0, None)
    assert reward.xp == 30
    assert reward.resources == {"timber": 1}


def test_long_activity_is_capped_at_120_minutes() -> None:
    reward = activity_reward("walk", 180, 0, None)
    assert reward.raw_xp == 260
    assert reward.resources == {"timber": 12}


def test_strength_doubles_timber() -> None:
    reward = activity_reward("strength", 30, 0, None)
    assert reward.resources == {"timber": 6}


def test_cycle_grants_crystal() -> None:
    reward = activity_reward("cycle", 30, 0, None)
    assert reward.resources == {"timber": 3, "crystal": 1}


def test_run_grants_guild_tokens() -> None:
    reward = activity_reward("run", 40, 0, None)
    assert reward.resources == {"timber": 4, "guildTokens": 2}


def test_yoga_guarantees_at_least_one_warmstone() -> None:
    reward = activity_reward("yoga", 10, 0, None)
    assert reward.resources == {"warmstone": 1}


def test_daily_cap_scales_resources() -> None:
    reward = activity_reward("walk", 20, 280, None)
    assert reward.xp == 20
    assert reward.resources == {}
    assert reward.capped is True


def test_fully_capped_activity_has_no_reward() -> None:
    reward = activity_reward("walk", 20, 300, None)
    assert reward.xp == 0
    assert reward.resources == {}
    assert reward.capped is True


def test_bond_uses_affinity_multiplier() -> None:
    assert activity_reward("walk", 20, 0, ["walk", "hike"]).bond_points == 6
    assert activity_reward("strength", 20, 0, ["walk", "hike"]).bond_points == 2
    assert activity_reward("walk", 20, 0, None).bond_points == 0


def test_mission_score() -> None:
    assert mission_score(9, 3, 74) == 1880


def test_sleigh_rush_uses_its_own_score_profile() -> None:
    assert mission_score(8, 3, 40, "sleigh-rush") == 2100


def test_first_clear_reward() -> None:
    reward = mission_reward(first_clear=True, crystals=9, repeats_left_today=3)
    assert reward == {
        "xp": 50,
        "resources": {"warmstone": 2, "guildTokens": 5, "crystal": 9},
        "creature": "snowfox",
    }


def test_repeat_reward() -> None:
    reward = mission_reward(first_clear=False, crystals=9, repeats_left_today=1)
    assert reward == {
        "xp": 15,
        "resources": {"guildTokens": 1, "crystal": 4},
        "creature": None,
    }


def test_repeat_beyond_daily_limit() -> None:
    reward = mission_reward(first_clear=False, crystals=9, repeats_left_today=0)
    assert reward == {"xp": 0, "resources": {}, "creature": None}


def test_sleigh_rush_rewards_resources_instead_of_crystals() -> None:
    reward = mission_reward(
        first_clear=True, crystals=8, repeats_left_today=3, mission_id="sleigh-rush"
    )
    assert reward == {
        "xp": 40,
        "resources": {"timber": 4, "guildTokens": 8},
        "creature": None,
    }


def test_new_missions_use_their_own_score_profiles() -> None:
    assert mission_score(8, 1, 70, "workshop-siege") == 1200
    assert mission_score(8, 1, 70, "lost-dispatch") == 1190
    assert mission_score(8, 1, 70, "gift-frenzy") == 1170


def test_new_mission_first_clear_rewards_stay_within_existing_resources() -> None:
    expected = {
        "workshop-siege": {"xp": 45, "resources": {"timber": 3, "warmstone": 1, "guildTokens": 4}},
        "lost-dispatch": {"xp": 45, "resources": {"guildTokens": 5, "crystal": 5}},
        "gift-frenzy": {"xp": 45, "resources": {"timber": 2, "guildTokens": 6}},
    }
    for mission_id, wanted in expected.items():
        reward = mission_reward(
            first_clear=True, crystals=10, repeats_left_today=3, mission_id=mission_id
        )
        assert reward["xp"] == wanted["xp"]
        assert reward["resources"] == wanted["resources"]
        assert reward["creature"] is None
