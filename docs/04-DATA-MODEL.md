# 04 — Data Model (DynamoDB single table)

## 1. Table
| Setting | Value |
|---|---|
| Name | `EmberFrostbound-{Stage}` |
| Partition key | `PK` (String) |
| Sort key | `SK` (String) |
| Billing | On-demand (`PAY_PER_REQUEST`) |
| TTL attribute | `expiresAt` (epoch seconds) — used by `RUN#` and `IDEMP#` items |
| Point-in-time recovery | On for `demo` stage |
| GSIs | **None in MVP** |

All player data lives under one partition: `PK = PLAYER#{cognitoSub}`.

## 2. Item types

### PROFILE
`PK=PLAYER#{sub}`, `SK=PROFILE`
```json
{
  "type": "PROFILE",
  "displayName": "Aanya",
  "avatar": "guardian-2",
  "preferredActivities": ["walk", "yoga"],
  "totalXP": 60,
  "level": 1,
  "attributes": { "exploration": 20, "agility": 0, "traversal": 0, "construction": 0, "bonding": 0 },
  "activityCount": 1,
  "equippedCreature": null,
  "createdAt": "2026-12-19T04:30:00Z",
  "updatedAt": "2026-12-19T04:35:00Z",
  "lastSeenAt": "2026-12-19T04:35:00Z"
}
```

### INVENTORY
`SK=INVENTORY`
```json
{ "type": "INVENTORY", "timber": 6, "crystal": 0, "warmstone": 0, "guildTokens": 0 }
```

### ACTIVITY
`SK=ACTIVITY#{createdAtISO}#{clientActivityId}` (sorts chronologically)
```json
{
  "type": "ACTIVITY",
  "activityId": "01JFA9V8K2...",
  "activityType": "walk",
  "durationMin": 20,
  "distanceKm": 1.6,
  "note": "around the park",
  "source": "manual",
  "rawXP": 60,
  "awardedXP": 60,
  "resources": { "timber": 2 },
  "bond": { "creatureId": null, "points": 0 },
  "capped": false,
  "createdAt": "2026-12-19T04:35:00Z"
}
```

### IDEMP (activity idempotency guard)
`SK=IDEMP#ACT#{clientActivityId}`
```json
{ "type": "IDEMP", "activitySK": "ACTIVITY#2026-12-19T04:35:00Z#01JFA9...", "expiresAt": 1798000000 }
```
`expiresAt` = now + 30 days.

### DAILY (per-UTC-day counters)
`SK=DAILY#{YYYY-MM-DD}`
```json
{ "type": "DAILY", "activityXP": 60, "activities": 1, "missionRewardedRepeats": 0, "version": 1, "expiresAt": 1790000000 }
```
`expiresAt` = day + 7 days. Optimistic concurrency via `version`.

### CREATURE
`SK=CREATURE#{creatureId}`
```json
{ "type": "CREATURE", "creatureId": "snowfox", "discoveredAt": "2026-12-19T04:40:00Z", "bondPoints": 0 }
```
Static creature data (name, rarity, habitat, lore) lives in `game_config.py`, **not** in DynamoDB.

### MISSION
`SK=MISSION#{missionId}`
```json
{ "type": "MISSION", "missionId": "rescue-trail", "clears": 1, "bestScore": 1850, "firstClearAt": "2026-12-19T04:40:00Z", "lastClearAt": "2026-12-19T04:40:00Z" }
```
Created lazily on first completion. Absence = never cleared.

### RUN
`SK=RUN#{runId}` (`runId` = server ULID)
```json
{ "type": "RUN", "missionId": "rescue-trail", "status": "STARTED", "startedAt": "2026-12-19T04:38:10Z", "expiresAt": 1797000000 }
```
`status`: `STARTED` → `CLAIMED` | `ABANDONED`. On claim, also stores `score`, `completed`, `crystals`, `supplies`, `claimedAt`. `expiresAt` = start + 1 day.

### STRUCTURE
`SK=STRUCTURE#{structureId}`
```json
{ "type": "STRUCTURE", "structureId": "cabin", "stage": 1, "restoredAt": "2026-12-19T04:42:00Z" }
```
Three items created at profile creation (`cabin`, `workshop`, `sanctuary`, all `stage: 0`).

### WORLD (stretch: community counter)
`PK=WORLD#global`, `SK=STATE`
```json
{ "type": "WORLD", "totalRestorations": 42, "totalActivities": 310 }
```
Updated with `ADD` (non-transactional, best-effort) after successful actions. Contains **no player identifiers**.

## 3. Access patterns

| # | Pattern | Operation |
|---|---|---|
| 1 | Load full player snapshot | `Query PK=PLAYER#{sub}` (paginate), skip `ACTIVITY#`, `IDEMP#`, `RUN#` items in code. *(Optimise later with begins_with queries if partitions grow.)* |
| 2 | Recent activities | `Query PK=PLAYER#{sub}, SK begins_with "ACTIVITY#", ScanIndexForward=false, Limit=20` |
| 3 | Today's counters | `GetItem SK=DAILY#{today}` |
| 4 | Create profile | `TransactWriteItems` (PROFILE with `attribute_not_exists(PK)`, INVENTORY, 3× STRUCTURE) |
| 5 | Log activity | `TransactWriteItems` (see §4.1) |
| 6 | Start run | `PutItem RUN#` |
| 7 | Complete run | `TransactWriteItems` (see §4.2) |
| 8 | Restore structure | `TransactWriteItems` (see §4.3) |
| 9 | Equip creature | `UpdateItem PROFILE` with condition that `CREATURE#id` exists (check first via Get) |
| 10 | Community counter | `GetItem WORLD#global/STATE` |

## 4. Transactions (exact conditions)

### 4.1 Log activity
| # | Op | Key | Condition / Update |
|---|---|---|---|
| 1 | Put | `IDEMP#ACT#{id}` | `attribute_not_exists(PK)` ← duplicate detector |
| 2 | Put | `ACTIVITY#{ts}#{id}` | — |
| 3 | Update | `PROFILE` | `ADD totalXP :xp, activityCount :1, attributes.#attr :min SET #level = :lvl, updatedAt = :now` · condition `attribute_exists(PK)` |
| 4 | Update | `INVENTORY` | `ADD timber :t, crystal :c, warmstone :w, guildTokens :g` |
| 5 | Put/Update | `DAILY#{today}` | `SET activityXP = :newXP, activities = :newCount, version = :v+1` · condition `attribute_not_exists(PK) OR version = :v` |
| 6 | Update (optional) | `CREATURE#{equipped}` | `SET bondPoints = :newBond` (computed, ≤ 100) |

If cancellation reason for #1 is `ConditionalCheckFailed` → return existing activity + snapshot with `duplicate: true` (HTTP 200).
If #5 fails → retry the whole computation once (concurrent submit), then 409 `CONFLICT_RETRY`.

> Note on attribute maps: `attributes.exploration` etc. must exist before `ADD` works on nested paths — PROFILE is created with all five set to `0`.

### 4.2 Complete run
| # | Op | Key | Condition / Update |
|---|---|---|---|
| 1 | Update | `RUN#{runId}` | condition `#status = :started AND missionId = :mid` · `SET #status = :claimed, score…, claimedAt` |
| 2 | Update | `MISSION#{mid}` | `ADD clears :1 SET bestScore = :best, lastClearAt = :now, firstClearAt = if_not_exists(firstClearAt, :now)` |
| 3 | Update | `INVENTORY` | `ADD crystal :c, warmstone :w, guildTokens :g` |
| 4 | Update | `PROFILE` | `ADD totalXP :xp SET #level = :lvl, equippedCreature = if_not_exists(...)`* |
| 5 | Put (first clear only) | `CREATURE#snowfox` | `attribute_not_exists(PK)` |
| 6 | Update (repeat only) | `DAILY#{today}` | `missionRewardedRepeats` + version check |

\* If no creature equipped, set `equippedCreature = "snowfox"` on first clear.
If the run is not completed (`completed: false`), only #1 runs (status `ABANDONED`).

### 4.3 Restore structure
| # | Op | Key | Condition / Update |
|---|---|---|---|
| 1 | Update | `INVENTORY` | condition `timber >= :t AND crystal >= :c AND warmstone >= :w` · `SET timber = timber - :t, crystal = crystal - :c, warmstone = warmstone - :w` |
| 2 | Update | `STRUCTURE#{id}` | condition `stage = :expected` · `SET stage = :next, restoredAt = :now` |
| 3 | Put (sanctuary → 1 only) | `CREATURE#frost-owl` | `attribute_not_exists(PK)` |

Cancellation reasons map to errors: #1 → `INSUFFICIENT_RESOURCES`, #2 → `STAGE_CONFLICT`. The Lambda **pre-checks** both (and prerequisites) before the transaction to return a precise message; the transaction conditions are the safety net against races.

## 5. Limits & notes
- `TransactWriteItems` supports up to 100 items; we use ≤ 6.
- Items in one transaction **must not** target the same key twice.
- boto3 returns numbers as `Decimal` → convert to `int` in `repo/dynamo.py`.
- Use the **low-level client** (`boto3.client("dynamodb")`) for `transact_write_items`, or `boto3.resource` + `TypeSerializer`; pick one and keep it in the repo layer.
- Never store email or Cognito username in the table. `displayName` is user-chosen.
