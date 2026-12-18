# 01 — Product Spec

## 1. One-liner
Move in the real world, explore a magical winter kingdom, play mini-games, discover companions, and bring a frozen world back to life.

## 2. Problem
Ordinary activity trackers focus on numbers without giving those numbers meaning. Streak-based apps punish breaks, which makes people quit. During winter break especially, people want a reason to move that feels like play rather than an obligation.

## 3. Target user (design for one person)
**Aanya, 20, student on winter break.** Spends most of the day indoors. Wants to move more but finds step goals repetitive and hates apps that guilt-trip her for missing a day. Enjoys cozy games (collecting, decorating, gentle adventure).

What she needs from us:
- A reason to go for a walk *today* ("a walk reveals the forest trail").
- Visible proof her effort mattered (the frozen cabin is now warm and lit).
- Zero penalty when she takes three days off.

## 4. Product promise
| Promise | What it means in the product |
|---|---|
| Movement has meaning | Each activity type feeds a specific part of the world. |
| Play is connected | Mini-games are missions in the same kingdom and pay into the same inventory. |
| Progress is persistent | Creatures, buildings, XP, inventory are saved server-side. |
| Breaks are safe | No decay, no streak loss, no mandatory daily login, no "you're behind". |
| Winter is integral | Snow, frozen regions, warm settlements, seasonal festival framing. |

**Positioning:** a cozy, cooperative winter adventure with RPG and arcade elements. *Not* a medical or fitness measurement product.

## 5. Core loop
```
Real-world activity → Server-calculated reward → Explore (unlock region/expedition)
   → Play & discover (mini-game, creature) → Build & restore (spend resources)
   → World evolves (saved state) → repeat
```
Mini-games are optional missions inside the loop that add resources and story progress.

## 6. MVP scope (2 days)

### MUST (demo fails without these)
| Feature | Definition of done |
|---|---|
| Landing + Cognito sign-up/sign-in | New user can create an account and land in the game. |
| Guardian setup | Display name + avatar + preferred activities saved; starter inventory granted. |
| Winter dashboard | Shows level, XP bar, inventory, companion, next goal, settlement preview. |
| Activity logging + reward engine | Valid activity updates XP/resources server-side, persists, can't be double-claimed. |
| Winter map | Frostwood Forest unlocks after first activity; other regions show locked previews. |
| Game Hub | 5 mission cards; 1 playable, 4 clearly "Coming soon". |
| Frozen North Rescue Trail (Phaser) | Player can complete a short 3-section level and see results. |
| Mission reward claim | Server validates run, grants rewards once. |
| Creature discovery | Snowfox discovered on first clear, saved, visible in collection. |
| Settlement restoration | Spend resources → structure stage changes → art visibly changes. |
| AWS deployment | Amplify URL works end-to-end; refresh keeps all progress. |

### SHOULD (do if on schedule at Day 2 13:00)
| Feature | Definition of done |
|---|---|
| Achievements panel | 4 milestone badges computed from state. |
| Profile / activity history | Last 20 activities listed. |
| Responsive layout | Usable at 375px width. Game shows "best on desktop" + touch buttons if time. |
| Sound | Background loop + 3 SFX with mute toggle (default muted). |
| Equip companion | Choose which creature receives bond points. |

### STRETCH (only after feature freeze if everything else is green)
- The Lost Dispatch one-room puzzle.
- Community restoration counter (aggregate of all players' restorations).
- AI companion dialogue via Amazon Bedrock with deterministic fallback (see `16-STRETCH-AI-COMPANION.md`).
- Delete own activity entry (record hidden; no clawback of already-spent resources).
- Guest mode (Cognito-less demo account auto-sign-in).

### NOT in MVP (say so explicitly)
- Automatic step counting, GPS tracking, health-platform integrations.
- Multiplayer, guilds, chat, public leaderboards.
- Payments, cosmetics shop.
- The other 4 mini-games as playable games.

## 7. Minimum successful demonstration (acceptance script)
1. Sign up as a new Guardian.
2. Log a 20-minute walk → see +60 XP and +2 timber animate in.
3. Open map → Frostwood Forest is now unlocked.
4. Open Frozen North Rescue Trail from the map or hub → play and finish.
5. Results screen → claim rewards → "Snowfox has joined you!"
6. Go to Settlement → restore the Cabin (Frozen → Repaired) → art changes.
7. Hard refresh → every number, the creature, and the cabin stage are unchanged.

## 8. Success metrics (for the demo / judges)
- End-to-end loop completes in < 3 minutes with no errors.
- 0 duplicate rewards when the same request is replayed.
- Every visible feature is either working or visibly marked as preview.

## 9. Glossary
| Term | Meaning |
|---|---|
| Guardian | The player character / profile. |
| Expedition / Mission | A bounded objective, usually a mini-game run. |
| Run | One attempt at a mission, identified by `runId`. |
| Structure | A restorable building (Cabin, Workshop, Sanctuary). |
| Stage | A structure's restoration level (0, 1, 2). |
| Snapshot | The full player state object returned by the API. |
| Bond | Relationship meter between Guardian and a creature. |
