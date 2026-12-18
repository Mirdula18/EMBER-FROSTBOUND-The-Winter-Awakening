# EMBER: FROSTBOUND — The Winter Awakening

> **Move in the real world. Bring a winter world to life.**

EMBER: FROSTBOUND is a browser-based winter adventure where real-world activity (walking, running, cycling, strength, yoga/mobility) powers progress in a frozen fantasy kingdom. Players log activity, earn XP and resources, play missions in the **Winter Game Hub**, discover creature companions, and restore abandoned settlements. **Progress never decays. Breaks are always safe.**

Built for **AWS Winter Hacks 2026** as a **2-day MVP**.

---

## The one thing the MVP must prove

> A player logs a walk → earns XP and timber → Frostwood Forest unlocks → they complete **Frozen North Rescue Trail** → **Snowfox** joins them → they spend resources to **restore the cabin** → they refresh the browser and **everything is still there**. The world visibly looks different because of what they did.

Everything else is a clearly labelled preview or roadmap item.

---

## Tech stack

| Layer | Technology |
|---|---|
| Website | React + Vite + TypeScript |
| Styling | Tailwind CSS (v4) |
| Mini-game | Phaser 3 (Arcade Physics) |
| Hosting | AWS Amplify Hosting |
| Authentication | Amazon Cognito (User Pool) |
| API | Amazon API Gateway HTTP API (JWT authorizer) |
| Backend | AWS Lambda + Python 3.12 (AWS Lambda Powertools) |
| Database | Amazon DynamoDB (single table, on-demand) |
| Game assets | Amazon S3 (+ CloudFront) |
| Monitoring | Amazon CloudWatch (logs, metrics, alarms) |
| Infra as code | AWS SAM (`backend/template.yaml`) |

---

## Documentation map

Read in this order. Every doc is written so a teammate (or an AI coding assistant) can build from it directly.

| # | File | What it answers |
|---|---|---|
| 0 | [AGENTS.md](AGENTS.md) | Rules for AI coding assistants working in this repo |
| 0 | [CONTRIBUTING.md](CONTRIBUTING.md) | Git workflow, branches, PR checklist, definition of done |
| 1 | [docs/01-PRODUCT-SPEC.md](docs/01-PRODUCT-SPEC.md) | Problem, user, promise, MVP scope (Must / Should / Stretch) |
| 2 | [docs/02-GAME-DESIGN.md](docs/02-GAME-DESIGN.md) | World, regions, economy numbers, rewards, creatures, structures |
| 3 | [docs/03-ARCHITECTURE.md](docs/03-ARCHITECTURE.md) | System diagram, request flows, key decisions |
| 4 | [docs/04-DATA-MODEL.md](docs/04-DATA-MODEL.md) | DynamoDB single-table design, items, transactions |
| 5 | [docs/05-API-SPEC.md](docs/05-API-SPEC.md) | Every endpoint with request/response JSON and errors |
| 6 | [docs/06-FRONTEND.md](docs/06-FRONTEND.md) | Routes, screens, components, state, Tailwind theme |
| 7 | [docs/07-MINIGAME-PHASER.md](docs/07-MINIGAME-PHASER.md) | Frozen North Rescue Trail: level, controls, React bridge |
| 8 | [docs/08-BACKEND-LAMBDA.md](docs/08-BACKEND-LAMBDA.md) | Python structure, handlers, reward engine, idempotency |
| 9 | [docs/09-AWS-INFRA-DEPLOY.md](docs/09-AWS-INFRA-DEPLOY.md) | SAM template, Amplify, Cognito, S3, CloudWatch, env vars |
| 10 | [docs/10-SECURITY-PRIVACY.md](docs/10-SECURITY-PRIVACY.md) | Anti-exploit rules, IAM, privacy, responsible gamification |
| 11 | [docs/11-BUILD-PLAN-2-DAYS.md](docs/11-BUILD-PLAN-2-DAYS.md) | Hour-by-hour plan for 4 people, checkpoints, cut list |
| 12 | [docs/12-TESTING-ACCEPTANCE.md](docs/12-TESTING-ACCEPTANCE.md) | Acceptance tests, pytest plan, manual QA script |
| 13 | [docs/13-ASSETS-AND-UI-STYLE.md](docs/13-ASSETS-AND-UI-STYLE.md) | Art direction, asset list, naming, cheap visual tricks |
| 14 | [docs/14-DEMO-AND-SUBMISSION.md](docs/14-DEMO-AND-SUBMISSION.md) | 3-minute demo script, pitch, submission checklist |
| 15 | [docs/15-RISKS-AND-ROADMAP.md](docs/15-RISKS-AND-ROADMAP.md) | Risks, mitigations, post-hackathon phases |
| 16 | [docs/16-STRETCH-AI-COMPANION.md](docs/16-STRETCH-AI-COMPANION.md) | Optional Bedrock companion dialogue (only if core is done) |

---

## Repository layout

```
ember-frostbound/
├── README.md
├── AGENTS.md
├── CONTRIBUTING.md
├── amplify.yml                  # Amplify Hosting build spec (monorepo, appRoot: frontend)
├── docs/                        # All specs (this folder)
├── frontend/                    # React + Vite + TS + Tailwind + Phaser
│   ├── index.html
│   ├── vite.config.ts
│   ├── .env.example
│   ├── public/
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── router.tsx
│       ├── index.css            # Tailwind + @theme tokens
│       ├── lib/                 # api.ts, auth.ts, types.ts, ulid.ts
│       ├── components/          # shared UI (Button, Card, ResourcePill, Modal…)
│       ├── features/            # one folder per screen
│       │   ├── onboarding/
│       │   ├── dashboard/
│       │   ├── activity/
│       │   ├── map/
│       │   ├── hub/
│       │   ├── expedition/
│       │   ├── creatures/
│       │   ├── settlement/
│       │   └── profile/
│       └── game/                # Phaser code (no React inside)
│           ├── EventBus.ts
│           ├── PhaserGame.tsx
│           ├── config.ts
│           ├── levels/rescue-trail.json
│           └── scenes/ (PreloadScene.ts, TrailScene.ts, HudScene.ts)
├── backend/
│   ├── template.yaml            # SAM: HttpApi, Lambda, DynamoDB, Cognito, S3, CloudFront, alarms
│   ├── samconfig.toml
│   ├── requirements-dev.txt     # pytest, moto, boto3
│   ├── src/
│   │   ├── requirements.txt     # aws-lambda-powertools
│   │   ├── app.py               # Lambda entry + router
│   │   ├── routes/              # players.py, activities.py, world.py, expeditions.py, creatures.py, structures.py, config.py
│   │   ├── domain/              # game_config.py, rewards.py, progression.py, achievements.py, snapshot.py
│   │   └── repo/                # dynamo.py (all DynamoDB access lives here)
│   └── tests/
└── assets/                      # Source art/audio, synced to S3 on deploy
```

---

## Quick start (local)

### Prerequisites
- Node.js 20+ and npm
- Python 3.12 + `pip`
- AWS CLI v2 configured (`aws configure`) with an account you can deploy to
- AWS SAM CLI
- Git

### 1. Deploy the backend first (it creates Cognito + API)
```bash
cd backend
sam build
sam deploy --guided          # first time only; afterwards just `sam deploy`
```
Copy the stack **Outputs**: `ApiUrl`, `UserPoolId`, `UserPoolClientId`, `AssetsUrl`, `Region`.

### 2. Run the frontend
```bash
cd frontend
cp .env.example .env.local   # fill in values from the SAM outputs
npm install
npm run dev                  # http://localhost:5173
```

### 3. Deploy the frontend
Connect the repo to **AWS Amplify Hosting**, set the same `VITE_*` env vars in the Amplify console, push to `main`. See [docs/09-AWS-INFRA-DEPLOY.md](docs/09-AWS-INFRA-DEPLOY.md).

---

## Environment variables (frontend)

| Variable | Example | Source |
|---|---|---|
| `VITE_API_URL` | `https://abc123.execute-api.ap-south-1.amazonaws.com` | SAM output `ApiUrl` |
| `VITE_AWS_REGION` | `ap-south-1` | SAM output `Region` |
| `VITE_USER_POOL_ID` | `ap-south-1_XXXXXXX` | SAM output `UserPoolId` |
| `VITE_USER_POOL_CLIENT_ID` | `1h2j3k4l...` | SAM output `UserPoolClientId` |
| `VITE_ASSET_BASE_URL` | `https://d111.cloudfront.net` | SAM output `AssetsUrl` (or `/` for local `public/`) |

None of these are secrets. **Never put AWS access keys in the frontend.**

---

## What is real vs. preview (be honest in the demo)

| Feature | Status |
|---|---|
| Sign-up / sign-in (Cognito) | ✅ Real |
| Manual activity logging + server-calculated rewards | ✅ Real |
| Frostwood Forest + Frozen North Rescue Trail (Phaser) | ✅ Real, playable |
| Snowfox discovery + bond meter | ✅ Real |
| Cabin / Workshop / Sanctuary restoration | ✅ Real |
| Persistence across refresh / devices | ✅ Real (DynamoDB) |
| Sleigh Rush, Workshop Under Siege, The Lost Dispatch, Gift Factory Frenzy | 🔒 Hub cards marked **Coming soon** |
| Blizzard Peaks, Crystal Lake, Aurora Sanctuary | 🔒 Locked map previews |
| Automatic step/GPS tracking | ❌ Not in MVP (manual logging, clearly labelled) |
| AI companion dialogue | ⭐ Stretch only |

---

## Known limitations (state these in the submission)
- Activity is **self-reported** (manual entry). It is not verified and is not a medical or fitness measurement.
- Anti-cheat is **basic**: server-authoritative rewards, caps, idempotency keys, one-time claims. A full anti-cheat system is out of scope.
- Single-player world. Community restoration counter is a stretch goal.
- Daily caps reset at **00:00 UTC**.

## License
MIT (code). Third-party assets keep their own licenses — see `assets/CREDITS.md`.
