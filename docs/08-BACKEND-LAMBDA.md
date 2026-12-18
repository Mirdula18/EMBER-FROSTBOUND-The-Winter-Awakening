# 08 — Backend (AWS Lambda + Python)

## 1. Structure
```
backend/
├── template.yaml
├── samconfig.toml
├── requirements-dev.txt        # pytest, moto[dynamodb], boto3, ruff
├── src/
│   ├── requirements.txt        # aws-lambda-powertools
│   ├── app.py                  # handler + router wiring + error handlers
│   ├── auth.py                 # player_id() from JWT claims
│   ├── errors.py               # GameError + subclasses
│   ├── validation.py           # tiny hand-written validators (no pydantic → no native deps)
│   ├── routes/
│   │   ├── health_config.py
│   │   ├── players.py
│   │   ├── activities.py
│   │   ├── expeditions.py
│   │   ├── creatures.py
│   │   └── structures.py
│   ├── domain/                 # PURE python, no boto3 imports
│   │   ├── game_config.py      # all numbers from 02-GAME-DESIGN
│   │   ├── rewards.py          # activity + mission reward math
│   │   ├── progression.py      # level from XP, bond tiers
│   │   ├── achievements.py
│   │   └── snapshot.py         # build PlayerSnapshot from raw items
│   └── repo/
│       └── dynamo.py           # ALL DynamoDB access + Decimal→int
└── tests/
    ├── test_rewards.py
    ├── test_progression.py
    ├── test_snapshot.py
    └── test_routes_moto.py     # end-to-end with moto
```
**Why no pydantic:** it ships native wheels; `sam build` on a Mac/Windows can package the wrong binary for Lambda. Hand-written validation avoids that whole class of Day-1 problems.

## 2. Handler & router (`app.py`)
```python
import json
from aws_lambda_powertools import Logger, Metrics
from aws_lambda_powertools.event_handler import APIGatewayHttpResolver, Response, content_types
from aws_lambda_powertools.logging import correlation_paths
from errors import GameError

logger = Logger()                    # service name from POWERTOOLS_SERVICE_NAME
metrics = Metrics()                  # namespace from POWERTOOLS_METRICS_NAMESPACE
app = APIGatewayHttpResolver()

from routes import health_config, players, activities, expeditions, creatures, structures  # noqa: E402  (registers routes)
for module in (health_config, players, activities, expeditions, creatures, structures):
    module.register(app)

@app.exception_handler(GameError)
def handle_game_error(ex: GameError):
    logger.info("game_error", extra={"code": ex.code})
    return Response(status_code=ex.status, content_type=content_types.APPLICATION_JSON,
                    body=json.dumps({"error": {"code": ex.code, "message": ex.message, "details": ex.details}}))

@app.exception_handler(Exception)
def handle_unexpected(ex: Exception):
    logger.exception("unhandled_error")
    return Response(status_code=500, content_type=content_types.APPLICATION_JSON,
                    body=json.dumps({"error": {"code": "INTERNAL", "message": "The blizzard interrupted us. Please try again."}}))

@logger.inject_lambda_context(correlation_id_path=correlation_paths.API_GATEWAY_HTTP)
@metrics.log_metrics(capture_cold_start_metric=True)
def handler(event, context):
    return app.resolve(event, context)
```

`auth.py`
```python
def player_id(app) -> str:
    claims = app.current_event.request_context.authorizer.jwt_claim
    sub = claims.get("sub") if claims else None
    if not sub:
        raise GameError(401, "UNAUTHORIZED", "Please sign in again.")
    return sub
```

`errors.py`
```python
class GameError(Exception):
    def __init__(self, status: int, code: str, message: str, details: dict | None = None):
        super().__init__(message); self.status, self.code, self.message, self.details = status, code, message, details or {}
```

## 3. Domain — reward engine (`domain/rewards.py`)
Pure functions; unit-test every branch.
```python
from dataclasses import dataclass, field
from math import floor
from . import game_config as C

@dataclass
class ActivityReward:
    raw_xp: int
    xp: int
    resources: dict[str, int] = field(default_factory=dict)
    attribute: str = ""
    attribute_minutes: int = 0
    bond_points: int = 0
    capped: bool = False

def activity_reward(activity_type: str, duration_min: int, xp_today: int,
                    equipped_affinity: list[str] | None) -> ActivityReward:
    rule = C.ACTIVITY_RULES[activity_type]
    minutes = min(duration_min, C.MAX_REWARD_MINUTES)
    units = max(1, floor(minutes / 10))
    raw_xp = C.BASE_XP + C.XP_PER_MINUTE * minutes
    raw_res = rule.resources(units)                       # e.g. {"timber": units}

    remaining = max(0, C.DAILY_XP_CAP - xp_today)
    xp = min(raw_xp, remaining)
    ratio = xp / raw_xp if raw_xp else 0
    res = {k: floor(v * ratio) for k, v in raw_res.items() if floor(v * ratio) > 0}

    bond = 0
    if equipped_affinity is not None:
        bond = units * (3 if activity_type in equipped_affinity else 1)

    return ActivityReward(raw_xp=raw_xp, xp=xp, resources=res, attribute=rule.attribute,
                          attribute_minutes=duration_min, bond_points=bond, capped=xp < raw_xp)

def mission_score(crystals: int, supplies: int, seconds: int) -> int:
    return crystals * 100 + supplies * 250 + max(0, 120 - seconds) * 5

def mission_reward(first_clear: bool, crystals: int, repeats_left_today: int) -> dict:
    if first_clear:
        return {"xp": 50, "resources": {"crystal": crystals, "warmstone": 2, "guildTokens": 5}, "creature": "snowfox"}
    if repeats_left_today > 0:
        return {"xp": 15, "resources": {"crystal": crystals // 2, "guildTokens": 1}, "creature": None}
    return {"xp": 0, "resources": {}, "creature": None}
```

`domain/game_config.py` (excerpt)
```python
BASE_XP, XP_PER_MINUTE, MAX_REWARD_MINUTES = 20, 2, 120
DAILY_XP_CAP, DAILY_ACTIVITY_CAP = 300, 10
MIN_DURATION, MAX_DURATION = 5, 180
STARTER_INVENTORY = {"timber": 4, "crystal": 0, "warmstone": 0, "guildTokens": 0}
RUN_MIN_SECONDS, RUN_MAX_SECONDS = 25, 30 * 60
MAX_CRYSTALS, MAX_SUPPLIES, MAX_CHECKPOINTS = 12, 3, 2
MISSION_REPEAT_REWARDS_PER_DAY = 3

STRUCTURES = {
    "cabin":     {"name": "Guardian's Cabin",   "stages": ["Frozen", "Repaired", "Warm & Lit"],     "costs": [{"timber": 6}, {"timber": 4, "warmstone": 2}],                  "prereq": None},
    "workshop":  {"name": "Toymaker's Workshop","stages": ["Damaged", "Rebuilt", "Operational"],   "costs": [{"timber": 10, "crystal": 3}, {"timber": 8, "crystal": 5, "warmstone": 2}], "prereq": ("structure", "cabin", 1)},
    "sanctuary": {"name": "Creature Sanctuary", "stages": ["Overgrown", "Cleared", "Restored"],     "costs": [{"timber": 6, "crystal": 4}, {"crystal": 8, "warmstone": 3}],   "prereq": ("creature", "snowfox")},
}
# ACTIVITY_RULES, CREATURES, MISSIONS, REGIONS … mirror 02-GAME-DESIGN.md exactly.
```

`domain/progression.py`
```python
def xp_required(level: int) -> int: return 25 * (level - 1) * (level + 2)
def level_for(total_xp: int, max_level: int = 10) -> int:
    lvl = 1
    while lvl < max_level and total_xp >= xp_required(lvl + 1): lvl += 1
    return lvl
def bond_tier(points: int) -> str:
    return "Kindred" if points >= 100 else "Loyal" if points >= 75 else "Friendly" if points >= 50 else "Curious" if points >= 25 else "Wary"
```

## 4. Route recipes

### `POST /activities`
```python
@app.post("/activities")
def log_activity():
    pid = player_id(app)
    body = validate_activity(app.current_event.json_body or {})   # raises VALIDATION_ERROR
    for attempt in range(2):                                      # retry once on DAILY version race
        state = repo.load_for_activity(pid, today_utc())           # profile, daily, equipped creature
        if state.profile is None: raise GameError(404, "PLAYER_NOT_FOUND", "Create your Guardian first.")
        if state.daily.activities >= C.DAILY_ACTIVITY_CAP: raise GameError(429, "DAILY_LIMIT", "…")
        reward = rewards.activity_reward(body.type, body.duration_min, state.daily.activity_xp, state.equipped_affinity)
        try:
            repo.commit_activity(pid, body, reward, state)         # TransactWriteItems (04-DATA-MODEL §4.1)
            break
        except repo.Duplicate:
            return dup_response(pid, body.client_activity_id)      # 200, duplicate: true
        except repo.VersionConflict:
            if attempt == 1: raise GameError(409, "CONFLICT_RETRY", "Please try again.")
    metrics.add_metric(name="ActivitiesLogged", unit="Count", value=1)
    snap = snapshot.build(repo.load_player(pid))
    return Response(201, content_types.APPLICATION_JSON, json.dumps({... , "snapshot": snap}))
```

### `POST /expeditions/{missionId}/complete`
1. Validate body ranges. 2. Load RUN; check owner partition (implicit), `missionId`, `status == STARTED`. 3. `seconds = now − startedAt`; reject if outside `[25, 1800]`. 4. Load MISSION (first clear?) and DAILY (repeats left). 5. Compute score + reward. 6. Transaction (§4.2). If RUN condition fails → `ALREADY_CLAIMED`. 7. Emit `MissionsCompleted` metric. 8. Return result + snapshot.

### `POST /structures/{id}/restore`
1. Validate `expectedStage` int. 2. Load inventory + structure + creatures. 3. Pre-check: prerequisite → `403 LOCKED`; `stage != expected` → `409 STAGE_CONFLICT`; max stage → `400`; affordability → `409 INSUFFICIENT_RESOURCES` with `missing`. 4. Transaction (§4.3). Map cancellation reasons by index. 5. `RestorationsCompleted` metric. 6. Return.

### Mapping transaction cancellation reasons
```python
except client.exceptions.TransactionCanceledException as e:
    reasons = [r.get("Code") for r in e.response.get("CancellationReasons", [])]
    # reasons[i] == "ConditionalCheckFailed" tells you which item's condition failed (same order as TransactItems)
```

## 5. Snapshot builder (`domain/snapshot.py`)
Input: list of raw items from the player partition (already Decimal→int). Output: `PlayerSnapshot` dict exactly as in `05-API-SPEC.md`. Computes: `xpIntoLevel`, `xpForNextLevel`, `bondTier`, structure `nextCost`/`canAfford`/`locked`, mission statuses, region statuses, achievements, `today`, `nextGoal`, `welcomeBack`. **Pure function → easy to unit test with fixture dicts.**

## 6. Validation helpers (`validation.py`)
- `require_int(body, "durationMin", 5, 180)`
- `optional_float(body, "distanceKm", 0, 200)`
- `optional_str(body, "note", 140)` — strip control chars
- `require_enum(body, "type", ACTIVITY_TYPES)`
- `require_ulid(body, "clientActivityId")` — regex `^[0-9A-HJKMNP-TV-Z]{26}$`
- `display_name` regex `^[A-Za-z0-9 _-]{2,20}$`
Raise `GameError(400, "VALIDATION_ERROR", "<field> …", {"field": name})`.

Server-generated IDs (`runId`): `ulid` via a 15-line local implementation (time + `secrets.token_bytes`) to avoid an extra dependency, or add `python-ulid` to `requirements.txt`.

## 7. Logging & metrics
- `POWERTOOLS_SERVICE_NAME=ember-api`, `POWERTOOLS_METRICS_NAMESPACE=EmberFrostbound`, `LOG_LEVEL=INFO`.
- Log keys: `route`, `code`, `durationMs`, `playerHash` (first 8 chars of sha256(sub)) — **never** raw sub, email, note text, or tokens.
- Custom metrics (EMF): `ActivitiesLogged`, `DuplicateActivities`, `MissionsCompleted`, `FirstClears`, `RestorationsCompleted`, `InsufficientResources`, `RunRejected`.

## 8. Local testing
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt -r src/requirements.txt
PYTHONPATH=src pytest -q
```
- Domain tests: pure, no AWS.
- Route tests: `moto` `mock_aws` creates the table; build fake HTTP API v2 events with `requestContext.authorizer.jwt.claims.sub` and call `app.handler(event, LambdaContextStub)`.
- Against real AWS: deploy to `dev` and use the curl script in `05-API-SPEC.md`. `sam local start-api` does **not** emulate the JWT authorizer, so prefer deploying to dev (it takes ~1 min).

## 9. Seed / demo helpers
`backend/scripts/reset_player.py --stage demo --sub <sub>` — deletes all items in a player partition (for re-recording the demo). `scripts/grant.py` — dev-only resource grant for testing restoration. **Never deploy grant logic as an API route.**
