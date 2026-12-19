# 06 — Frontend (React + Vite + TypeScript + Tailwind)

## 1. Setup (Hour 0, frontend owner)
```bash
npm create vite@latest frontend -- --template react-ts
cd frontend
npm i react-router-dom @tanstack/react-query aws-amplify @aws-amplify/ui-react ulid clsx
npm i phaser@3
npm i -D tailwindcss @tailwindcss/vite
```

`vite.config.ts`
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 2000 }, // Phaser is large; it is lazy-loaded anyway
});
```

`.env.example`
```
VITE_API_URL=
VITE_USE_MOCKS=0
VITE_AWS_REGION=
VITE_USER_POOL_ID=
VITE_USER_POOL_CLIENT_ID=
VITE_ASSET_BASE_URL=/
```

`VITE_USE_MOCKS=1`, or dev with an empty `VITE_API_URL`, enables the local
`localStorage` mock in `src/lib/mock.ts`. It implements the same client API for
the full A1–A13 demo (activity → unlock → Rescue Trail → Snowfox → restore →
refresh) so the UI can be reviewed before the backend is deployed. Deployed
bundles always call the real API; the client still never sends XP, resource
totals, stages, or reward amounts.

## 2. Theme (`src/index.css`, Tailwind v4)
```css
@import "tailwindcss";

@theme {
  --color-night-950: #07101d;   /* page background */
  --color-night-900: #0c1728;
  --color-night-800: #12233a;
  --color-frost-900: #123653;   /* cards */
  --color-frost-700: #1d5b85;
  --color-frost-400: #7fc5ea;   /* accents, links */
  --color-frost-200: #bcdff2;
  --color-frost-100: #e8f3fb;   /* primary text */
  --color-snow:      #f8fbff;
  --color-ember-500: #d97943;   /* warmth, CTA, restored */
  --color-ember-400: #f2a66a;
  --color-ember-300: #ffd3ad;
  --color-pine-600:  #4d9b78;   /* success */
  --color-aurora-400:#8fe4ce;   /* creatures, magic */
  --color-aurora-300:#bff3e6;
  --color-locked:    #6f8298;

  --font-display: "Cormorant Garamond", "Iowan Old Style", Georgia, serif;
  --font-body: "Manrope", system-ui, sans-serif;
}

html, body, #root { height: 100%; }
body { @apply bg-night-950 text-frost-100 font-body antialiased; }
```
Manrope and Cormorant Garamond are self-hosted in `frontend/public/fonts/` (Latin WOFF2 plus SIL OFL licence files) and preloaded in `index.html`. No runtime Google Fonts request is made. Phaser reuses the same stack via `GAME_FONT` / `GAME_DISPLAY_FONT` in `src/game/art.ts`. Contrast: text-frost-100 on night-950/frost-900 passes WCAG AA.

Shared UI primitives live in `src/components/`: `Button`, `Card`, `Badge`, `PageHeader`, `SectionHeading`, `IconTile`, `ResourcePill`, `XPBar`, `EmptyState`, `RewardCelebration`, `AmbientVideo`, `ScenePoster`, `StructureScene`, and `AppLayout`. Screens should compose these instead of inventing one-off surfaces. `AmbientVideo` is decorative only; it never carries game state and is not used on the Phaser play screen. `ScenePoster` supplies faded still art to data-dense screens; `StructureScene` adds the stage-aware cold-to-warm settlement treatment. Poster paths are centralised in `sceneAssets.ts`. UI icons come from `lucide-react`; emoji are reserved for game art (companions, creatures, rewards).

## 3. App bootstrap

`src/lib/auth.ts`
```ts
import { Amplify } from 'aws-amplify';
import { fetchAuthSession } from 'aws-amplify/auth';

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: import.meta.env.VITE_USER_POOL_ID,
      userPoolClientId: import.meta.env.VITE_USER_POOL_CLIENT_ID,
      loginWith: { email: true },
    },
  },
});

export async function getAccessToken(): Promise<string | null> {
  const { tokens } = await fetchAuthSession();
  return tokens?.accessToken?.toString() ?? null;
}
```

`src/lib/api.ts` — the **only** place that calls `fetch`
```ts
import { getAccessToken } from './auth';
import type { ApiError } from './types';

const BASE = import.meta.env.VITE_API_URL;

export class ApiRequestError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}

export async function api<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  if (auth) {
    const token = await getAccessToken();
    if (token) headers.set('authorization', `Bearer ${token}`);
  }
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (body as ApiError).error ?? { code: 'HTTP_' + res.status, message: 'Something went wrong.' };
    throw new ApiRequestError(res.status, e.code, e.message, e.details);
  }
  return body as T;
}

export const Api = {
  config: () => api<GameConfig>('/config', {}, false),
  me: () => api<{ snapshot: PlayerSnapshot }>('/players/me'),
  createPlayer: (b: CreatePlayerBody) => api<{ snapshot: PlayerSnapshot }>('/players', { method: 'POST', body: JSON.stringify(b) }),
  logActivity: (b: LogActivityBody) => api<LogActivityResponse>('/activities', { method: 'POST', body: JSON.stringify(b) }),
  activities: (limit = 20) => api<{ items: ActivityRecord[] }>(`/activities?limit=${limit}`),
  startRun: (m: MissionId) => api<{ runId: string; startedAt: string }>(`/expeditions/${m}/start`, { method: 'POST' }),
  completeRun: (m: MissionId, b: CompleteRunBody) => api<CompleteRunResponse>(`/expeditions/${m}/complete`, { method: 'POST', body: JSON.stringify(b) }),
  equip: (c: CreatureId) => api<{ snapshot: PlayerSnapshot }>(`/creatures/${c}/equip`, { method: 'POST' }),
  restore: (s: StructureId, expectedStage: number) => api<RestoreResponse>(`/structures/${s}/restore`, { method: 'POST', body: JSON.stringify({ expectedStage }) }),
};
```
(Import the types from `types.ts`, copied from `05-API-SPEC.md`.)

### Snapshot pattern (TanStack Query)
```ts
export const useSnapshot = () => useQuery({ queryKey: ['snapshot'], queryFn: async () => (await Api.me()).snapshot, retry: (n, e: any) => e?.code !== 'PLAYER_NOT_FOUND' && n < 2 });

export function useGameMutation<TArgs, TRes extends { snapshot: PlayerSnapshot }>(fn: (a: TArgs) => Promise<TRes>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: (res) => qc.setQueryData(['snapshot'], res.snapshot) });
}
```
`GET /config` is cached with `staleTime: Infinity`.

## 4. Routes (`src/router.tsx`)

| Path | Screen | Auth | Notes |
|---|---|---|---|
| `/` | Landing | public | Story premise, promise bullets, "Begin your adventure" |
| `/auth` | Sign in / up | public | `<Authenticator>` from `@aws-amplify/ui-react`, themed |
| `/setup` | Guardian setup | auth | Shown when `PLAYER_NOT_FOUND` |
| `/app` | Winter dashboard | auth | Default after login |
| `/app/log` | Activity log | auth | Form + reward preview |
| `/app/map` | Winter map | auth | 5 regions |
| `/app/hub` | Winter Game Hub | auth | 5 mission cards |
| `/app/expedition/:missionId` | Expedition detail | auth | Story, objective, rewards, companion, **Start** |
| `/app/play/:missionId` | Mini-game | auth | Lazy-loaded Phaser |
| `/app/results` | Results | auth | Reads result from router state |
| `/app/creatures` | Creature collection | auth | Owned + silhouettes, equip |
| `/app/settlement` | Emberforge Village | auth | 3 structures, restore |
| `/app/profile` | Profile & progress | auth | History, achievements, attributes, sign out |

`RequireAuth` wrapper: uses `useAuthenticator` / `getCurrentUser()`; redirects to `/auth`. `RequirePlayer` wrapper: if snapshot query errors with `PLAYER_NOT_FOUND`, redirect to `/setup`.

Lazy-load the game engine inside the play screen (`PhaserGame`) so Phaser is not in the main bundle.

## 5. Layout
- **Desktop:** left sidebar nav (Dashboard, Log Activity, Map, Game Hub, Creatures, Settlement, Profile) + top bar with level badge, XP bar, resource pills.
- **Mobile (< 768px):** top bar compact; bottom tab bar with 5 items (Home, Log, Map, Hub, Village); Creatures & Profile from avatar menu.
- Background: `bg-night-950` with the ambient `.aurora-sky` gradients/CSS snowfall layer (`prefers-reduced-motion` → off). A muted WebP poster is used on the app shell; decorative video is limited to landing/auth/setup and contained hero cards (expedition/settlement).

## 6. Screens — contents & acceptance

### Landing
Title "EMBER: FROSTBOUND", subtitle "The Winter Awakening", tagline, 3 promise bullets (Movement has meaning · Play is connected · Breaks are safe), CTA → `/auth`. Footer line: *"Activity is self-reported. This is a game, not a fitness or medical tool."*

### Guardian setup
- Name input, 4 avatar tiles, multi-select activity chips.
- Submit → `POST /players` → navigate `/app` with onboarding story modal (3 slides from `02-GAME-DESIGN §1`).

### Dashboard
Cards: **Guardian** (avatar, name, level, XP bar `xpIntoLevel/xpForNextLevel`), **Next goal** (from snapshot), **Today** (activityXP / cap — phrased "Today's adventure energy", no pressure), **Companion** (equipped creature art + bond tier or "No companion yet"), **Settlement preview** (cabin art at current stage, link), **Quick actions** (Log activity, Open map, Game hub). If `welcomeBack` → Welcome back modal.

### Activity log
- Activity type tiles (6), duration slider + number (5–180), optional distance, optional note.
- **Live reward preview** computed from `/config` rules (labelled "Estimated"): XP and resources. Server result is authoritative.
- Generate `clientActivityId = ulid()` when the form mounts; keep it until success → regenerate. (Retry after network error reuses it ⇒ no double reward.)
- Disable submit while pending.
- On success: reward toast sequence (XP count-up, resource pills pop, level-up banner, unlock banner "Frostwood Forest is now open!" with button to map).
- Label: "Manual entry — logged on your honour, Guardian."

### Winter map
- Stylised illustrated map (single image or CSS grid of 5 region tiles positioned absolutely).
- Region tile states: Available (glow, clickable), Locked (desaturated + lock + "Log any activity to open"), Coming soon (frosted + badge).
- Click Frostwood → side panel: lore + "Frozen North Rescue Trail" expedition → `/app/expedition/rescue-trail`.
- Click Emberforge → `/app/settlement`.

### Game Hub
Grid of 5 mission cards (data from `/config.missions` + `snapshot.missions`). Each: art, title, genre chip, "Why it matters" line, reward icons, status badge, recommended level. Only `AVAILABLE`/`COMPLETED` cards have a **Play** button. Coming-soon cards have **no button** and 60% opacity.

### Expedition detail
Story paragraph, objective ("Reach the summit and rescue the stranded creature"), controls legend, rewards preview (first clear vs repeat), companion selector (cosmetic). **Start** → `POST /expeditions/rescue-trail/start` → navigate to `/app/play/rescue-trail` with `{ runId }` in router state.

### Play
Mounts `<PhaserGame runId=… />` (see `07-MINIGAME-PHASER.md`). The play screen stays video-free; Phaser draws layered runtime textures from `src/game/art.ts`. Listens on EventBus for `run-finished` → `POST /complete` → navigate `/app/results` with response. Show "Saving your rescue…" overlay while pending. Pause button + "Leave" (confirm → `completed:false`). On a network error: keep the stats in state and show **Retry** (same `runId`, so it's safe).

### Results
Big "Rescue complete!" / "Trail abandoned" hero with a faded scene poster, score and time badges, staggered reward reveal, **creature reveal animation** on first clear ("Snowfox has joined you!"), buttons: **Restore the village** (→ settlement), **Play again**, **Back to map**. Values still come only from the server response.

### Creatures
Grid: owned cards (art, name, rarity, habitat, lore, bond bar + tier, **Equip**) and undiscovered silhouettes with hint text.

### Settlement (Emberforge Village)
- Village scene: 3 structure slots on a snowy background.
- Each structure card: art for current stage (see `13-ASSETS` for CSS-filter fallback), stage name, stage pips (●●○), next cost with have/need per resource (red if short), **Restore** button (disabled + reason if locked/can't afford).
- Restore success: 800ms "thaw" animation from `StructureScene` (ice overlay fades, warm glow and ember flash rise) on both the card and the hero + message. The server response still decides the new stage.
- `409 STAGE_CONFLICT` → invalidate snapshot and toast "The village changed — refreshed."

### Profile
Attributes bars, achievements grid, last 20 activities (`GET /activities`), sign out, "Your data" note (what we store).

## 7. Shared components (`src/components/`)
`Button`, `Card`, `Badge`, `ResourcePill` (icon + count + optional delta), `XPBar`, `Modal`, `Toast` (simple context), `StagePips`, `LockOverlay`, `Snowfall`, `PageHeader`, `EmptyState`, `Spinner`, `ErrorBanner` (maps `ApiRequestError.code` to friendly text), `AmbientVideo`, `ScenePoster`, `StructureScene`.

## 8. Error copy map
| Code | Message shown |
|---|---|
| `INSUFFICIENT_RESOURCES` | "Not quite enough yet — you need {missing}." |
| `DAILY_LIMIT` | "You've logged plenty today. Your journal is full until tomorrow — rest well!" |
| `RUN_INVALID` | "That run couldn't be verified. Start a fresh expedition." |
| `ALREADY_CLAIMED` | "These rewards are already in your pack." |
| `LOCKED` | server message |
| network / 5xx | "The blizzard interrupted the signal. Try again." |

## 9. Accessibility & polish checklist
- All interactive elements keyboard-reachable, visible focus ring (`focus-visible:ring-2 ring-frost-400`).
- Icons have `aria-label`; resource pills read "6 timber".
- `prefers-reduced-motion`: disable snowfall and count-up animations.
- Sound off by default; mute toggle persists in `localStorage` (wrapped in try/catch).
- Test at 375px, 768px, 1280px widths.
