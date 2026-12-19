"""Game numbers and catalog data.

Single source of truth: docs/02-GAME-DESIGN.md.
Served to clients by GET /config. Do not hard-code these values in routes or UI.
"""

from __future__ import annotations

from copy import deepcopy
from typing import Any

VERSION = "2026-12-19"

BASE_XP = 20
XP_PER_MINUTE = 2
MAX_REWARD_MINUTES = 120
MINUTES_PER_UNIT = 10
DAILY_XP_CAP = 300
DAILY_ACTIVITY_CAP = 10
MIN_DURATION = 5
MAX_DURATION = 180
MAX_DISTANCE_KM = 200
MAX_NOTE_LENGTH = 140
BOND_AFFINITY_MULTIPLIER = 3
MAX_BOND = 100
MAX_LEVEL = 10

STARTER_INVENTORY: dict[str, int] = {
    "timber": 4,
    "crystal": 0,
    "warmstone": 0,
    "guildTokens": 0,
}
AVATARS = ["guardian-1", "guardian-2", "guardian-3", "guardian-4"]

RUN_MIN_SECONDS = 25
RUN_MAX_SECONDS = 30 * 60
MAX_CRYSTALS = 12
MAX_SUPPLIES = 3
MAX_CHECKPOINTS = 2
MISSION_REPEAT_REWARDS_PER_DAY = 3

# Per-mission profiles. All values live here; routes never invent reward numbers.
MISSION_REWARDS: dict[str, dict[str, Any]] = {
    "rescue-trail": {
        "firstClear": {
            "xp": 50,
            "crystalMultiplier": 1,
            "crystalDivisor": 1,
            "resources": {"warmstone": 2, "guildTokens": 5},
            "creature": "snowfox",
        },
        "repeat": {
            "xp": 15,
            "crystalMultiplier": 1,
            "crystalDivisor": 2,
            "resources": {"guildTokens": 1},
            "creature": None,
        },
        "score": {"perCrystal": 100, "perSupply": 250, "parSeconds": 120, "perSecondUnderPar": 5},
    },
    "sleigh-rush": {
        "firstClear": {
            "xp": 40,
            "crystalMultiplier": 0,
            "crystalDivisor": 1,
            "resources": {"timber": 4, "guildTokens": 8},
            "creature": None,
        },
        "repeat": {
            "xp": 12,
            "crystalMultiplier": 0,
            "crystalDivisor": 1,
            "resources": {"guildTokens": 2},
            "creature": None,
        },
        "score": {"perCrystal": 150, "perSupply": 200, "parSeconds": 90, "perSecondUnderPar": 6},
    },
    # DECISION: new mini-game rewards use existing caps/resources only and are tuned near Rescue/Sleigh.
    "workshop-siege": {
        "firstClear": {
            "xp": 45,
            "crystalMultiplier": 0,
            "crystalDivisor": 1,
            "resources": {"timber": 3, "warmstone": 1, "guildTokens": 4},
            "creature": None,
        },
        "repeat": {
            "xp": 12,
            "crystalMultiplier": 0,
            "crystalDivisor": 1,
            "resources": {"guildTokens": 2},
            "creature": None,
        },
        "score": {"perCrystal": 100, "perSupply": 250, "parSeconds": 100, "perSecondUnderPar": 5},
    },
    "lost-dispatch": {
        "firstClear": {
            "xp": 45,
            "crystalMultiplier": 1,
            "crystalDivisor": 2,
            "resources": {"guildTokens": 5},
            "creature": None,
        },
        "repeat": {
            "xp": 12,
            "crystalMultiplier": 1,
            "crystalDivisor": 3,
            "resources": {"guildTokens": 1},
            "creature": None,
        },
        "score": {"perCrystal": 80, "perSupply": 350, "parSeconds": 120, "perSecondUnderPar": 4},
    },
    "gift-frenzy": {
        "firstClear": {
            "xp": 45,
            "crystalMultiplier": 0,
            "crystalDivisor": 1,
            "resources": {"timber": 2, "guildTokens": 6},
            "creature": None,
        },
        "repeat": {
            "xp": 12,
            "crystalMultiplier": 0,
            "crystalDivisor": 1,
            "resources": {"guildTokens": 2},
            "creature": None,
        },
        "score": {"perCrystal": 90, "perSupply": 300, "parSeconds": 100, "perSecondUnderPar": 5},
    },
}

# Total XP thresholds for levels 1..10 (docs/02-GAME-DESIGN.md §4).
LEVELS = [0, 100, 250, 450, 700, 1000, 1350, 1750, 2200, 2700]

BOND_TIERS: list[dict[str, Any]] = [
    {"min": 0, "tier": "Wary"},
    {"min": 25, "tier": "Curious"},
    {"min": 50, "tier": "Friendly"},
    {"min": 75, "tier": "Loyal"},
    {"min": 100, "tier": "Kindred"},
]

RESOURCES: list[dict[str, str]] = [
    {"id": "timber", "name": "Timber", "description": "Used to repair cabins and workshops."},
    {"id": "crystal", "name": "Frost Crystal", "description": "Found in frozen places and rescue missions."},
    {"id": "warmstone", "name": "Warmstone", "description": "Brings heat and light to restored structures."},
    {
        "id": "guildTokens",
        "name": "Guild Tokens",
        "description": "Saved for the Festival Market — coming soon.",
    },
]

ACTIVITY_TYPES: list[dict[str, Any]] = [
    {
        "id": "walk",
        "label": "Walk",
        "attribute": "exploration",
        "minDuration": MIN_DURATION,
        "maxDuration": MAX_DURATION,
        "affinityRegion": "frostwood",
        "resourceRules": [{"resource": "timber", "multiplier": 1, "divisor": 1, "min": 0}],
    },
    {
        "id": "hike",
        "label": "Hike",
        "attribute": "exploration",
        "minDuration": MIN_DURATION,
        "maxDuration": MAX_DURATION,
        "affinityRegion": "frostwood",
        "resourceRules": [{"resource": "timber", "multiplier": 1, "divisor": 1, "min": 0}],
    },
    {
        "id": "run",
        "label": "Run",
        "attribute": "agility",
        "minDuration": MIN_DURATION,
        "maxDuration": MAX_DURATION,
        "affinityRegion": "blizzard-peaks",
        "resourceRules": [
            {"resource": "timber", "multiplier": 1, "divisor": 1, "min": 0},
            {"resource": "guildTokens", "multiplier": 1, "divisor": 2, "min": 0},
        ],
    },
    {
        "id": "cycle",
        "label": "Cycle",
        "attribute": "traversal",
        "minDuration": MIN_DURATION,
        "maxDuration": MAX_DURATION,
        "affinityRegion": "crystal-lake",
        "resourceRules": [
            {"resource": "timber", "multiplier": 1, "divisor": 1, "min": 0},
            {"resource": "crystal", "multiplier": 1, "divisor": 3, "min": 0},
        ],
    },
    {
        "id": "strength",
        "label": "Strength",
        "attribute": "construction",
        "minDuration": MIN_DURATION,
        "maxDuration": MAX_DURATION,
        "affinityRegion": "emberforge",
        "resourceRules": [{"resource": "timber", "multiplier": 2, "divisor": 1, "min": 0}],
    },
    {
        "id": "yoga",
        "label": "Yoga / Mobility",
        "attribute": "bonding",
        "minDuration": MIN_DURATION,
        "maxDuration": MAX_DURATION,
        "affinityRegion": "aurora-sanctuary",
        "resourceRules": [{"resource": "warmstone", "multiplier": 1, "divisor": 2, "min": 1}],
    },
]

ACTIVITY_RULES: dict[str, dict[str, Any]] = {
    item["id"]: item for item in ACTIVITY_TYPES
}

STRUCTURES: list[dict[str, Any]] = [
    {
        "id": "cabin",
        "name": "Guardian's Cabin",
        "stages": ["Frozen", "Repaired", "Warm & Lit"],
        "costs": [{"timber": 6}, {"timber": 4, "warmstone": 2}],
        "prerequisite": None,
        "messages": [
            "The cabin's door swings open again. Smoke curls from the chimney.",
            "The windows glow. The hearth is warm again.",
        ],
    },
    {
        "id": "workshop",
        "name": "Toymaker's Workshop",
        "stages": ["Damaged", "Rebuilt", "Operational"],
        "costs": [
            {"timber": 10, "crystal": 3},
            {"timber": 8, "crystal": 5, "warmstone": 2},
        ],
        "prerequisite": {
            "kind": "structure",
            "id": "cabin",
            "stage": 1,
            "label": "Repair the cabin first",
        },
        "messages": [
            "The workshop roof is whole again. The benches wait for tiny hands.",
            "The toymaker's lamps flicker on. The workshop is operational.",
        ],
    },
    {
        "id": "sanctuary",
        "name": "Creature Sanctuary",
        "stages": ["Overgrown", "Cleared", "Restored"],
        "costs": [{"timber": 6, "crystal": 4}, {"crystal": 8, "warmstone": 3}],
        "prerequisite": {
            "kind": "creature",
            "id": "snowfox",
            "label": "Discover the Snowfox first",
        },
        "messages": [
            "The path clears. Frost Owl watches from the old stone wall.",
            "Every discovered creature has a warm place to rest.",
        ],
    },
]

CREATURES: list[dict[str, Any]] = [
    {
        "id": "snowfox",
        "name": "Snowfox",
        "rarity": "Common",
        "habitat": "frostwood",
        "affinity": ["walk", "hike"],
        "lore": "Curious, quick, and always one paw ahead on the trail.",
        "hint": "Rumoured to live near the Frostwood trail…",
    },
    {
        "id": "frost-owl",
        "name": "Frost Owl",
        "rarity": "Rare",
        "habitat": "aurora-sanctuary",
        "affinity": ["yoga"],
        "lore": "Patient and still. Sees the path when the snow settles.",
        "hint": "Some say it waits where the aurora touches the grove…",
    },
]

MISSIONS: list[dict[str, Any]] = [
    {
        "id": "rescue-trail",
        "title": "Frozen North Rescue Trail",
        "genre": "Platformer / adventure",
        "region": "frostwood",
        "playable": True,
        "recommendedLevel": 1,
        "pitch": "Cross the frozen forest and ice caves to rescue a stranded creature.",
        "rewardTypes": ["crystal", "warmstone", "guildTokens", "creature"],
        "level": "rescue-trail-v1",
        "unlock": {"kind": "activity", "count": 1, "label": "Log any activity to open Frostwood Forest."},
        "creature": "snowfox",
    },
    {
        "id": "sleigh-rush",
        "title": "Sleigh Rush",
        "genre": "Frost trail sprint",
        "region": "blizzard-peaks",
        "playable": True,
        "recommendedLevel": 1,
        "pitch": "Carry emergency supplies across Blizzard Peaks after the first rescue opens the pass.",
        "rewardTypes": ["timber", "guildTokens"],
        "level": "sleigh-rush-v1",
        "unlock": {
            "kind": "mission",
            "id": "rescue-trail",
            "clears": 1,
            "label": "Clear the Rescue Trail to open Blizzard Peaks.",
        },
        "creature": None,
    },
    {
        "id": "workshop-siege",
        "title": "Workshop Under Siege",
        "genre": "Tower defense",
        "region": "emberforge",
        "playable": True,
        "recommendedLevel": 2,
        "pitch": "Protect the toy workshop from rogue wind-up toys before they reach the door.",
        "rewardTypes": ["timber", "warmstone", "guildTokens"],
        "level": "workshop-siege-v1",
        "unlock": {
            "kind": "mission",
            "id": "sleigh-rush",
            "clears": 1,
            "label": "Clear Sleigh Rush to defend the workshop.",
        },
        "creature": None,
    },
    {
        "id": "lost-dispatch",
        "title": "The Lost Dispatch",
        "genre": "Puzzle / escape room",
        "region": "emberforge",
        "playable": True,
        "recommendedLevel": 2,
        "pitch": "Decode the frozen signal and recover the lost winter dispatch.",
        "rewardTypes": ["crystal", "guildTokens"],
        "level": "lost-dispatch-v1",
        "unlock": {
            "kind": "mission",
            "id": "workshop-siege",
            "clears": 1,
            "label": "Defend the workshop to uncover the lost dispatch.",
        },
        "creature": None,
    },
    {
        "id": "gift-frenzy",
        "title": "Gift Factory Frenzy",
        "genre": "Time management",
        "region": "emberforge",
        "playable": True,
        "recommendedLevel": 2,
        "pitch": "Sort, wrap, and load gifts before the festival sleigh leaves.",
        "rewardTypes": ["timber", "guildTokens"],
        "level": "gift-frenzy-v1",
        "unlock": {
            "kind": "mission",
            "id": "lost-dispatch",
            "clears": 1,
            "label": "Recover the dispatch to open the gift factory.",
        },
        "creature": None,
    },
]

REGIONS: list[dict[str, Any]] = [
    {
        "id": "emberforge",
        "name": "Emberforge Village",
        "theme": "Abandoned settlement, cabins, workshop",
        "lore": "Cold hearths wait for a Guardian's return.",
        "comingSoon": False,
    },
    {
        "id": "frostwood",
        "name": "Frostwood Forest",
        "theme": "Snowy woodland, hidden trails",
        "lore": "The first path thaws when you move in your own world.",
        "comingSoon": False,
    },
    {
        "id": "blizzard-peaks",
        "name": "Blizzard Peaks",
        "theme": "Windy ridges, steep paths",
        "lore": "The supply pass opens after the first rescue.",
        "comingSoon": False,
    },
    {
        "id": "crystal-lake",
        "name": "Crystal Lake",
        "theme": "Frozen lake, ice routes",
        "lore": "Shards of old magic sing beneath the ice.",
        "comingSoon": True,
    },
    {
        "id": "aurora-sanctuary",
        "name": "Aurora Sanctuary",
        "theme": "Quiet grove beneath the aurora",
        "lore": "The creatures rest where the sky is green.",
        "comingSoon": True,
    },
]

ACHIEVEMENTS: list[dict[str, str]] = [
    {"id": "first-steps", "name": "First Steps", "description": "Log your first activity."},
    {"id": "first-expedition", "name": "Trailblazer", "description": "Clear the Rescue Trail once."},
    {"id": "new-friend", "name": "New Friend", "description": "Discover a creature."},
    {"id": "hearthkeeper", "name": "Hearthkeeper", "description": "Restore a structure to stage 1."},
    {"id": "warm-hearth", "name": "Warm Hearth", "description": "Restore the cabin to stage 2."},
    {"id": "kindred", "name": "Kindred Spirit", "description": "Reach Kindred bond with a creature."},
]


def public_config() -> dict[str, Any]:
    """Return a JSON-safe copy of the public game catalog."""
    return deepcopy(
        {
            "version": VERSION,
            "activityTypes": ACTIVITY_TYPES,
            "rewardRules": {
                "baseXP": BASE_XP,
                "xpPerMinute": XP_PER_MINUTE,
                "maxRewardMinutes": MAX_REWARD_MINUTES,
                "minutesPerUnit": MINUTES_PER_UNIT,
                "dailyXPCap": DAILY_XP_CAP,
                "dailyActivityCap": DAILY_ACTIVITY_CAP,
                "maxDistanceKm": MAX_DISTANCE_KM,
                "maxNoteLength": MAX_NOTE_LENGTH,
                "bondAffinityMultiplier": BOND_AFFINITY_MULTIPLIER,
                "maxBond": MAX_BOND,
            },
            "missionRules": {
                "minRunSeconds": RUN_MIN_SECONDS,
                "maxRunSeconds": RUN_MAX_SECONDS,
                "maxCrystals": MAX_CRYSTALS,
                "maxSupplies": MAX_SUPPLIES,
                "maxCheckpoints": MAX_CHECKPOINTS,
                "rewardedRepeatsPerDay": MISSION_REPEAT_REWARDS_PER_DAY,
                "firstClear": {
                    "xp": MISSION_REWARDS["rescue-trail"]["firstClear"]["xp"],
                    "crystalMultiplier": MISSION_REWARDS["rescue-trail"]["firstClear"]["crystalMultiplier"],
                    "crystalDivisor": MISSION_REWARDS["rescue-trail"]["firstClear"]["crystalDivisor"],
                    "resources": MISSION_REWARDS["rescue-trail"]["firstClear"]["resources"],
                },
                "repeat": {
                    "xp": MISSION_REWARDS["rescue-trail"]["repeat"]["xp"],
                    "crystalMultiplier": MISSION_REWARDS["rescue-trail"]["repeat"]["crystalMultiplier"],
                    "crystalDivisor": MISSION_REWARDS["rescue-trail"]["repeat"]["crystalDivisor"],
                    "resources": MISSION_REWARDS["rescue-trail"]["repeat"]["resources"],
                },
                "score": MISSION_REWARDS["rescue-trail"]["score"],
                "byMission": deepcopy(MISSION_REWARDS),
            },
            "levels": LEVELS,
            "maxLevel": MAX_LEVEL,
            "bondTiers": BOND_TIERS,
            "starterInventory": STARTER_INVENTORY,
            "avatars": AVATARS,
            "resources": RESOURCES,
            "structures": STRUCTURES,
            "creatures": CREATURES,
            "missions": MISSIONS,
            "regions": REGIONS,
            "achievements": ACHIEVEMENTS,
        },
    )
