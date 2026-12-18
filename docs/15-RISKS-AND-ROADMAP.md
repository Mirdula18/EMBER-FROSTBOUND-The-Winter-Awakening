# 15 — Risks & Roadmap

## 1. Risk register

| # | Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|---|
| R1 | Scope creep (5 games, open world) | High | High | One playable game; others are hub cards. Feature freeze 15:00 Day 2. | All |
| R2 | AWS setup eats Day 1 (IAM, Cognito, CORS) | High | High | First `sam deploy` by 11:00 Day 1; deploy hello-world before features; FE uses mocks until 16:30 | BE |
| R3 | CORS errors between Amplify and HTTP API | Medium | High | `AllowedOrigins` param includes localhost + Amplify URL; explicit routes; test from deployed site by Checkpoint 3 | BE |
| R4 | JWT/Amplify Auth misconfig (wrong client ID / token type) | Medium | High | Send **access token**; audience = UserPoolClient ID; test `GET /players/me` returning 404 as the first auth proof | FE + BE |
| R5 | Phaser + React lifecycle bugs (double canvas, leaks) | Medium | Medium | `game.destroy(true)` in cleanup; lazy route; A22 test | GAME |
| R6 | Game too hard for judges | Medium | High | No lives, checkpoints, coyote time; playtest with a non-gamer | GAME |
| R7 | Client-side reward manipulation | Medium | Medium | Server-authoritative rewards, idempotency, ranges, server time | BE |
| R8 | Art eats gameplay time | High | Medium | Shapes first; CSS-filter stages; one consistent simple style | SYS |
| R9 | Python deps break on Lambda (native wheels) | Low | High | Only pure-Python deps (Powertools); no pydantic | BE |
| R10 | Cognito email limits / verification delays | Low | Medium | Create judge account early; confirm in console if needed | BE |
| R11 | Amplify env var change not applied | Medium | Low | Remember Vite inlines at build → redeploy after changes | FE |
| R12 | Last-minute deploy breaks demo | Medium | High | Tag `v1.0-demo`; freeze; only BE deploys demo; keep previous build to roll back in Amplify | BE |
| R13 | AI feature flakiness | Medium | Low | Stretch only, deterministic fallback | BE |
| R14 | Cost surprise | Low | Low | All on-demand; budget alarm; teardown after judging | BE |

## 2. Trade-offs we chose on purpose
- **Manual logging** over automatic tracking → honest, works in a browser, shippable in 2 days.
- **Single Lambda** over per-route functions → speed now; split later.
- **Single-player world** over multiplayer → reliability; community counter as stretch.
- **Computed achievements** over stored ones → no migrations, no sync bugs.
- **No guest mode** → judge demo account instead.

## 3. Post-hackathon roadmap
| Phase | Theme | Highlights |
|---|---|---|
| 2 | Better activity input | Health-platform integrations / companion mobile app for verified steps, with explicit consent; edit/delete own entries |
| 3 | More game modes | Sleigh Rush, The Lost Dispatch, Workshop Under Siege, Gift Factory Frenzy — all paying into the same economy |
| 4 | Shared world | Guilds, collaborative restoration goals, seasonal events, opt-in contribution boards (no raw exercise ranking) |
| 5 | Deeper RPG | More regions (Blizzard Peaks, Crystal Lake, Aurora Sanctuary), creature abilities, crafting, narrative quests |
| 6 | Personalisation & accessibility | AI companion dialogue, adaptive quest suggestions, colour-blind palettes, reduced motion, screen-reader passes, localisation |
| Platform | Engineering | Split Lambdas by domain, GSI for community queries, account deletion flow, CI tests on PRs, WAF on API |
