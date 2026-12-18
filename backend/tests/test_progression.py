from domain.progression import bond_tier, level_for, xp_progress, xp_required


def test_xp_required_matches_design_table() -> None:
    assert [xp_required(level) for level in range(2, 11)] == [
        100,
        250,
        450,
        700,
        1000,
        1350,
        1750,
        2200,
        2700,
    ]


def test_level_boundaries() -> None:
    assert level_for(0) == 1
    assert level_for(99) == 1
    assert level_for(100) == 2
    assert level_for(249) == 2
    assert level_for(250) == 3
    assert level_for(2700) == 10
    assert level_for(99999) == 10


def test_bond_tier_boundaries() -> None:
    assert bond_tier(0) == "Wary"
    assert bond_tier(24) == "Wary"
    assert bond_tier(25) == "Curious"
    assert bond_tier(49) == "Curious"
    assert bond_tier(50) == "Friendly"
    assert bond_tier(74) == "Friendly"
    assert bond_tier(75) == "Loyal"
    assert bond_tier(99) == "Loyal"
    assert bond_tier(100) == "Kindred"


def test_xp_progress() -> None:
    assert xp_progress(60) == {
        "level": 1,
        "xpIntoLevel": 60,
        "xpForNextLevel": 100,
    }
    assert xp_progress(100) == {
        "level": 2,
        "xpIntoLevel": 0,
        "xpForNextLevel": 150,
    }
    assert xp_progress(2700) == {
        "level": 10,
        "xpIntoLevel": 0,
        "xpForNextLevel": 0,
    }
