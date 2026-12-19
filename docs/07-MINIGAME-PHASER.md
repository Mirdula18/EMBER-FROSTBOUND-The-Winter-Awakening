# 07 — Mini-games: five playable adventures (Phaser 3)

## 1. Goal
A short (60–120 s) 2D side-scrolling platformer. The Guardian crosses **three sections** — Forest Approach → Ice Cave → Summit — collecting crystals and rescue supplies, avoiding hazards, and reaching the stranded creature (Snowfox) at the summit.

It must be **finishable on the first try by a non-gamer judge** in under 2 minutes. Forgiving > hard.

## 2. Tech
- Phaser **3.x** (`npm i phaser@3`), **Arcade Physics**, gravity y = 900.
- Canvas: 960 × 540 logical, `Scale.FIT`, `autoCenter: CENTER_BOTH`, `pixelArt: true` if using pixel art.
- Levels defined in **JSON** (`src/game/levels/rescue-trail.json`, `src/game/levels/sleigh-rush.json`) — no Tiled required. The three Emberforge games are self-contained scenes. `PreloadScene` maps the `level` registry value (set by `PhaserGame`) to one of five scenes. Textures are generated at runtime in `PreloadScene`.
- Assets loaded from `${VITE_ASSET_BASE_URL}game/…`; call `this.load.setCORS('anonymous')` when the base URL is CloudFront.

## 3. Files
```
src/game/
├── EventBus.ts          // export const EventBus = new Phaser.Events.EventEmitter();
├── PhaserGame.tsx       // React wrapper: creates/destroys Phaser.Game
├── config.ts            // makeGameConfig(parent: HTMLElement)
├── levels/rescue-trail.json
├── levels/sleigh-rush.json
└── scenes/
    ├── PreloadScene.ts       // generates textures, starts the selected game scene
    ├── TrailScene.ts         // Rescue Trail platformer: world, player, hazards, pickups, checkpoints, goal
    ├── SleighScene.ts        // Sleigh Rush auto-runner: constant motion, drifts, wind, crates, sleigh goal
    ├── WorkshopSiegeScene.ts // 3-wave lane defence: place sentries, auto-fire, door health
    ├── LostDispatchScene.ts  // growing rune-sequence memory puzzle with 3 mistakes allowed
    ├── GiftFrenzyScene.ts    // drag gifts into matching bins before they fall
    └── HudScene.ts           // mode-aware labels, supplies x/3, timer, pause (runs in parallel)
```

## 4. React ⇄ Phaser bridge

`PhaserGame.tsx`
```tsx
import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { EventBus } from './EventBus';
import { makeGameConfig } from './config';

export interface RunStats { completed: boolean; crystalsCollected: number; suppliesCollected: number; checkpointsReached: number; clientTimeMs: number; }

export function PhaserGame({ runId, onFinished }: { runId: string; onFinished: (s: RunStats) => void }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const game = new Phaser.Game(makeGameConfig(host.current));
    game.registry.set('runId', runId);
    const handler = (s: RunStats) => onFinished(s);
    EventBus.once('run-finished', handler);
    return () => { EventBus.off('run-finished', handler); game.destroy(true); };
  }, [runId]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={host} className="w-full max-w-[960px] aspect-video mx-auto rounded-xl overflow-hidden ring-1 ring-frost-700" />;
}
```
> React 18/19 StrictMode mounts effects twice in dev → the cleanup must `destroy(true)` or you'll get two canvases. If it's still a problem, disable StrictMode for the play route only.

### Events
| Event | Direction | Payload |
|---|---|---|
| `run-finished` | Phaser → React | `RunStats` |
| `pause-request` | React → Phaser | — (`scene.pause('TrailScene')`) |
| `resume-request` | React → Phaser | — |
| `quit-request` | React → Phaser | — → Phaser emits `run-finished` with `completed:false` |
| `sfx-muted` | React → Phaser | `boolean` (`this.sound.mute = v`) |

**Phaser never calls the API.** React owns networking.

## 5. Level layout (3 sections, ~4 screens wide = 3840 px)

```
x:   0 ───────── 1200 ─────────── 2600 ─────────── 3840
     │ FOREST APPROACH │   ICE CAVE      │    SUMMIT       │
     │ teach: move,    │ teach: slippery │ combine: icicles│
     │ jump, collect   │ ice, gaps,      │ + rolling       │
     │                 │ checkpoint 1    │ snowball,       │
     │                 │ @ x=1250        │ checkpoint 2    │
     │                 │                 │ @ x=2650        │
     │                 │                 │ 🦊 goal @ 3700  │
```
| Section | Crystals | Supplies | Hazards |
|---|---|---|---|
| Forest Approach | 4 | 1 | 1 small gap |
| Ice Cave | 4 | 1 | 2 ice platforms (low friction), 2 gaps, 1 falling icicle |
| Summit | 4 | 1 (slightly off-path) | 2 falling icicles, 1 rolling snowball (patrols), wind zone (optional) |
| **Total** | **12** | **3** | |

### Level JSON schema
```json
{
  "id": "rescue-trail-v1",
  "world": { "width": 3840, "height": 540 },
  "spawn": { "x": 80, "y": 400 },
  "platforms": [ { "x": 0, "y": 500, "w": 600, "h": 40, "kind": "snow" }, { "x": 1400, "y": 460, "w": 300, "h": 24, "kind": "ice" } ],
  "crystals": [ { "x": 300, "y": 430 } ],
  "supplies": [ { "x": 900, "y": 360 } ],
  "checkpoints": [ { "x": 1250, "y": 440 }, { "x": 2650, "y": 440 } ],
  "icicles": [ { "x": 1900, "y": 60, "triggerRange": 120 } ],
  "snowballs": [ { "x": 3000, "y": 470, "minX": 2850, "maxX": 3400, "speed": 120 } ],
  "goal": { "x": 3700, "y": 420 },
  "killY": 560
}
```
Coordinates are top-left for platforms (`w`,`h` in px) and centres for everything else.

## 6. Mechanics
| Mechanic | Implementation |
|---|---|
| Move | ←/→ or A/D. `velocityX = ±220`. Ground drag 1600; on `ice` platforms drag 150 (sliding). |
| Jump | ↑ / W / Space. `velocityY = -460` when `body.blocked.down`. **Coyote time 100 ms** + **jump buffer 120 ms** (makes it feel fair). |
| Interact | E — rescue the creature at the goal (or auto-trigger on overlap; keep auto for judges). |
| Crystals / supplies | `physics.add.overlap` → destroy, increment counter, emit HUD update via `this.registry`. |
| Gap / fall | `player.y > killY` → respawn at last checkpoint, 400ms fade, **keep collected items**. |
| Icicle | Static sprite; when player x within `triggerRange`, after 300ms shake it falls (gravity on). Hit → knockback + respawn at checkpoint. Icicle resets after 2s. |
| Snowball | Moves between `minX`/`maxX`. Hit → knockback + respawn at checkpoint. |
| Checkpoint | Flag sprite; overlap → activate (flag turns warm orange), save position, increment `checkpointsReached` (unique). |
| Goal | Overlap with creature → freeze input, play rescue animation (creature hops + hearts) 1.5s → emit `run-finished` `{ completed: true, … }`. |
| Lives | **None.** Unlimited respawns. No fail state except quitting. |
| Timer | Starts on first input; shown in HUD; `clientTimeMs` sent but server time is authoritative. |
| Camera | `startFollow(player, true, 0.1, 0.1)`, bounds = world. Parallax background: 3 layers (`scrollFactor` 0.1, 0.3, 0.6). |
| Snow | Particle emitter fixed to camera (`setScrollFactor(0)`), light snowfall. |

## 6b. Emberforge mini games

All three use the same 960×540 canvas, `addSceneBackdrop()` variants (`workshop`, `dispatch`, `gift`), and the same `hud-update` / `run-finished` bridge. They honour `pause-request`, `resume-request`, `quit-request`, and `sfx-muted`, never call the API, and keep stats inside the shared caps (0–12 crystals, 0–3 supplies, 0–2 checkpoints). A clean finish is held until 30 s of play have elapsed so the server's 25 s minimum never rejects a fast clear; leaving a trail emits immediately.

| Level | Scene | Input | Success | Failure |
|---|---|---|---|---|
| `workshop-siege-v1` | `WorkshopSiegeScene` | Click a lane (or keys 1/2/3) to place up to 5 snow sentries | Clear 3 waves of 6/8/10 toys with the door still standing | Door takes 5 breaches |
| `lost-dispatch-v1` | `LostDispatchScene` | Watch the rune signal, then click the buttons in order | Repeat 5 growing sequences | 3 mistakes |
| `gift-frenzy-v1` | `GiftFrenzyScene` | Drag falling gifts into the matching Toy / Book / Cocoa bin | Sort 12 gifts | 5 misses |

`HudScene` picks labels and hints from the level id; counters stay `x / 12` and `x / 3` so the HUD contract is unchanged. Reward profiles come from `game_config.py` via `/config` and are mirrored by the local mock.

The Lost Dispatch plays synthesized tones from `src/game/audio.ts`: four distinct rune pitches during signal playback and player input, a chime on a correct round, a low static buzz on a mistake, and short win/lose stingers. The helper uses the Web Audio API, so there are no audio files or network requests, and it honours the same `sfx-muted` event as the Mute button (the button state is restored from the helper on remount). Audio stays silent if the browser has not yet unlocked it.

## 7. Touch controls (Should)
If `this.sys.game.device.input.touch`: render 3 semi-transparent buttons (◀ ▶ ⤒) in `HudScene` bottom corners; map `pointerdown/up` to the same input flags.

## 8. Assets needed (keys)
| Key | Description | Fallback if no art |
|---|---|---|
| `bg-sky`, `bg-mountains`, `bg-trees` | Parallax layers | Gradient rectangles |
| `tile-snow`, `tile-ice` | Platform tiles 32×32 | `this.add.rectangle` white / light blue |
| `guardian` | Spritesheet 32×48: idle(2), run(4), jump(1) | Rectangle with scarf colour |
| `crystal` | 16×16, 4-frame shimmer | Blue diamond via `Graphics` |
| `supply` | 24×24 crate with red cross | Brown square |
| `checkpoint` | Flag 2 frames (cold/warm) | Pole + triangle |
| `icicle`, `snowball` | Hazards | Triangle / circle |
| `snowfox` | 32×32 idle + happy | Orange circle with ears |
| `sfx-jump`, `sfx-pickup`, `sfx-checkpoint`, `sfx-rescue`, `music-trail` | Audio | Silent |

**Build gameplay with fallback shapes first (Day 2 morning), swap in art after the loop works.** Generate textures at runtime with `this.make.graphics(...).generateTexture('crystal', 16, 16)` so keys stay the same.

The current art pass still generates every texture at runtime via `src/game/art.ts`. Layers added: `sky-trail`, `sky-sleigh`, `pine`, `spark-frost`, `spark-ember`, `glow-frost`, `glow-ember`; the original keys and sprite dimensions are unchanged. `addSceneBackdrop()` draws the parallax mountains/forest and snow/wind particles, and `pickupBurst()` adds a short decorative flourish on pickups and checkpoints. None of these helpers create bodies, overlaps, timers, or input handling — collision boxes, speeds, coyote/jump-buffer windows, hazard triggers, and goal delays remain defined in the scenes as before. Canvas text uses the self-hosted `Manrope` / `Cormorant Garamond` stack from the same module.

## 9. Testing the game
- Debug: `physics.arcade.debug = import.meta.env.DEV && location.search.includes('debug')`.
- Dev shortcut (dev builds only): press `G` to teleport to the goal — speeds up integration testing. It is guarded by `import.meta.env.DEV`. (The server still enforces ≥ 25 s elapsed.)
- Must hold 60 FPS on a mid laptop in Chrome; keep physics bodies < 150.

## 10. Definition of done
- [ ] Level completable in ~75 s by a first-time player.
- [ ] All 12 crystals and 3 supplies reachable without pixel-perfect jumps.
- [ ] Falling never resets collected items.
- [ ] `run-finished` fires exactly once per run (guard with a `finished` flag).
- [ ] Game destroys cleanly when navigating away (no duplicate canvases, no audio leak).
- [ ] Results reflect server response, not local numbers.
