# 11 — 2-Day Build Plan

The original blueprint planned 3 days. We have **2**. The scope is the same vertical slice; what changes is **parallelism from hour 1**, **mock-first integration**, and a **hard feature freeze**.

## 0. Team roles (4 people)
| Role | Owner | Owns |
|---|---|---|
| **FE** — Frontend / integration lead | Member 1 | Vite app, routing, auth UI, all screens, API client, Amplify |
| **GAME** — Game developer | Member 2 | Phaser Rescue Trail, EventBus bridge, game assets/audio |
| **BE** — Backend / AWS | Member 3 | SAM template, Lambda, DynamoDB, Cognito, CloudFront/S3, CloudWatch, deploys |
| **SYS** — Game systems / content / QA | Member 4 | `game_config.py`, reward/snapshot domain code + tests, all copy, structure/creature art, QA, README, demo video |

> **3 people?** SYS work splits: domain code → BE, art/copy → GAME, QA/README → FE. Cut Should-haves earlier.
> **2 people?** One FE+GAME, one BE+SYS. Drop CloudFront (use `public/`), drop Workshop/Sanctuary art (CSS filters), Should-haves cut entirely.

## 1. Pre-flight (night before, 60 min, everyone)
- [ ] Read README + docs 01, 02, 05.
- [ ] AWS account access works for all 4; region chosen; budget alarm set.
- [ ] GitHub repo created with this `docs/` folder, `AGENTS.md`, `CONTRIBUTING.md`, `.gitignore`.
- [ ] Node 20, Python 3.12, AWS CLI, SAM CLI installed and `aws sts get-caller-identity` works.
- [ ] Collect placeholder assets (see `13-ASSETS`) into `assets/`.

---

## DAY 1 — Foundation → "log activity and see it persist on AWS"

| Time | FE | GAME | BE | SYS |
|---|---|---|---|---|
| **09:00–09:45** | **Kickoff (all):** walk the demo loop, freeze `05-API-SPEC` types, agree branch names, create `types.ts` and `game_config.py` stubs. | ← | ← | ← |
| 09:45–12:30 | Vite + Tailwind + router + layout shell + theme; `api.ts` with **mock mode** (`VITE_USE_MOCKS=1` returns fixture snapshots) | Phaser boot in React (`PhaserGame.tsx`, EventBus), player movement + jump with coyote/buffer on flat test level | SAM skeleton: table, Cognito, HttpApi + JWT, one Lambda with `/health` + `/config`; **first `sam deploy` by 11:00** | `game_config.py` complete; `rewards.py` + `progression.py` + unit tests; fixture snapshots JSON for FE mocks |
| **12:30 — Checkpoint 1** | ✅ Shell renders with mocks · ✅ `/health` live on AWS · ✅ Phaser canvas mounts/unmounts cleanly · ✅ reward tests green | | | |
| 12:30–13:15 | Lunch | | | |
| 13:15–16:30 | Amplify Auth config + `/auth` (Authenticator, themed) + `/setup` + dashboard UI; **Amplify Hosting connected** | Level JSON loader; platforms (snow/ice), camera, parallax, crystals + supplies pickups, HUD scene | `POST /players`, `GET /players/me`, `POST /activities` (transaction + idempotency + caps), Powertools logging | `snapshot.py` (full builder incl. nextGoal, achievements, regions) + tests; write all UI copy (onboarding, toasts, errors, lore) in `copy.md` |
| **16:30 — Checkpoint 2** (integrate) | FE switches from mocks → **real dev API**: sign up → setup → dashboard → log activity → refresh shows same XP | | | |
| 16:30–20:00 | Activity log screen (preview, toasts, level-up, unlock banner), Map screen | Checkpoints, gaps + respawn, icicles, snowball, goal + rescue animation, `run-finished` event | `GET /activities`, `POST /expeditions/{id}/start` + `/complete`, `RUN` TTL; CloudWatch alarm; add Amplify URL to CORS | Structure art (3 × 3 stages, or CSS-filter plan), creature art (Snowfox, Frost Owl, silhouettes), hub card art |
| 20:00–20:30 | Dinner | | | |
| 20:30–22:30 | Hub screen + Expedition detail + Play route wired to `/start` | Full 3-section level built; playtest with 2 teammates; tune difficulty | `POST /structures/{id}/restore`, `POST /creatures/{id}/equip`, `/world`; moto route tests | QA pass on Day-1 features against `12-TESTING`; file bugs as GitHub issues |
| **22:30 — Checkpoint 3 / Day-1 exit** | Deployed on Amplify (dev API): **sign up → setup → log activity → XP/resources persist after refresh**. Game playable locally. All endpoints exist on dev. | | | |

**Day-1 exit criteria (must all be true before sleeping):**
- [ ] Acceptance tests A1–A4 pass on the deployed site (see `12-TESTING`).
- [ ] `main` is green and deployed.
- [ ] Every endpoint in the spec responds on dev (even if UI isn't wired).

---

## DAY 2 — Gameplay loop → polish → demo

| Time | FE | GAME | BE | SYS |
|---|---|---|---|---|
| **09:00–09:15** | Stand-up: Day-1 bugs, today's order | ← | ← | ← |
| 09:15–12:00 | Results screen (score, rewards, **Snowfox reveal**), Settlement screen (restore + thaw animation), Creatures screen | Integrate real art + SFX; touch controls (Should); pause/quit; guard `run-finished` once; perf check | Deploy **demo** stack; bug fixes from FE integration; `CONFLICT_RETRY` path; metrics; reset-player script | Asset upload to S3/CloudFront (or `public/`); test economy on demo loop (numbers add up: 4+2=6 timber → cabin) |
| **12:00 — Checkpoint 4** | 🎯 **Full loop works end-to-end on the deployed URL**: walk → Frostwood → trail → Snowfox → cabin → refresh. | | | |
| 12:00–12:45 | Lunch | | | |
| 12:45–15:00 | **Should-haves** in order: welcome-back modal, profile + history + achievements, mobile layout pass, sound toggle | Game polish: particles, rescue animation, results juice | Security checklist (`10-SECURITY` §7), CloudWatch dashboard screenshot, architecture diagram export | Full QA run (all acceptance tests on 375px + desktop), README limitations, demo judge account created |
| **15:00 — 🧊 FEATURE FREEZE** | Only bug fixes after this. No new features, no refactors, no dependency upgrades. | | | |
| 15:00–17:00 | Bug fixes | Bug fixes | Bug fixes, final `demo` deploy, tag `v1.0-demo` | Record demo video (2 takes), screenshots |
| 17:00–18:30 | Submission page text, final README pass | Stretch only if 100% green: Lost Dispatch puzzle | Stretch only if 100% green: community counter or AI companion | Edit video, upload, fill submission form |
| **18:30** | **Submit** (leave ≥ 2 h buffer before the real deadline) | | | |

---

## 2. Integration rules
1. **Contract first.** `types.ts` and the API spec are frozen at 09:45 Day 1. Changes need BE + FE agreement and a doc update in the same PR.
2. **Mocks until 16:30 Day 1, real API after.** FE keeps mock mode for offline work but demos only use real API.
3. **Integrate at every checkpoint** (5 total). Nobody holds an unmerged branch through a checkpoint.
4. **One person deploys `demo`** (BE). Everyone can deploy `dev`.
5. **Snapshot is truth.** If a UI number disagrees with the snapshot, the UI is wrong.

## 3. Cut list (drop in this order if behind)
| If behind at… | Cut |
|---|---|
| Checkpoint 2 | Map becomes a simple list of region cards (no illustration) |
| Checkpoint 3 | Icicles + snowball → only gaps; Workshop/Sanctuary art → CSS filters over one image |
| Checkpoint 4 | Creatures screen → Snowfox card on dashboard only; equip endpoint unused; Frost Owl dropped |
| 14:00 Day 2 | All Should-haves; CloudFront (use `public/`) |
| Never cut | Cognito auth, activity → reward, the mini-game, Snowfox discovery, cabin restore, persistence, honest "Coming soon" labels |

## 4. Daily rituals
- **Stand-ups** 09:00 and after every checkpoint: 2 min per person — done / next / blocked.
- **Bug triage:** GitHub issues with labels `P0-demo-breaking`, `P1`, `P2`. Only P0/P1 after freeze.
- **Sleep.** Day-1 stops at 23:00. A rested team on Day 2 beats 3 extra tired hours.
