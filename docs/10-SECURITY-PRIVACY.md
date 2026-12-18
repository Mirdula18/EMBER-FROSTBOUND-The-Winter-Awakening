# 10 — Security, Privacy & Responsible Gamification

## 1. Threat model (MVP scope)
We protect against: casual cheating (editing requests, replaying them, double-clicking), cross-player access, leaked credentials, accidental cost spikes.
We do **not** claim to protect against: a determined player fabricating activity (it's self-reported) or automating the mini-game. State this in the README.

## 2. Anti-exploit rules (server-side, all enforced in Lambda)
| Exploit | Defence |
|---|---|
| Client sends fake XP/resources | API accepts only actions; rewards computed in `domain/rewards.py` |
| Replay same activity | `IDEMP#ACT#{clientActivityId}` with `attribute_not_exists` in the same transaction |
| Spam many activities | 10/day + 300 XP/day caps; minutes counted capped at 120 |
| Absurd durations | 5–180 min accepted, else `VALIDATION_ERROR` |
| Claim a mission twice | RUN status `STARTED → CLAIMED` conditional update |
| Instant "completion" | Server-measured elapsed time ≥ 25 s |
| Impossible pickups | crystals ≤ 12, supplies ≤ 3, checkpoints ≤ 2 |
| Farm mission repeats | 3 rewarded repeats per UTC day |
| Double-spend resources | Conditional `timber >= :cost` + `stage = :expected` in one transaction |
| Access another player | `playerId` only from JWT `sub`; no ID in path/body |
| Brute-force / flood API | HTTP API throttling (20 rps, burst 50) |

## 3. Identity & access
- Cognito User Pool, email sign-in, SRP auth flow, no client secret (public SPA client).
- HTTP API JWT authorizer validates issuer, audience/client_id, expiry, signature.
- Access token lifetime 1 h, refresh 30 days (Amplify refreshes automatically).
- Lambda IAM role: **only** `DynamoDBCrudPolicy` on the one table. No S3 write, no wildcard `*`.
- S3 bucket fully private; CloudFront reads via Origin Access Control.
- Team AWS access via individual users with MFA; no root usage; no long-lived keys committed.

## 4. Secrets hygiene
- No AWS keys anywhere in the repo or frontend. `VITE_*` vars are public identifiers only.
- `.gitignore`: `.env*` (except `.env.example`), `.aws-sam/`, `node_modules/`, `.venv/`, `samconfig.toml` overrides containing personal data.
- Turn on GitHub secret scanning / push protection for the repo.
- If Bedrock is used (stretch), access is via the Lambda role — no API keys.

## 5. Privacy — data minimisation
| We store | Why | We do NOT store |
|---|---|---|
| Cognito: email, password hash (managed by Cognito) | Sign-in | — |
| DynamoDB: display name, avatar, activity type/duration/optional distance/optional note | Power the game | Email, real name, location, GPS traces, heart rate, weight, age, health data |
| Logs: hashed player id, route, status, error codes | Debugging | Tokens, emails, notes, raw `sub` |

- Activity notes are private and never shown to anyone else.
- No public leaderboard in MVP. If added later: opt-in, display name only, ranks by **contribution to the world**, never raw exercise volume.
- Profile page has a "Your data" section listing exactly what's stored. (Post-MVP: "Delete my account" → deletes Cognito user + partition.)
- Geolocation: **not requested** in MVP.

## 6. Responsible gamification (product rules)
- No XP, level, creature, building, or resource loss — ever.
- No streaks, no "you missed a day", no countdown pressure, no FOMO timers.
- Daily caps are framed as "your journal is full — rest well", not as failure.
- Multiple activity types including low-intensity (yoga/mobility, walking) are equally valid; none gates content.
- No medical claims. No calories. Footer disclaimer: *"Activity is self-reported. Frostbound is a game, not a fitness, medical, or health-measurement tool. Listen to your body."*
- Copy never encourages exercising through pain, illness, or bad weather. Add a gentle line on the log screen: *"Only log what felt good. Rest days count as part of the adventure."*

## 7. Pre-demo security checklist
- [ ] `git grep -i "AKIA\|aws_secret\|BEGIN PRIVATE KEY"` returns nothing
- [ ] Calling any protected route without a token → 401
- [ ] Calling with user A's token never returns user B's data (try two accounts)
- [ ] Replay an activity request → `duplicate: true`, inventory unchanged
- [ ] Complete-run replay → `ALREADY_CLAIMED`
- [ ] S3 object URL direct (not via CloudFront) → AccessDenied
- [ ] CloudWatch logs contain no emails or tokens
