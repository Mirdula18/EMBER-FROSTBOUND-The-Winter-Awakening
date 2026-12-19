# 13 — Assets & UI Style

## 1. Art direction
**"Cozy frost."** Cold blues and deep night for the frozen world; warm ember orange for anything the player has restored. The visual story of the whole game is **blue → orange**: frozen → alive.

| Element | Frozen / locked | Restored / active |
|---|---|---|
| Palette | `frost-700`, `locked`, desaturated | `ember-400/500`, warm glow |
| Lighting | Flat, no glow | Soft radial glow, window lights |
| Motion | Heavy snowfall | Light snowfall, chimney smoke |

Typography: **Cormorant Garamond** (display, high-contrast winter serif) + **Manrope** (body, crisp geometric sans). Both are self-hosted as Latin WOFF2 in `frontend/public/fonts/` with SIL OFL licence files, preloaded in `index.html`, and reused by Phaser via `src/game/art.ts`. Corners `rounded-2xl`/`1.5rem` panels. Soft shadows, aurora/frost tints, warm ember accents. Icons: one consistent set (Lucide via `lucide-react`) + custom resource icons. Emoji are reserved for game art; UI chrome always uses icons.

## 2. Asset list (MVP)

| ID / path (`assets/game/…`) | Use | Size | Priority |
|---|---|---|---|
| `ui/logo.png` | Landing | 1024×512 | Must |
| `ui/map.png` | Winter map background | 1600×1000 | Should (fallback: CSS grid) |
| `ui/resources/{timber,crystal,warmstone,guildTokens}.png` | Pills, toasts | 64×64 | Must |
| `ui/avatars/guardian-{1..4}.png` | Setup, dashboard | 256×256 | Must |
| `structures/cabin-{0,1,2}.png` | Settlement, dashboard | 512×512 | Must |
| `structures/workshop-{0,1,2}.png` | Settlement | 512×512 | Should (fallback below) |
| `structures/sanctuary-{0,1,2}.png` | Settlement | 512×512 | Should (fallback below) |
| `creatures/{snowfox,frost-owl}.png` + `-silhouette.png` | Collection, reveal | 512×512 | Must (Snowfox) |
| `hub/{rescue-trail,sleigh-rush,workshop-siege,lost-dispatch,gift-frenzy}.png` | Hub cards | 640×360 | Must (can be simple illustrations) |
| `regions/{frostwood,blizzard-peaks,crystal-lake,aurora-sanctuary,emberforge}.png` | Map tiles | 512×320 | Should |
| Phaser sprites | See `07-MINIGAME-PHASER §8` | — | Must (shapes fallback) |
| `audio/{music-hub,music-trail}.ogg`, `audio/sfx-*.ogg` | Sound | < 500 KB each | Should |

Ambient footage derivatives live in `frontend/public/video/` (not `assets/game/`): `snowfall-conifers`, `frostwood-forest`, `winter-cabin`, and `blizzard-ridge`, each as a muted 5 s MP4 plus a WebP poster. They are decorative only and are recorded in `assets/CREDITS.md`. Do not hotlink Pixabay at runtime. Poster paths are shared through `frontend/src/components/sceneAssets.ts`; data-dense screens (dashboard, map, hub, results) use still posters, never video.

All images: **WebP** or optimised PNG, < 300 KB each. Run through `squoosh`/`sharp`.

## 3. Cheap tricks that save hours

### Structure stages from ONE image (fallback)
Use one illustration per structure and fake the stages with CSS:
```tsx
<div className="relative">
  <img src={`${ASSET}structures/cabin.png`} className={clsx('transition duration-700', STAGE_IMG[stage])} />
  {/* stage 0 ice overlay */}
  <div className={clsx('absolute inset-0 bg-[url(/game/ui/ice-overlay.png)] bg-cover mix-blend-screen transition-opacity duration-700', stage === 0 ? 'opacity-80' : 'opacity-0')} />
  {/* stage 2 warm glow */}
  {stage === 2 && <div className="absolute inset-0 bg-radial from-ember-400/40 to-transparent animate-pulse" />}
</div>
```
| Stage | Image classes | Overlay |
|---|---|---|
| 0 Frozen | `grayscale brightness-75 hue-rotate-[190deg] saturate-50` | ice overlay 80% |
| 1 Repaired | none | ice overlay 0% |
| 2 Warm & Lit | `saturate-125` | warm radial glow + flickering window dots (CSS keyframes) |

Animating the overlay opacity on restore = the "thaw" moment judges remember. This is implemented by `StructureScene`: stage 0 is locked/frost-heavy, stage 1 cools toward aurora, stage 2 adds the ember glow, and a successful restore replays an 800 ms ember flash. The component is visual-only; `POST /structures/:id/restore` with `expectedStage` remains the source of truth.

### Creature silhouette
Same creature image with `brightness-0 opacity-40` = silhouette. No second file needed.

### Phaser textures without art
Generate textures at runtime with `Graphics.generateTexture()` (see `07 §8`). The current pass adds layered snow/ice/ridge tiles, cloaked Guardian, runner, crate, flag, fox, sleigh, pines, sparks, and glows in `src/game/art.ts`, plus a three-layer parallax backdrop. Texture keys and sprite sizes are unchanged so physics is untouched. Swap to real sprites later with the same keys.

## 4. Sourcing
- **Make it:** simple vector illustrations in Figma/Inkscape; consistent outline + flat colour reads as intentional.
- **CC0 / permissive packs:** Kenney.nl (CC0), OpenGameArt (check each asset's licence), Google Fonts (OFL).
- **AI-generated images:** allowed only if the hackathon rules allow them — check the rules, keep a consistent style, and disclose in `CREDITS.md`.
- Never use copyrighted characters, game rips, or assets with unclear licences.
- Record every third-party asset in `assets/CREDITS.md`: file, author, source URL, licence.

## 5. Sound
- Default **muted**. Toggle in top bar.
- Music loop ≤ 60 s, volume 0.4. SFX volume 0.7.
- SFX: jump, pickup, checkpoint, rescue jingle, reward chime, restore "whoosh + crackle".

## 6. Motion
- Framer Motion is **not** in the stack; use Tailwind `transition` + a few CSS keyframes (`snowfall`, `pop`, `glow`, `thaw`). Respect `prefers-reduced-motion`.
- Ambient video is a decorative layer behind high-emotion screens only (landing, auth/setup, expedition brief, settlement hero). It is muted, has no audio or controls, and rests before 5 s so no pause control is required.
- `AmbientVideo` skips playback for reduced motion, compact viewports, and Save-Data; it pauses when off-screen or when the tab is hidden. The Phaser play screen never uses background video.
- Reward reveal: XP badge `pop-in`, resource pills stagger by 80 ms; the settlement thaw flash is 800 ms. All honour `prefers-reduced-motion`.
- Creature reveal: silhouette → flash → full colour with sparkle burst, 1.2 s.
