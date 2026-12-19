# 05 — API Spec (the contract)

Base URL: `VITE_API_URL` (HTTP API default stage, e.g. `https://abc123.execute-api.ap-south-1.amazonaws.com`).
All bodies are JSON. All routes except `GET /config` and `GET /health` require:
```
Authorization: Bearer <Cognito access token>
```
Player identity = JWT `sub`. **No route accepts a playerId.**

## Conventions
- Success: `200` (read / idempotent replay), `201` (created).
- Error body:
```json
{ "error": { "code": "INSUFFICIENT_RESOURCES", "message": "You need 2 more timber to repair the cabin.", "details": { "missing": { "timber": 2 } } } }
```
| HTTP | Codes |
|---|---|
| 400 | `VALIDATION_ERROR` |
| 401 | (API Gateway) missing/invalid token |
| 403 | `LOCKED` (region/mission/structure prerequisite not met) |
| 404 | `PLAYER_NOT_FOUND`, `NOT_FOUND` |
| 409 | `INSUFFICIENT_RESOURCES`, `STAGE_CONFLICT`, `RUN_INVALID`, `ALREADY_CLAIMED`, `PLAYER_EXISTS`, `CONFLICT_RETRY` |
| 429 | `DAILY_LIMIT` (game rule), or API Gateway throttling |
| 500 | `INTERNAL` |

- Every **mutation** response includes `snapshot: PlayerSnapshot`.
- Times are ISO-8601 UTC strings.

---

## Types (copy into `frontend/src/lib/types.ts`)

```ts
export type ActivityType = 'walk' | 'hike' | 'run' | 'cycle' | 'strength' | 'yoga';
export type ResourceId = 'timber' | 'crystal' | 'warmstone' | 'guildTokens';
export type Resources = Record<ResourceId, number>;
export type PartialResources = Partial<Resources>;
export type StructureId = 'cabin' | 'workshop' | 'sanctuary';
export type CreatureId = 'snowfox' | 'frost-owl';
export type MissionId = 'rescue-trail' | 'sleigh-rush' | 'workshop-siege' | 'lost-dispatch' | 'gift-frenzy';
export type RegionId = 'emberforge' | 'frostwood' | 'blizzard-peaks' | 'crystal-lake' | 'aurora-sanctuary';

export interface Attributes { exploration: number; agility: number; traversal: number; construction: number; bonding: number; }

export interface PlayerProfile {
  displayName: string;
  avatar: string;
  preferredActivities: ActivityType[];
  level: number;
  totalXP: number;
  xpIntoLevel: number;      // XP earned since current level started
  xpForNextLevel: number;   // XP span of current level (for progress bar)
  attributes: Attributes;
  activityCount: number;
  equippedCreature: CreatureId | null;
  createdAt: string;
  lastSeenAt: string;
}

export interface OwnedCreature { creatureId: CreatureId; discoveredAt: string; bondPoints: number; bondTier: 'Wary' | 'Curious' | 'Friendly' | 'Loyal' | 'Kindred'; }

export interface StructureState {
  structureId: StructureId;
  stage: 0 | 1 | 2;
  stageName: string;
  maxStage: 2;
  nextCost: PartialResources | null;  // null when maxed
  canAfford: boolean;
  locked: boolean;
  lockedReason: string | null;
}

export interface MissionState {
  missionId: MissionId;
  status: 'LOCKED' | 'AVAILABLE' | 'COMPLETED' | 'COMING_SOON';
  clears: number;
  bestScore: number;
  rewardedRepeatsLeftToday: number;
}

export interface RegionState { regionId: RegionId; status: 'AVAILABLE' | 'LOCKED' | 'COMING_SOON'; lockedReason: string | null; }

export interface Achievement { id: string; name: string; unlocked: boolean; }

export interface PlayerSnapshot {
  profile: PlayerProfile;
  inventory: Resources;
  creatures: OwnedCreature[];
  structures: StructureState[];
  missions: MissionState[];
  regions: RegionState[];
  achievements: Achievement[];
  today: { date: string; activityXP: number; activityXPCap: number; activities: number; activitiesCap: number };
  nextGoal: string;
  welcomeBack: boolean;
}

export interface ActivityRecord {
  activityId: string; activityType: ActivityType; durationMin: number; distanceKm: number | null;
  note: string | null; awardedXP: number; resources: PartialResources; capped: boolean; createdAt: string;
}

export interface ApiError { error: { code: string; message: string; details?: Record<string, unknown> } }

export interface MissionRewardTier {
  xp: number;
  crystalMultiplier: number;
  crystalDivisor: number;
  resources: PartialResources;
}
export interface MissionRewardProfile {
  firstClear: MissionRewardTier;
  repeat: MissionRewardTier;
  score: { perCrystal: number; perSupply: number; parSeconds: number; perSecondUnderPar: number };
}
export interface MissionRules {
  minRunSeconds: number; maxRunSeconds: number; maxCrystals: number; maxSupplies: number;
  maxCheckpoints: number; rewardedRepeatsPerDay: number;
  firstClear: MissionRewardTier; repeat: MissionRewardTier;
  score: { perCrystal: number; perSupply: number; parSeconds: number; perSecondUnderPar: number };
  byMission: Partial<Record<MissionId, MissionRewardProfile>>;
}
export type MissionUnlock =
  | { kind: 'activity'; count: number; label: string }
  | { kind: 'mission'; id: MissionId; clears: number; label: string };
export interface MissionConfig {
  id: MissionId; title: string; genre: string; region: RegionId; playable: boolean;
  recommendedLevel: number; pitch: string; rewardTypes: (ResourceId | 'creature')[];
  level?: string;            // present on playable missions
  unlock?: MissionUnlock;    // present on playable missions
  creature?: CreatureId | null; // present when first clear discovers a companion
}
```

---

## Endpoints

### `GET /health` — public
`200 { "ok": true, "stage": "dev" }`

### `GET /config` — public, cache 5 min
Static game catalog so the UI can render costs, previews, lore.
```json
{
  "version": "2026-12-19",
  "activityTypes": [{ "id": "walk", "label": "Walk", "attribute": "exploration", "minDuration": 5, "maxDuration": 180 }],
  "rewardRules": { "baseXP": 20, "xpPerMinute": 2, "maxRewardMinutes": 120, "dailyXPCap": 300, "dailyActivityCap": 10 },
  "levels": [0, 100, 250, 450, 700, 1000, 1350, 1750, 2200, 2700],
  "resources": [{ "id": "timber", "name": "Timber", "description": "Used to repair cabins and workshops." }],
  "structures": [{ "id": "cabin", "name": "Guardian's Cabin", "stages": ["Frozen", "Repaired", "Warm & Lit"], "costs": [{ "timber": 6 }, { "timber": 4, "warmstone": 2 }], "prerequisite": null }],
  "creatures": [{ "id": "snowfox", "name": "Snowfox", "rarity": "Common", "habitat": "frostwood", "affinity": ["walk", "hike"], "lore": "Curious, quick…", "hint": "Rumoured to live near the Frostwood trail…" }],
  "missionRules": {
    "minRunSeconds": 25, "maxRunSeconds": 1800, "maxCrystals": 12, "maxSupplies": 3,
    "maxCheckpoints": 2, "rewardedRepeatsPerDay": 3,
    "firstClear": { "xp": 50, "crystalMultiplier": 1, "crystalDivisor": 1, "resources": { "warmstone": 2, "guildTokens": 5 } },
    "repeat": { "xp": 15, "crystalMultiplier": 1, "crystalDivisor": 2, "resources": { "guildTokens": 1 } },
    "score": { "perCrystal": 100, "perSupply": 250, "parSeconds": 120, "perSecondUnderPar": 5 },
    "byMission": {
      "rescue-trail": { "firstClear": { "xp": 50, "crystalMultiplier": 1, "crystalDivisor": 1, "resources": { "warmstone": 2, "guildTokens": 5 } }, "repeat": { "xp": 15, "crystalMultiplier": 1, "crystalDivisor": 2, "resources": { "guildTokens": 1 } }, "score": { "perCrystal": 100, "perSupply": 250, "parSeconds": 120, "perSecondUnderPar": 5 } },
      "sleigh-rush": { "firstClear": { "xp": 40, "crystalMultiplier": 0, "crystalDivisor": 1, "resources": { "timber": 4, "guildTokens": 8 } }, "repeat": { "xp": 12, "crystalMultiplier": 0, "crystalDivisor": 1, "resources": { "guildTokens": 2 } }, "score": { "perCrystal": 150, "perSupply": 200, "parSeconds": 90, "perSecondUnderPar": 6 } },
      "workshop-siege": { "firstClear": { "xp": 45, "crystalMultiplier": 0, "crystalDivisor": 1, "resources": { "timber": 3, "warmstone": 1, "guildTokens": 4 } }, "repeat": { "xp": 12, "crystalMultiplier": 0, "crystalDivisor": 1, "resources": { "guildTokens": 2 } }, "score": { "perCrystal": 100, "perSupply": 250, "parSeconds": 100, "perSecondUnderPar": 5 } },
      "lost-dispatch": { "firstClear": { "xp": 45, "crystalMultiplier": 1, "crystalDivisor": 2, "resources": { "guildTokens": 5 } }, "repeat": { "xp": 12, "crystalMultiplier": 1, "crystalDivisor": 3, "resources": { "guildTokens": 1 } }, "score": { "perCrystal": 80, "perSupply": 350, "parSeconds": 120, "perSecondUnderPar": 4 } },
      "gift-frenzy": { "firstClear": { "xp": 45, "crystalMultiplier": 0, "crystalDivisor": 1, "resources": { "timber": 2, "guildTokens": 6 } }, "repeat": { "xp": 12, "crystalMultiplier": 0, "crystalDivisor": 1, "resources": { "guildTokens": 2 } }, "score": { "perCrystal": 90, "perSupply": 300, "parSeconds": 100, "perSecondUnderPar": 5 } }
    }
  },
  "missions": [
    { "id": "rescue-trail", "title": "Frozen North Rescue Trail", "genre": "Platformer / adventure", "region": "frostwood", "playable": true, "recommendedLevel": 1, "pitch": "…", "rewardTypes": ["crystal", "warmstone", "guildTokens", "creature"], "level": "rescue-trail-v1", "unlock": { "kind": "activity", "count": 1, "label": "Log any activity to open Frostwood Forest." }, "creature": "snowfox" },
    { "id": "sleigh-rush", "title": "Sleigh Rush", "genre": "Frost trail sprint", "region": "blizzard-peaks", "playable": true, "recommendedLevel": 1, "pitch": "…", "rewardTypes": ["timber", "guildTokens"], "level": "sleigh-rush-v1", "unlock": { "kind": "mission", "id": "rescue-trail", "clears": 1, "label": "Clear the Rescue Trail to open Blizzard Peaks." }, "creature": null },
    { "id": "workshop-siege", "title": "Workshop Under Siege", "genre": "Tower defense", "region": "emberforge", "playable": true, "recommendedLevel": 2, "pitch": "…", "rewardTypes": ["timber", "warmstone", "guildTokens"], "level": "workshop-siege-v1", "unlock": { "kind": "mission", "id": "sleigh-rush", "clears": 1, "label": "Clear Sleigh Rush to defend the workshop." }, "creature": null },
    { "id": "lost-dispatch", "title": "The Lost Dispatch", "genre": "Puzzle / escape room", "region": "emberforge", "playable": true, "recommendedLevel": 2, "pitch": "…", "rewardTypes": ["crystal", "guildTokens"], "level": "lost-dispatch-v1", "unlock": { "kind": "mission", "id": "workshop-siege", "clears": 1, "label": "Defend the workshop to uncover the lost dispatch." }, "creature": null },
    { "id": "gift-frenzy", "title": "Gift Factory Frenzy", "genre": "Time management", "region": "emberforge", "playable": true, "recommendedLevel": 2, "pitch": "…", "rewardTypes": ["timber", "guildTokens"], "level": "gift-frenzy-v1", "unlock": { "kind": "mission", "id": "lost-dispatch", "clears": 1, "label": "Recover the dispatch to open the gift factory." }, "creature": null }
  ],
  "regions": [
    { "id": "emberforge", "name": "Emberforge Village", "lore": "…", "comingSoon": false },
    { "id": "frostwood", "name": "Frostwood Forest", "lore": "…", "comingSoon": false },
    { "id": "blizzard-peaks", "name": "Blizzard Peaks", "lore": "…", "comingSoon": false }
  ]
}
```

### `POST /players` — create Guardian
Request:
```json
{ "displayName": "Aanya", "avatar": "guardian-2", "preferredActivities": ["walk", "yoga"] }
```
Validation: `displayName` 2–20 chars, letters/digits/space/`-_`; `avatar` in allowed list (`guardian-1`…`guardian-4`); `preferredActivities` 0–6 valid types.
Response `201`: `{ "snapshot": PlayerSnapshot }`
Errors: `409 PLAYER_EXISTS` (returns snapshot in `details` is **not** required — client should just call `GET /players/me`).

### `GET /players/me`
`200 { "snapshot": PlayerSnapshot }` · `404 PLAYER_NOT_FOUND` → frontend routes to Guardian setup.
Side effect: updates `lastSeenAt` (computes `welcomeBack` **before** updating).

### `POST /activities` — log activity
Request:
```json
{ "clientActivityId": "01JFA9V8K2ZQ3M4X5Y6Z7A8B9C", "type": "walk", "durationMin": 20, "distanceKm": 1.6, "note": "park loop" }
```
Validation: see `02-GAME-DESIGN.md §3.1`. `clientActivityId` = 26-char ULID.

Response `201`:
```json
{
  "activity": { "activityId": "01JFA9…", "activityType": "walk", "durationMin": 20, "distanceKm": 1.6, "note": "park loop", "awardedXP": 60, "resources": { "timber": 2 }, "capped": false, "createdAt": "…" },
  "reward": { "xp": 60, "resources": { "timber": 2 }, "bond": null, "capped": false, "message": "+60 XP · +2 Timber — the Frostwood trail is thawing!" },
  "levelUp": null,
  "unlocks": [{ "kind": "region", "id": "frostwood", "message": "Frostwood Forest is now open!" }],
  "duplicate": false,
  "snapshot": { }
}
```
- `levelUp`: `{ "from": 1, "to": 2 }` or `null`.
- Duplicate `clientActivityId` → `200` with same shape, `duplicate: true`, `reward` zeros.
- `429 DAILY_LIMIT` when 10 activities already logged today.

### `GET /activities?limit=20`
`200 { "items": ActivityRecord[] }` newest first. `limit` 1–50.

### `GET /world`
Convenience alias returning `{ regions, structures, missions }` from the snapshot. (Frontend may just use the snapshot.)

### `POST /expeditions/{missionId}/start`
All five IDs in `MissionId` are playable once their unlock is met. Other IDs → `403 LOCKED`. A locked mission or its region → `403 LOCKED` with the mission's unlock label. Unlock chain: `rescue-trail` (after 1 activity) → `sleigh-rush` (after 1 Rescue Trail clear) → `workshop-siege` → `lost-dispatch` → `gift-frenzy` (each after 1 clear of the previous mission). A region opens when any mission in it opens.
Response `201`: `{ "runId": "01JFAB…", "startedAt": "…", "level": "rescue-trail-v1" | "sleigh-rush-v1" | "workshop-siege-v1" | "lost-dispatch-v1" | "gift-frenzy-v1" }`

### `POST /expeditions/{missionId}/complete`
Request:
```json
{ "runId": "01JFAB…", "completed": true, "crystalsCollected": 9, "suppliesCollected": 3, "checkpointsReached": 2, "clientTimeMs": 74210 }
```
Response `200`:
```json
{
  "result": { "completed": true, "score": 1880, "firstClear": true, "newBest": true, "seconds": 74 },
  "reward": { "xp": 50, "resources": { "crystal": 9, "warmstone": 2, "guildTokens": 5 } },
  "discoveredCreature": { "creatureId": "snowfox", "name": "Snowfox" },
  "levelUp": { "from": 1, "to": 2 },
  "snapshot": { }
}
```
Errors: `409 RUN_INVALID` (unknown run, wrong mission, too fast/old, bad ranges), `409 ALREADY_CLAIMED`.
`completed: false` → `200` with zero reward, run marked `ABANDONED`.
Server uses **server time** (`now − startedAt`) for scoring; `clientTimeMs` is logged only. Score and rewards come from `missionRules.byMission[missionId]`; the request above is the Rescue Trail example. Sleigh Rush uses its own profile and never discovers a creature. Rewarded repeat counters are per mission (max 3 per UTC day each), while best score and clears are stored per mission.

### `GET /creatures`
`200 { "owned": OwnedCreature[], "catalog": [ {id, name, rarity, habitat, discovered: bool, hint} ] }`

### `POST /creatures/{creatureId}/equip`
`200 { "snapshot": … }` · `404 NOT_FOUND` if not owned.

### `POST /structures/{structureId}/restore`
Request: `{ "expectedStage": 0 }`
Response `200`:
```json
{
  "structure": { "structureId": "cabin", "from": 0, "to": 1, "stageName": "Repaired" },
  "spent": { "timber": 6 },
  "discoveredCreature": null,
  "message": "The cabin's door swings open again. Smoke curls from the chimney.",
  "snapshot": { }
}
```
Errors: `409 INSUFFICIENT_RESOURCES` (with `details.missing`), `409 STAGE_CONFLICT` (stale UI — client should refetch), `403 LOCKED` (prerequisite), `400 VALIDATION_ERROR` (already max stage).

### `GET /community` — stretch
`200 { "totalRestorations": 42, "totalActivities": 310, "milestone": { "target": 100, "label": "Light the Festival Tree" } }`

### `POST /companion/chat` — stretch
See `16-STRETCH-AI-COMPANION.md`.

---

## Curl smoke test
```bash
API=https://abc123.execute-api.ap-south-1.amazonaws.com
TOKEN=<paste access token from browser devtools: localStorage CognitoIdentityServiceProvider.*.accessToken>

curl -s $API/health
curl -s -H "Authorization: Bearer $TOKEN" $API/players/me | jq .snapshot.profile
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"clientActivityId":"01JFA9V8K2ZQ3M4X5Y6Z7A8B9C","type":"walk","durationMin":20}' \
  $API/activities | jq '.reward, .duplicate'
# run the same command again → duplicate:true, reward 0
```
