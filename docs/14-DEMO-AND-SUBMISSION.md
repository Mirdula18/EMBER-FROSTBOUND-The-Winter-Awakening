# 14 — Demo & Submission

## 1. Three-minute demo script

Record on the **deployed demo URL** with a **fresh account** (or one reset with `scripts/reset_player.py`). Browser at 1280×800, zoom 110%, sound on for the game section only. Rehearse twice.

| Time | Show | Say (approx.) |
|---|---|---|
| 0:00–0:20 | Landing → dashboard (pre-created fresh Guardian) | "Winter break. You want to move more, but step counters feel like homework and punish you for resting. EMBER: Frostbound turns movement into a winter adventure — and never takes progress away." |
| 0:20–0:45 | Log a 20-min walk → XP count-up, +2 Timber, **"Frostwood Forest is now open!"** | "I went for a walk. The server calculates the reward — 60 XP and 2 timber — and my walk thaws the forest trail." |
| 0:45–1:00 | Map → Frostwood → Expedition detail | "Every activity type feeds a different part of the kingdom. Walking explores. Here's the expedition it unlocked." |
| 1:00–1:40 | Play Frozen North Rescue Trail (pre-practised, ~35 s on-screen; speed-cut if needed) | "The mini-game is a mission in the same world — ice, gaps, falling icicles — and I'm rescuing someone at the summit." |
| 1:40–2:00 | Results → **Snowfox joins you!** | "The backend validates the run, grants crystals and warmstone once — replaying the request does nothing — and Snowfox joins as my companion." |
| 2:00–2:25 | Settlement → Restore cabin → **thaw animation** → hard refresh → still restored | "I spend timber to restore the cabin. Watch it thaw. Refresh — it's all persisted in DynamoDB." |
| 2:25–2:40 | Game Hub (4 Coming soon cards) | "The Winter Game Hub connects every future mode to the same economy — Sleigh Rush, Workshop Under Siege, The Lost Dispatch, Gift Factory Frenzy are on the roadmap, clearly labelled." |
| 2:40–3:00 | Architecture diagram → CloudWatch metrics screenshot | "Built on AWS: Amplify, Cognito, API Gateway HTTP API, Python Lambda, DynamoDB transactions for idempotent rewards, S3 + CloudFront, CloudWatch. Move in the real world — bring a winter world to life." |

**Backup plan:** keep a pre-recorded clip of the game run; if live demo breaks, cut to it. Keep a second already-progressed account logged in in another tab.

## 2. Pitch (submission description)

**Short pitch**
EMBER: FROSTBOUND turns everyday movement into a winter adventure. Players explore a frozen fantasy kingdom, discover creature companions, complete arcade missions, and restore abandoned settlements. Walking, running, cycling, strength, and yoga each power a different part of the world, while the Winter Game Hub's missions feed the same progression. Unlike punitive fitness apps, Frostbound never takes progress away for resting. The goal is simple: make moving in the real world feel like helping a world come alive.

**Problem**
Activity tracking often focuses on numbers without meaning, and streak mechanics punish breaks. During winter break, people want to move more but lack an engaging reason to.

**Solution**
A persistent, server-authoritative game where self-reported activity becomes visible progress: trails open, companions appear, frozen cabins thaw.

**Differentiators**
- **Activity → world:** each movement type has a meaningful in-world role.
- **Connected hub:** every mini-game is a mission in the same kingdom and economy.
- **Visible impact:** the settlement transforms from frozen to warm.
- **Compassionate gamification:** no decay, no streaks, no guilt.
- **Server-authoritative rewards:** idempotent, capped, transactional on AWS.

**Tagline:** *Move in the real world. Bring a winter world to life.*

## 3. How we used AWS (submission section)
| Service | How |
|---|---|
| AWS Amplify Hosting | CI/CD for the React + Vite SPA from GitHub, branch previews |
| Amazon Cognito | Email sign-up/sign-in; `sub` is the player ID |
| Amazon API Gateway (HTTP API) | JWT authorizer, CORS, throttling, access logs |
| AWS Lambda (Python 3.12) | Reward engine, mission validation, restoration rules (Powertools) |
| Amazon DynamoDB | Single-table player state; `TransactWriteItems` + conditions for idempotent rewards and atomic spending; TTL for runs |
| Amazon S3 + CloudFront | Game sprites, art, and audio via Origin Access Control |
| Amazon CloudWatch | Structured logs, custom EMF metrics, error alarm, dashboard |
| AWS SAM | Infrastructure as code for the whole backend |

## 4. Submission checklist
- [ ] Public GitHub repo, `main` tagged `v1.0-demo`
- [ ] README: problem, user, solution, features, **implemented vs preview vs roadmap**, AWS usage, setup, env vars, limitations
- [ ] Architecture diagram (export the mermaid from `03-ARCHITECTURE.md` to PNG and add to README)
- [ ] 3-minute demo video (YouTube unlisted / Vimeo), link in README
- [ ] Deployed URL + **judge demo account** credentials in the submission form only (not in the public repo, unless the rules require it — then use a throwaway account)
- [ ] Screenshots: dashboard, game, results, settlement before/after, hub, CloudWatch
- [ ] `assets/CREDITS.md` complete
- [ ] No secrets in repo history (`git log -p | grep -i secret` sanity check)
- [ ] Known limitations stated: self-reported activity, basic anti-cheat, single-player world
- [ ] Re-read the official hackathon rules for required fields, video length, and deadlines (time zone!)

## 5. Judge Q&A prep
| Likely question | Answer |
|---|---|
| "Can't people just lie about activity?" | Yes — it's self-reported and labelled so. We cap rewards per day so lying gives little advantage, and the game is single-player and non-competitive. Verified integrations (with consent) are Phase 2. |
| "Why not track steps automatically?" | Browsers can't reliably count steps in the background. A companion app/health integration is on the roadmap. |
| "How do you stop duplicate rewards?" | Client idempotency key + DynamoDB conditional write in the same transaction as the reward. Replay = no-op. |
| "Why one Lambda?" | Fastest to build and deploy in 2 days, one cold start, shared domain code. We'd split by domain for least-privilege later. |
| "Why no streaks?" | Streaks make people quit after missing a day. We reward showing up, never punish rest. |
| "What's next?" | More hub modes on the same economy, shared community restoration goals, verified activity integrations. |
