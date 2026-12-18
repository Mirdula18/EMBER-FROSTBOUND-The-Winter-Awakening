# 03 — Architecture

## 1. High-level diagram

```mermaid
flowchart TB
    subgraph Browser["Player browser"]
        UI["React + Vite + TS<br/>Tailwind UI"]
        GAME["Phaser 3<br/>Rescue Trail"]
        UI <-- EventBus --> GAME
    end

    AMP["AWS Amplify Hosting<br/>(static SPA build)"]
    COG["Amazon Cognito<br/>User Pool"]
    CF["Amazon CloudFront"]
    S3["Amazon S3<br/>game assets"]
    APIGW["API Gateway HTTP API<br/>JWT authorizer + throttling"]
    LAMBDA["AWS Lambda (Python 3.12)<br/>Powertools router"]
    DDB[("Amazon DynamoDB<br/>EmberFrostbound table")]
    CW["Amazon CloudWatch<br/>Logs · Metrics · Alarms"]

    Browser -- "HTML/JS/CSS" --> AMP
    Browser -- "sign-up / sign-in (SRP)" --> COG
    Browser -- "sprites, audio" --> CF --> S3
    Browser -- "HTTPS + Bearer access token" --> APIGW
    APIGW -- "validates JWT against" --> COG
    APIGW --> LAMBDA
    LAMBDA -- "Query / TransactWriteItems" --> DDB
    LAMBDA -- "structured logs + EMF metrics" --> CW
    APIGW -- "access logs" --> CW
```

## 2. Service responsibilities

| Component | Responsibility | Why |
|---|---|---|
| **Amplify Hosting** | Build & host the Vite SPA from Git; SPA rewrites; branch previews | Fastest CI/CD for a static React app |
| **Cognito User Pool** | Sign-up, sign-in, tokens. `sub` = stable `playerId` | Managed auth; HTTP API validates its JWTs natively |
| **API Gateway HTTP API** | HTTPS routes, CORS, JWT validation, throttling | Cheaper/simpler than REST API; built-in JWT authorizer |
| **Lambda (Python)** | All game rules: rewards, caps, runs, restoration | Server-authoritative, no servers to manage |
| **DynamoDB** | Player profile, inventory, activities, creatures, missions, structures, runs | Single-digit-ms key-value, transactions for atomic spend |
| **S3 + CloudFront** | Sprites, tiles, structure art, audio | Durable storage, cached delivery, private bucket via OAC |
| **CloudWatch** | Logs (14-day retention), custom metrics, alarms on errors/5xx | Required for debugging during the demo |

## 3. Key decisions (and why)

| Decision | Choice | Reason |
|---|---|---|
| Lambda layout | **One Lambda function** with an internal router (Powertools `APIGatewayHttpResolver`) behind explicit HTTP API routes | One deploy unit, shared code, one cold start, fastest to build in 2 days. Trade-off: one IAM role for all routes (acceptable for MVP). |
| Database | **Single table** `EmberFrostbound`, PK = `PLAYER#{sub}` | Whole player state in one Query; transactions across items in the same table |
| Identity | Cognito `sub` from JWT | Client can never spoof another player |
| Rewards | Computed only in Lambda | Client cannot set XP/resources |
| Idempotency | Client ULID for activities, server `runId` for missions, `expectedStage` for restoration | Retries and double-clicks never double-reward |
| Response shape | Every mutation returns full `PlayerSnapshot` | Frontend stays in sync with zero client recomputation |
| Game config | Lives in Python, served by `GET /config` (public, cached) | Single source of truth for numbers; UI previews use same values |
| IaC | **AWS SAM** for backend; Amplify console (Git-connected) for frontend | SAM is the shortest path for Python Lambda + HTTP API + DynamoDB + Cognito |
| Guest mode | **Not in MVP.** Provide a pre-created **demo account** for judges | Cognito guest flows cost time; demo account is honest and works |
| Assets | Dev: `frontend/public/game/`. Prod: S3 via CloudFront, base URL from `VITE_ASSET_BASE_URL` | Team isn't blocked on infra; swap by env var |

## 4. Request flows

### 4.1 Sign-in and first load
```mermaid
sequenceDiagram
    participant B as Browser
    participant C as Cognito
    participant A as API Gateway
    participant L as Lambda
    participant D as DynamoDB
    B->>C: signUp / signIn (Amplify Auth, SRP)
    C-->>B: idToken, accessToken, refreshToken
    B->>A: GET /players/me (Authorization: Bearer accessToken)
    A->>A: verify JWT (issuer, client_id, exp)
    A->>L: event + jwt claims (sub)
    L->>D: Query PK=PLAYER#sub
    alt no PROFILE item
        L-->>B: 404 PLAYER_NOT_FOUND → show Guardian setup
        B->>A: POST /players {displayName, avatar, preferredActivities}
        L->>D: TransactWrite PROFILE, INVENTORY(starter), STRUCTURE×3, MISSION rescue-trail
        L-->>B: 201 PlayerSnapshot
    else profile exists
        L-->>B: 200 PlayerSnapshot
    end
```

### 4.2 Log activity (idempotent, capped)
```mermaid
sequenceDiagram
    participant B as Browser
    participant L as Lambda
    participant D as DynamoDB
    B->>L: POST /activities {clientActivityId, type, durationMin}
    L->>L: validate fields
    L->>D: Get PROFILE, DAILY#today
    L->>L: compute raw reward → apply daily cap → bond
    L->>D: TransactWrite: Put IDEMP#ACT#id (attribute_not_exists) · Put ACTIVITY# · Update PROFILE (+xp, attrs) · Update INVENTORY (+res) · Update DAILY (version check) · Update CREATURE bond
    alt IDEMP condition fails
        L-->>B: 200 {duplicate:true, snapshot}
    else success
        L-->>B: 201 {reward, levelUp, unlocks, snapshot}
    end
```

### 4.3 Mission run
```mermaid
sequenceDiagram
    participant R as React
    participant P as Phaser
    participant L as Lambda
    participant D as DynamoDB
    R->>L: POST /expeditions/rescue-trail/start
    L->>D: Put RUN#runId {STARTED, startedAt, ttl}
    L-->>R: {runId}
    R->>P: boot game with runId
    P-->>R: EventBus "run-finished" {completed, crystals, supplies, checkpoints, timeMs}
    R->>L: POST /expeditions/rescue-trail/complete {runId, ...stats}
    L->>L: validate elapsed time & ranges, compute score + rewards
    L->>D: TransactWrite: Update RUN (STARTED→CLAIMED) · Update MISSION · Update INVENTORY · Update PROFILE · Put CREATURE#snowfox (first clear, attribute_not_exists)
    L-->>R: {result, rewards, discoveredCreature, snapshot}
```

### 4.4 Restore structure (atomic spend)
`POST /structures/cabin/restore {expectedStage: 0}` → Lambda checks prerequisites and affordability → `TransactWriteItems`: Update INVENTORY with `timber >= :cost` conditions and `SET timber = timber - :cost`, Update STRUCTURE with `stage = :expected`. Any condition failure → 409 with a clear code; **inventory unchanged**.

## 5. Environments
| Env | SAM stack | Table | Cognito | Frontend |
|---|---|---|---|---|
| dev | `ember-frostbound-dev` | `EmberFrostbound-dev` | dev pool | localhost + Amplify preview branches |
| demo | `ember-frostbound-demo` | `EmberFrostbound-demo` | demo pool | Amplify `main` |

Stage name is a SAM parameter (`Stage`), and every resource name includes it.

## 6. Cost note
All services used are pay-per-request (Lambda, HTTP API, DynamoDB on-demand, S3/CloudFront, Cognito). Hackathon traffic should stay within free tier or a few dollars — verify current pricing for your region before the event and **delete the dev stack after judging** (`sam delete`).
