# AGENTS.md — Instructions for AI coding assistants

This file tells any AI coding assistant (Claude Code, Copilot, Cursor, etc.) how to work in this repo. Humans should read it too — it is the short version of every rule that matters.

## 1. Read before writing code
1. `README.md` — what we are building and the one demo loop that must work.
2. `docs/05-API-SPEC.md` — **the contract**. Frontend and backend both follow it exactly.
3. `docs/04-DATA-MODEL.md` — DynamoDB keys and transactions.
4. `docs/02-GAME-DESIGN.md` — all numbers (XP, caps, costs). Never invent new numbers in code; put them in `backend/src/domain/game_config.py`.
5. The doc for the area you are touching (`06-FRONTEND`, `07-MINIGAME-PHASER`, `08-BACKEND-LAMBDA`, `09-AWS-INFRA-DEPLOY`).

## 2. Non-negotiable rules
- **Server is authoritative.** The client never sends XP, resource totals, stages, or "reward amounts". It sends *actions* (log activity, complete run, restore structure). Lambda computes results.
- **Every mutation is idempotent or conditional.** Activities use `clientActivityId`; mission completion uses `runId`; restoration uses `expectedStage`. Use DynamoDB `TransactWriteItems` with `ConditionExpression`.
- **Every mutation returns the full `PlayerSnapshot`.** The frontend replaces its cache with it. No client-side recomputation of state.
- **Player identity comes from the JWT** (`sub` claim via `request_context.authorizer.jwt_claim`). Never accept `playerId` from the body or path.
- **No punishment mechanics.** No streaks that break, no decay, no negative XP, no lost items, no "you missed a day" copy.
- **No health claims.** Copy says "activity", "movement", "adventure" — never "calories burned", "fitness score", or medical language.
- **No secrets in the repo or the frontend bundle.** Frontend env vars are `VITE_*` public IDs only.
- **Do not change the API contract silently.** If an endpoint shape must change, update `docs/05-API-SPEC.md` and `frontend/src/lib/types.ts` in the same commit.
- **Locked / preview features must look locked.** Never render a "Play" button for a mode that is not playable.

## 3. Code conventions

### Frontend (`frontend/`)
- TypeScript strict mode. No `any` in committed code unless commented why.
- All HTTP goes through `src/lib/api.ts`. Components never call `fetch` directly.
- Server state: TanStack Query. Query key for the snapshot is `['snapshot']`. Mutations call `queryClient.setQueryData(['snapshot'], res.snapshot)`.
- Tailwind only (no CSS modules). Use theme tokens from `src/index.css` (`bg-frost-900`, `text-ember-400`…), not raw hex.
- One folder per screen under `src/features/`. Shared UI in `src/components/`.
- Phaser code lives only under `src/game/` and talks to React only through `EventBus`.

### Backend (`backend/src/`)
- Python 3.12, type hints everywhere, `ruff` formatting.
- Routes are thin: parse → validate → call domain → call repo → return snapshot.
- **All DynamoDB calls live in `repo/dynamo.py`.** Domain code is pure Python and unit-testable without AWS.
- Convert `Decimal` from DynamoDB to `int` in the repo layer before returning.
- Use Powertools `Logger` (structured JSON). Never log tokens, emails, or activity notes.
- Errors are returned as `{ "error": { "code": "SNAKE_CASE", "message": "Human text" } }` with the status codes in the API spec.

## 4. When you finish a task
- Run `npm run build` (frontend) and `pytest` (backend) — both must pass.
- Walk the acceptance tests in `docs/12-TESTING-ACCEPTANCE.md` that touch your change.
- Update docs if behaviour changed.

## 5. If something is ambiguous
Pick the simplest option that keeps the **demo loop** working, write a one-line `// DECISION:` (TS) or `# DECISION:` (Python) comment explaining it, and mention it in the PR description.
