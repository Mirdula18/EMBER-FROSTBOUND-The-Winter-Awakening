# 12 — Testing & Acceptance

## 1. Acceptance tests (run on the **deployed** Amplify URL)

| ID | Test | Steps | Expected |
|---|---|---|---|
| A1 | New player | Sign up with a fresh email → confirm → sign in | Lands on Guardian setup |
| A2 | Profile | Create Guardian "Tester" | Dashboard shows Level 1, 0 XP, 4 timber, cabin Frozen |
| A3 | Activity reward | Log walk 20 min | +60 XP, +2 timber (6 total); Frostwood unlock banner |
| A4 | Persistence | Hard refresh (Ctrl/Cmd+Shift+R) | Same XP, timber, unlocks |
| A5 | Idempotency | In devtools, copy the `POST /activities` request as cURL and run it again | Response `duplicate: true`; inventory unchanged |
| A6 | Caps | Log 3 × 120-min activities | 1st: +260 XP · 2nd: partial (+40 XP, scaled resources) · 3rd: 0 reward with friendly message; all 3 still listed |
| A7 | Validation | Send `durationMin: 999` via cURL | 400 `VALIDATION_ERROR` |
| A8 | Mission start | Map → Frostwood → Rescue Trail → Start | Game loads; HUD shows 0/12, 0/3 |
| A9 | Mission complete | Finish the level | Results: completed, score, rewards; **Snowfox discovered** |
| A10 | One-time claim | Replay the `/complete` request | 409 `ALREADY_CLAIMED`; inventory unchanged |
| A11 | Too fast | Start a run, call `/complete` within 5 s via cURL | 409 `RUN_INVALID` |
| A12 | Creature persists | Refresh → Creatures | Snowfox present with bond tier |
| A13 | Restore | Settlement → Cabin → Restore | Cabin → Repaired, timber −6, art changes |
| A14 | Insufficient | Try Workshop with too little | Clear "need X more" message; inventory unchanged |
| A15 | Stage conflict | Two tabs open; restore cabin in tab 1; restore in tab 2 | Tab 2 shows "village changed — refreshed", no double spend |
| A16 | Locked chain | Open Hub and Map | 5 adventure cards; the next locked mission shows its real unlock text and no Play button; Crystal Lake and Aurora Sanctuary stay "Coming soon" |
| A17 | Auth isolation | Sign in as user B | Sees only B's data |
| A18 | No token | `curl $API/players/me` without header | 401 |
| A19 | Responsive | Chrome devtools 375 × 812 and 1280 × 800 | All screens usable; no horizontal scroll (game may letterbox) |
| A20 | Return visit | (Dev) set `lastSeenAt` 3 days back in DynamoDB console → reload | Welcome-back modal, no guilt copy |
| A21 | No decay | Wait / reload next day | Nothing lost |
| A22 | Game cleanup | Start game → navigate to Dashboard → back to Play | Exactly one canvas; no double audio |
| A23 | Sleigh Rush | After first Rescue Trail clear → Map → Blizzard Peaks → Sleigh Rush → Start → ride to the sleigh | Dedicated auto-runner loads (sled moves on its own, jump/brake/burst controls); first clear grants timber + guild tokens, no crystal, no creature; Blizzard Peaks stays open after refresh |
| A24 | Workshop Under Siege | After Sleigh Rush clear → Hub → Workshop Under Siege → Start → place sentries and clear 3 waves | Lane defence scene loads; first clear grants timber, warmstone and guild tokens, no crystal; no Play button before Sleigh Rush is cleared |
| A25 | The Lost Dispatch | After Workshop clear → Start → repeat 5 rune signals | Puzzle scene loads; first clear grants crystal and guild tokens; a third mistake ends the attempt with no punishment copy |
| A26 | Gift Factory Frenzy | After Dispatch clear → Start → drag 12 gifts into matching bins | Sorting scene loads; first clear grants timber and guild tokens; stats stay within 12 crystals / 3 supplies / 2 checkpoints |

**Demo gate:** A1–A4, A8, A9, A12, A13, A16, A23–A26 must pass on the final deployment. All others should pass.

## 2. Backend unit tests (pytest)

`tests/test_rewards.py`
- walk 20 min, xp_today 0 → xp 60, timber 2, capped False
- walk 5 min → xp 30, timber 1 (units floor-to-min 1)
- 180 min → counts 120 → xp 260
- strength 30 min → timber 6
- cycle 30 min → timber 3, crystal 1
- run 40 min → timber 4, guildTokens 2
- yoga 10 min → warmstone 1
- xp_today 280, walk 20 → xp 20, resources scaled (timber floor(2×20/60)=0 → omitted), capped True
- xp_today 300 → xp 0, resources {}, capped True
- bond: equipped snowfox + walk 20 → 6; + strength 20 → 2; none equipped → 0

`tests/test_progression.py`
- level_for(0)=1, 99→1, 100→2, 249→2, 250→3, 2700→10, 99999→10
- bond_tier boundaries 0/24/25/49/50/74/75/99/100

`tests/test_rewards.py`
- score(9 crystals, 3 supplies, 74 s) = 900 + 750 + 230 = 1880
- Sleigh Rush score(8 crystals, 3 supplies, 40 s) = 1200 + 600 + 300 = 2100
- first clear reward includes snowfox; repeat with 0 left → zeros
- Sleigh Rush first clear grants timber + guild tokens and no creature
- three new missions use their own score profiles and stay inside existing resources

`tests/test_game_config.py`
- all five missions playable, each with a `byMission` reward profile and `level`
- unlock chain `rescue-trail → sleigh-rush → workshop-siege → lost-dispatch → gift-frenzy`

`tests/test_snapshot.py`
- fresh profile fixture → nextGoal "Log any activity…", frostwood LOCKED, rescue-trail LOCKED
- after one activity → frostwood AVAILABLE, rescue-trail AVAILABLE
- cabin stage 0 + 6 timber → canAfford True, nextGoal mentions cabin
- sanctuary locked until snowfox owned
- new missions unlock one after another; Emberforge opens with its first playable mission
- achievements computed correctly

`tests/test_routes_moto.py` (with `moto.mock_aws`)
- create player → snapshot shape matches spec keys
- double create → 409 PLAYER_EXISTS
- activity duplicate → second response duplicate true, inventory same
- restore insufficient → 409 + inventory same
- complete run replay → 409 ALREADY_CLAIMED

Run: `cd backend && PYTHONPATH=src pytest -q`

## 3. Frontend checks
- `npm run build` must pass (TypeScript strict).
- `npm run lint` (oxlint).
- Optional: Vitest for `estimateReward()` preview helper to match backend numbers for the same inputs.

## 4. Manual QA script (SYS runs before freeze, ~20 min)
1. Fresh incognito window → full demo loop (A1–A4, A8–A9, A12–A13) on desktop.
2. Same on mobile viewport.
3. Kill network mid-`/complete` (devtools Offline) → Retry button works and doesn't double-reward.
4. Spam-click Restore → only one stage change.
5. Check browser console: no errors, no warnings about keys.
6. Check CloudWatch: no ERROR logs during the run.
7. Read every visible string once for tone (no guilt, no health claims).

## 5. Bug severity
| Label | Meaning | Fix when |
|---|---|---|
| `P0-demo-breaking` | Demo loop step fails or data lost | Immediately, drop everything |
| `P1` | Visible bug on demo path, workaround exists | Before freeze / during bug-fix window |
| `P2` | Off-path or cosmetic | Only if time remains |
