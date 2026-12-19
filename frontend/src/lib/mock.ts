// DECISION: Dev with VITE_USE_MOCKS=1 (or no VITE_API_URL) uses localStorage so
// the full A1–A13 demo is reviewable before AWS exists. Deployed bundles never do.
import type {
  ActivityRecord,
  ActivityType,
  ActivityTypeConfig,
  Attributes,
  CompleteRunResponse,
  CreatureId,
  GameConfig,
  LogActivityResponse,
  MissionId,
  OwnedCreature,
  PartialResources,
  PlayerSnapshot,
  Resources,
  RestoreResponse,
  SnapshotResponse,
  StartRunResponse,
  StructureId,
} from './types';
import { newUlid } from './ulid';

const STORAGE_KEY = 'ember-frostbound-mock-v1';

export class MockApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'MockApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const ACTIVITY_TYPES: ActivityTypeConfig[] = [
  { id: 'walk', label: 'Walk', attribute: 'exploration', minDuration: 5, maxDuration: 180, affinityRegion: 'frostwood', resourceRules: [{ resource: 'timber', multiplier: 1, divisor: 1, min: 0 }] },
  { id: 'hike', label: 'Hike', attribute: 'exploration', minDuration: 5, maxDuration: 180, affinityRegion: 'frostwood', resourceRules: [{ resource: 'timber', multiplier: 1, divisor: 1, min: 0 }] },
  { id: 'run', label: 'Run', attribute: 'agility', minDuration: 5, maxDuration: 180, affinityRegion: 'blizzard-peaks', resourceRules: [{ resource: 'timber', multiplier: 1, divisor: 1, min: 0 }, { resource: 'guildTokens', multiplier: 1, divisor: 2, min: 0 }] },
  { id: 'cycle', label: 'Cycle', attribute: 'traversal', minDuration: 5, maxDuration: 180, affinityRegion: 'crystal-lake', resourceRules: [{ resource: 'timber', multiplier: 1, divisor: 1, min: 0 }, { resource: 'crystal', multiplier: 1, divisor: 3, min: 0 }] },
  { id: 'strength', label: 'Strength', attribute: 'construction', minDuration: 5, maxDuration: 180, affinityRegion: 'emberforge', resourceRules: [{ resource: 'timber', multiplier: 2, divisor: 1, min: 0 }] },
  { id: 'yoga', label: 'Yoga / Mobility', attribute: 'bonding', minDuration: 5, maxDuration: 180, affinityRegion: 'aurora-sanctuary', resourceRules: [{ resource: 'warmstone', multiplier: 1, divisor: 2, min: 1 }] },
];

export const MOCK_CONFIG: GameConfig = {
  version: '2026-12-19',
  activityTypes: ACTIVITY_TYPES,
  rewardRules: {
    baseXP: 20,
    xpPerMinute: 2,
    maxRewardMinutes: 120,
    minutesPerUnit: 10,
    dailyXPCap: 300,
    dailyActivityCap: 10,
    maxDistanceKm: 200,
    maxNoteLength: 140,
    bondAffinityMultiplier: 3,
    maxBond: 100,
  },
  missionRules: {
    minRunSeconds: 25,
    maxRunSeconds: 1800,
    maxCrystals: 12,
    maxSupplies: 3,
    maxCheckpoints: 2,
    rewardedRepeatsPerDay: 3,
    firstClear: { xp: 50, crystalMultiplier: 1, crystalDivisor: 1, resources: { warmstone: 2, guildTokens: 5 } },
    repeat: { xp: 15, crystalMultiplier: 1, crystalDivisor: 2, resources: { guildTokens: 1 } },
    score: { perCrystal: 100, perSupply: 250, parSeconds: 120, perSecondUnderPar: 5 },
    byMission: {
      'rescue-trail': {
        firstClear: { xp: 50, crystalMultiplier: 1, crystalDivisor: 1, resources: { warmstone: 2, guildTokens: 5 } },
        repeat: { xp: 15, crystalMultiplier: 1, crystalDivisor: 2, resources: { guildTokens: 1 } },
        score: { perCrystal: 100, perSupply: 250, parSeconds: 120, perSecondUnderPar: 5 },
      },
      'sleigh-rush': {
        firstClear: { xp: 40, crystalMultiplier: 0, crystalDivisor: 1, resources: { timber: 4, guildTokens: 8 } },
        repeat: { xp: 12, crystalMultiplier: 0, crystalDivisor: 1, resources: { guildTokens: 2 } },
        score: { perCrystal: 150, perSupply: 200, parSeconds: 90, perSecondUnderPar: 6 },
      },
      // DECISION: mirrors backend/src/domain/game_config.py MISSION_REWARDS for the three new mini games.
      'workshop-siege': {
        firstClear: { xp: 45, crystalMultiplier: 0, crystalDivisor: 1, resources: { timber: 3, warmstone: 1, guildTokens: 4 } },
        repeat: { xp: 12, crystalMultiplier: 0, crystalDivisor: 1, resources: { guildTokens: 2 } },
        score: { perCrystal: 100, perSupply: 250, parSeconds: 100, perSecondUnderPar: 5 },
      },
      'lost-dispatch': {
        firstClear: { xp: 45, crystalMultiplier: 1, crystalDivisor: 2, resources: { guildTokens: 5 } },
        repeat: { xp: 12, crystalMultiplier: 1, crystalDivisor: 3, resources: { guildTokens: 1 } },
        score: { perCrystal: 80, perSupply: 350, parSeconds: 120, perSecondUnderPar: 4 },
      },
      'gift-frenzy': {
        firstClear: { xp: 45, crystalMultiplier: 0, crystalDivisor: 1, resources: { timber: 2, guildTokens: 6 } },
        repeat: { xp: 12, crystalMultiplier: 0, crystalDivisor: 1, resources: { guildTokens: 2 } },
        score: { perCrystal: 90, perSupply: 300, parSeconds: 100, perSecondUnderPar: 5 },
      },
    },
  },
  levels: [0, 100, 250, 450, 700, 1000, 1350, 1750, 2200, 2700],
  maxLevel: 10,
  bondTiers: [
    { min: 0, tier: 'Wary' },
    { min: 25, tier: 'Curious' },
    { min: 50, tier: 'Friendly' },
    { min: 75, tier: 'Loyal' },
    { min: 100, tier: 'Kindred' },
  ],
  starterInventory: { timber: 4, crystal: 0, warmstone: 0, guildTokens: 0 },
  avatars: ['guardian-1', 'guardian-2', 'guardian-3', 'guardian-4'],
  resources: [
    { id: 'timber', name: 'Timber', description: 'Used to repair cabins and workshops.' },
    { id: 'crystal', name: 'Frost Crystal', description: 'Found in frozen places and rescue missions.' },
    { id: 'warmstone', name: 'Warmstone', description: 'Brings heat and light to restored structures.' },
    { id: 'guildTokens', name: 'Guild Tokens', description: 'Saved for the Festival Market — coming soon.' },
  ],
  structures: [
    {
      id: 'cabin', name: "Guardian's Cabin", stages: ['Frozen', 'Repaired', 'Warm & Lit'],
      costs: [{ timber: 6 }, { timber: 4, warmstone: 2 }], prerequisite: null,
      messages: ["The cabin's door swings open again. Smoke curls from the chimney.", 'The windows glow. The hearth is warm again.'],
    },
    {
      id: 'workshop', name: "Toymaker's Workshop", stages: ['Damaged', 'Rebuilt', 'Operational'],
      costs: [{ timber: 10, crystal: 3 }, { timber: 8, crystal: 5, warmstone: 2 }],
      prerequisite: { kind: 'structure', id: 'cabin', stage: 1, label: 'Repair the cabin first' },
      messages: ['The workshop roof is whole again. The benches wait for tiny hands.', "The toymaker's lamps flicker on. The workshop is operational."],
    },
    {
      id: 'sanctuary', name: 'Creature Sanctuary', stages: ['Overgrown', 'Cleared', 'Restored'],
      costs: [{ timber: 6, crystal: 4 }, { crystal: 8, warmstone: 3 }],
      prerequisite: { kind: 'creature', id: 'snowfox', label: 'Discover the Snowfox first' },
      messages: ['The path clears. Frost Owl watches from the old stone wall.', 'Every discovered creature has a warm place to rest.'],
    },
  ],
  creatures: [
    { id: 'snowfox', name: 'Snowfox', rarity: 'Common', habitat: 'frostwood', affinity: ['walk', 'hike'], lore: 'Curious, quick, and always one paw ahead on the trail.', hint: 'Rumoured to live near the Frostwood trail…' },
    { id: 'frost-owl', name: 'Frost Owl', rarity: 'Rare', habitat: 'aurora-sanctuary', affinity: ['yoga'], lore: 'Patient and still. Sees the path when the snow settles.', hint: 'Some say it waits where the aurora touches the grove…' },
  ],
  missions: [
    { id: 'rescue-trail', title: 'Frozen North Rescue Trail', genre: 'Platformer / adventure', region: 'frostwood', playable: true, recommendedLevel: 1, pitch: 'Cross the frozen forest and ice caves to rescue a stranded creature.', rewardTypes: ['crystal', 'warmstone', 'guildTokens', 'creature'], level: 'rescue-trail-v1', unlock: { kind: 'activity', count: 1, label: 'Log any activity to open Frostwood Forest.' }, creature: 'snowfox' },
    { id: 'sleigh-rush', title: 'Sleigh Rush', genre: 'Frost trail sprint', region: 'blizzard-peaks', playable: true, recommendedLevel: 1, pitch: 'Carry emergency supplies across Blizzard Peaks after the first rescue opens the pass.', rewardTypes: ['timber', 'guildTokens'], level: 'sleigh-rush-v1', unlock: { kind: 'mission', id: 'rescue-trail', clears: 1, label: 'Clear the Rescue Trail to open Blizzard Peaks.' }, creature: null },
    { id: 'workshop-siege', title: 'Workshop Under Siege', genre: 'Tower defense', region: 'emberforge', playable: true, recommendedLevel: 2, pitch: 'Protect the toy workshop from rogue wind-up toys before they reach the door.', rewardTypes: ['timber', 'warmstone', 'guildTokens'], level: 'workshop-siege-v1', unlock: { kind: 'mission', id: 'sleigh-rush', clears: 1, label: 'Clear Sleigh Rush to defend the workshop.' }, creature: null },
    { id: 'lost-dispatch', title: 'The Lost Dispatch', genre: 'Puzzle / escape room', region: 'emberforge', playable: true, recommendedLevel: 2, pitch: 'Decode the frozen signal and recover the lost winter dispatch.', rewardTypes: ['crystal', 'guildTokens'], level: 'lost-dispatch-v1', unlock: { kind: 'mission', id: 'workshop-siege', clears: 1, label: 'Defend the workshop to uncover the lost dispatch.' }, creature: null },
    { id: 'gift-frenzy', title: 'Gift Factory Frenzy', genre: 'Time management', region: 'emberforge', playable: true, recommendedLevel: 2, pitch: 'Sort, wrap, and load gifts before the festival sleigh leaves.', rewardTypes: ['timber', 'guildTokens'], level: 'gift-frenzy-v1', unlock: { kind: 'mission', id: 'lost-dispatch', clears: 1, label: 'Recover the dispatch to open the gift factory.' }, creature: null },
  ],
  regions: [
    { id: 'emberforge', name: 'Emberforge Village', theme: 'Abandoned settlement, cabins, workshop', lore: "Cold hearths wait for a Guardian's return.", comingSoon: false },
    { id: 'frostwood', name: 'Frostwood Forest', theme: 'Snowy woodland, hidden trails', lore: 'The first path thaws when you move in your own world.', comingSoon: false },
    { id: 'blizzard-peaks', name: 'Blizzard Peaks', theme: 'Windy ridges, steep paths', lore: 'The supply pass opens after the first rescue.', comingSoon: false },
    { id: 'crystal-lake', name: 'Crystal Lake', theme: 'Frozen lake, ice routes', lore: 'Shards of old magic sing beneath the ice.', comingSoon: true },
    { id: 'aurora-sanctuary', name: 'Aurora Sanctuary', theme: 'Quiet grove beneath the aurora', lore: 'The creatures rest where the sky is green.', comingSoon: true },
  ],
  achievements: [
    { id: 'first-steps', name: 'First Steps', description: 'Log your first activity.' },
    { id: 'first-expedition', name: 'Trailblazer', description: 'Clear the Rescue Trail once.' },
    { id: 'new-friend', name: 'New Friend', description: 'Discover a creature.' },
    { id: 'hearthkeeper', name: 'Hearthkeeper', description: 'Restore a structure to stage 1.' },
    { id: 'warm-hearth', name: 'Warm Hearth', description: 'Restore the cabin to stage 2.' },
    { id: 'kindred', name: 'Kindred Spirit', description: 'Reach Kindred bond with a creature.' },
  ],
};

interface MockRun {
  runId: string;
  missionId: string;
  status: 'STARTED' | 'CLAIMED' | 'ABANDONED';
  startedAt: string;
}

interface MockState {
  created: boolean;
  displayName: string;
  avatar: string;
  preferredActivities: ActivityType[];
  createdAt: string;
  totalXP: number;
  activityCount: number;
  attributes: Attributes;
  inventory: Resources;
  activities: ActivityRecord[];
  seenIds: string[];
  structures: Record<StructureId, number>;
  creatures: OwnedCreature[];
  equippedCreature: CreatureId | null;
  missionClearsById: Record<string, number>;
  bestScoreById: Record<string, number>;
  missionRewardedRepeatsById: Record<string, number>;
  runs: MockRun[];
}

type LegacyMockState = Partial<MockState> & {
  missionClears?: number;
  bestScore?: number;
  missionRewardedRepeats?: number;
};

function emptyState(): MockState {
  return {
    created: false,
    displayName: 'Guardian',
    avatar: 'guardian-1',
    preferredActivities: [],
    createdAt: new Date().toISOString(),
    totalXP: 0,
    activityCount: 0,
    attributes: { exploration: 0, agility: 0, traversal: 0, construction: 0, bonding: 0 },
    inventory: { ...MOCK_CONFIG.starterInventory },
    activities: [],
    seenIds: [],
    structures: { cabin: 0, workshop: 0, sanctuary: 0 },
    creatures: [],
    equippedCreature: null,
    missionClearsById: {},
    bestScoreById: {},
    missionRewardedRepeatsById: {},
    runs: [],
  };
}

function read(): MockState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as LegacyMockState;
    const legacyClears = Number(parsed.missionClears ?? 0);
    const legacyBest = Number(parsed.bestScore ?? 0);
    const legacyRepeats = Number(parsed.missionRewardedRepeats ?? 0);
    return {
      ...emptyState(),
      ...parsed,
      inventory: { ...MOCK_CONFIG.starterInventory, ...parsed.inventory },
      structures: { ...emptyState().structures, ...parsed.structures },
      attributes: { ...emptyState().attributes, ...parsed.attributes },
      creatures: parsed.creatures ?? [],
      runs: parsed.runs ?? [],
      missionClearsById: {
        ...(legacyClears > 0 ? { 'rescue-trail': legacyClears } : {}),
        ...parsed.missionClearsById,
      },
      bestScoreById: {
        ...(legacyBest > 0 ? { 'rescue-trail': legacyBest } : {}),
        ...parsed.bestScoreById,
      },
      missionRewardedRepeatsById: {
        ...(legacyRepeats > 0 ? { 'rescue-trail': legacyRepeats } : {}),
        ...parsed.missionRewardedRepeatsById,
      },
    };
  } catch {
    return emptyState();
  }
}

function write(state: MockState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function levelFor(xp: number): number {
  let level = 1;
  while (level < MOCK_CONFIG.maxLevel && xp >= MOCK_CONFIG.levels[level]) level += 1;
  return level;
}

function bondTier(points: number): OwnedCreature['bondTier'] {
  let tier: OwnedCreature['bondTier'] = 'Wary';
  for (const entry of MOCK_CONFIG.bondTiers) {
    if (points >= entry.min) tier = entry.tier;
  }
  return tier;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function structureLocked(configId: StructureId, state: MockState): string | null {
  if (configId === 'workshop' && state.structures.cabin < 1) return 'Repair the cabin first';
  if (configId === 'sanctuary' && !state.creatures.some((item) => item.creatureId === 'snowfox')) {
    return 'Discover the Snowfox first';
  }
  return null;
}

function nextGoal(state: MockState): string {
  if (state.activityCount === 0) return 'Log any activity to thaw the Frostwood trail.';
  if ((state.missionClearsById['rescue-trail'] ?? 0) === 0) return 'A creature is stranded on the Frozen North trail. Ready to help?';
  const cabin = state.structures.cabin;
  if (cabin === 0) {
    const cost = MOCK_CONFIG.structures[0].costs[0].timber ?? 0;
    const missing = Math.max(0, cost - state.inventory.timber);
    return missing === 0
      ? 'You have enough timber to repair the cabin!'
      : `Gather ${missing} more timber to repair the cabin.`;
  }
  if ((state.missionClearsById['sleigh-rush'] ?? 0) === 0) return 'The Blizzard Peaks supply pass is open. Ride Sleigh Rush to carry supplies home.';
  if ((state.missionClearsById['workshop-siege'] ?? 0) === 0) return 'Rogue toys are rattling the workshop. Defend it to keep Emberforge safe.';
  if ((state.missionClearsById['lost-dispatch'] ?? 0) === 0) return 'A frozen signal is flickering in Emberforge. Solve the Lost Dispatch.';
  if ((state.missionClearsById['gift-frenzy'] ?? 0) === 0) return 'The festival sleigh is almost ready. Help in the Gift Factory Frenzy.';
  for (const config of MOCK_CONFIG.structures) {
    const stage = state.structures[config.id];
    if (stage >= 2) continue;
    const cost = config.costs[stage];
    const locked = structureLocked(config.id, state);
    if (locked) continue;
    const missing = Object.entries(cost).filter(
      ([name, amount]) => state.inventory[name as keyof Resources] < amount,
    );
    if (missing.length === 0) return `You have enough resources to restore the ${config.name}!`;
  }
  return 'Emberforge is alive again. More of the kingdom awakens soon.';
}

function snapshot(state: MockState): PlayerSnapshot {
  const level = levelFor(state.totalXP);
  const floor = MOCK_CONFIG.levels[level - 1];
  const today = todayKey();
  const todayActivities = state.activities.filter((item) => item.createdAt.startsWith(today));
  const hasActivity = state.activityCount > 0;
  const creatureIds = new Set(state.creatures.map((item) => item.creatureId));

  const structures = MOCK_CONFIG.structures.map((config) => {
    const stage = state.structures[config.id];
    const cost = config.costs[stage] ?? null;
    const lockedReason = structureLocked(config.id, state);
    const canAfford = Boolean(cost) && Object.entries(cost ?? {}).every(
      ([name, amount]) => state.inventory[name as keyof Resources] >= amount,
    ) && !lockedReason;
    return {
      structureId: config.id,
      stage: stage as 0 | 1 | 2,
      stageName: config.stages[stage],
      maxStage: 2 as const,
      nextCost: cost,
      canAfford,
      locked: Boolean(lockedReason),
      lockedReason,
    };
  });

  return {
    profile: {
      displayName: state.displayName,
      avatar: state.avatar,
      preferredActivities: state.preferredActivities,
      level,
      totalXP: state.totalXP,
      xpIntoLevel: state.totalXP - floor,
      xpForNextLevel: level >= MOCK_CONFIG.maxLevel ? 0 : MOCK_CONFIG.levels[level] - floor,
      attributes: state.attributes,
      activityCount: state.activityCount,
      equippedCreature: state.equippedCreature,
      createdAt: state.createdAt,
      lastSeenAt: new Date().toISOString(),
    },
    inventory: state.inventory,
    creatures: state.creatures.map((item) => ({ ...item, bondTier: bondTier(item.bondPoints) })),
    structures,
    missions: MOCK_CONFIG.missions.map((config) => ({
      missionId: config.id,
      status: missionStatus(config, state),
      clears: state.missionClearsById[config.id] ?? 0,
      bestScore: state.bestScoreById[config.id] ?? 0,
      rewardedRepeatsLeftToday: config.playable
        ? Math.max(
            0,
            MOCK_CONFIG.missionRules.rewardedRepeatsPerDay
              - (state.missionRewardedRepeatsById[config.id] ?? 0),
          )
        : 0,
    })),
    regions: MOCK_CONFIG.regions.map((config) => {
      // DECISION: a region opens when any mission in it opens, so later missions cannot lock earlier ones.
      const regionMissions = MOCK_CONFIG.missions.filter((item) => item.region === config.id);
      const allLocked = regionMissions.length > 0
        && regionMissions.every((item) => missionStatus(item, state) === 'LOCKED');
      return {
        regionId: config.id,
        status: allLocked
          ? 'LOCKED'
          : regionMissions.length === 0 && config.comingSoon
            ? 'COMING_SOON'
            : 'AVAILABLE',
        lockedReason: allLocked ? regionMissions[0]?.unlock?.label ?? null : null,
      };
    }),
    achievements: [
      { id: 'first-steps', name: 'First Steps', unlocked: hasActivity },
      { id: 'first-expedition', name: 'Trailblazer', unlocked: (state.missionClearsById['rescue-trail'] ?? 0) > 0 },
      { id: 'new-friend', name: 'New Friend', unlocked: creatureIds.size > 0 },
      { id: 'hearthkeeper', name: 'Hearthkeeper', unlocked: Object.values(state.structures).some((stage) => stage >= 1) },
      { id: 'warm-hearth', name: 'Warm Hearth', unlocked: state.structures.cabin >= 2 },
      { id: 'kindred', name: 'Kindred Spirit', unlocked: state.creatures.some((item) => item.bondPoints >= 100) },
    ],
    today: {
      date: today,
      activityXP: todayActivities.reduce((sum, item) => sum + item.awardedXP, 0),
      activityXPCap: MOCK_CONFIG.rewardRules.dailyXPCap,
      activities: todayActivities.length,
      activitiesCap: MOCK_CONFIG.rewardRules.dailyActivityCap,
    },
    nextGoal: nextGoal(state),
    welcomeBack: false,
  };
}

function requireCreated(state: MockState): void {
  if (!state.created) throw new MockApiError(404, 'PLAYER_NOT_FOUND', 'Create your Guardian first.');
}

function numberField(body: Record<string, unknown>, field: string, min: number, max: number): number {
  const value = Number(body[field] ?? 0);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new MockApiError(400, 'VALIDATION_ERROR', `${field} must be between ${min} and ${max}.`);
  }
  return value;
}

function addResources(inventory: Resources, resources: PartialResources): void {
  for (const [name, amount] of Object.entries(resources)) {
    inventory[name as keyof Resources] += amount ?? 0;
  }
}

function missionProfile(missionId: string): NonNullable<GameConfig['missionRules']['byMission'][MissionId]> {
  return MOCK_CONFIG.missionRules.byMission[missionId as keyof typeof MOCK_CONFIG.missionRules.byMission]
    ?? MOCK_CONFIG.missionRules.byMission['rescue-trail']!;
}

function missionScore(missionId: string, crystals: number, supplies: number, seconds: number): number {
  const score = missionProfile(missionId).score;
  return crystals * score.perCrystal + supplies * score.perSupply
    + Math.max(0, score.parSeconds - seconds) * score.perSecondUnderPar;
}

function missionUnlocked(config: GameConfig['missions'][number], state: MockState): boolean {
  if (!config.unlock) return false;
  if (config.unlock.kind === 'activity') return state.activityCount >= config.unlock.count;
  return (state.missionClearsById[config.unlock.id] ?? 0) >= config.unlock.clears;
}

function missionStatus(
  config: GameConfig['missions'][number],
  state: MockState,
): PlayerSnapshot['missions'][number]['status'] {
  if (!config.playable) return 'COMING_SOON';
  if ((state.missionClearsById[config.id] ?? 0) > 0) return 'COMPLETED';
  return missionUnlocked(config, state) ? 'AVAILABLE' : 'LOCKED';
}

export async function mockRequest<T>(rawPath: string, init: RequestInit = {}): Promise<T> {
  const path = rawPath.split('?')[0] ?? rawPath;
  await Promise.resolve();
  const method = init.method ?? 'GET';
  const body: Record<string, unknown> = typeof init.body === 'string' && init.body
    ? (JSON.parse(init.body) as Record<string, unknown>)
    : {};
  const state = read();

  if (path === '/config') return MOCK_CONFIG as T;

  if (path === '/players' && method === 'POST') {
    state.created = true;
    state.displayName = String(body.displayName ?? 'Guardian');
    state.avatar = String(body.avatar ?? 'guardian-1');
    state.preferredActivities = (body.preferredActivities ?? []) as ActivityType[];
    state.createdAt = new Date().toISOString();
    write(state);
    return { snapshot: snapshot(state) } as SnapshotResponse as T;
  }

  if (path === '/players/me') {
    requireCreated(state);
    return { snapshot: snapshot(state) } as SnapshotResponse as T;
  }

  if (path === '/activities' && method === 'GET') {
    return { items: [...state.activities].reverse() } as T;
  }

  if (path === '/activities' && method === 'POST') {
    requireCreated(state);
    const clientId = String(body.clientActivityId ?? '');
    const existing = state.activities.find((item) => item.activityId === clientId);
    if (existing) {
      return {
        activity: existing,
        reward: { xp: 0, resources: {}, bond: null, capped: false, message: 'Already recorded — no extra reward this time.' },
        levelUp: null,
        unlocks: [],
        duplicate: true,
        snapshot: snapshot(state),
      } as LogActivityResponse as T;
    }

    const type = String(body.type ?? 'walk') as ActivityType;
    const durationMin = numberField(body, 'durationMin', 5, 180);
    const rule = ACTIVITY_TYPES.find((item) => item.id === type) ?? ACTIVITY_TYPES[0];
    const snap = snapshot(state);
    if (snap.today.activities >= snap.today.activitiesCap) {
      throw new MockApiError(429, 'DAILY_LIMIT', "You've logged plenty today. Your journal is full until tomorrow — rest well!");
    }

    const minutes = Math.min(durationMin, MOCK_CONFIG.rewardRules.maxRewardMinutes);
    const units = Math.max(1, Math.floor(minutes / MOCK_CONFIG.rewardRules.minutesPerUnit));
    const rawXP = MOCK_CONFIG.rewardRules.baseXP + MOCK_CONFIG.rewardRules.xpPerMinute * minutes;
    const xp = Math.min(rawXP, Math.max(0, MOCK_CONFIG.rewardRules.dailyXPCap - snap.today.activityXP));
    const ratio = rawXP > 0 ? xp / rawXP : 0;
    const resources: PartialResources = {};
    for (const resourceRule of rule.resourceRules) {
      const amount = Math.max(resourceRule.min, Math.floor((units * resourceRule.multiplier) / resourceRule.divisor));
      const scaled = Math.floor(amount * ratio);
      if (scaled > 0) resources[resourceRule.resource] = scaled;
    }
    const oldLevel = snap.profile.level;
    const newLevel = levelFor(state.totalXP + xp);
    const record: ActivityRecord = {
      activityId: clientId || newUlid(),
      activityType: type,
      durationMin,
      distanceKm: typeof body.distanceKm === 'number' ? body.distanceKm : null,
      note: typeof body.note === 'string' ? body.note : null,
      awardedXP: xp,
      resources,
      capped: xp < rawXP,
      createdAt: new Date().toISOString(),
    };

    state.activities.push(record);
    state.seenIds.push(record.activityId);
    state.totalXP += xp;
    state.activityCount += 1;
    state.attributes[rule.attribute] += durationMin;
    addResources(state.inventory, resources);
    const equipped = state.creatures.find((item) => item.creatureId === state.equippedCreature);
    if (equipped) {
      const affinity = MOCK_CONFIG.creatures.find((item) => item.id === equipped.creatureId)?.affinity ?? [];
      const gain = units * (affinity.includes(type) ? MOCK_CONFIG.rewardRules.bondAffinityMultiplier : 1);
      equipped.bondPoints = Math.min(MOCK_CONFIG.rewardRules.maxBond, equipped.bondPoints + gain);
    }
    write(state);

    const labels: Record<keyof Resources, string> = {
      timber: 'Timber', crystal: 'Frost Crystal', warmstone: 'Warmstone', guildTokens: 'Guild Tokens',
    };
    const parts = [`+${xp} XP`];
    for (const [name, amount] of Object.entries(resources)) {
      parts.push(`+${amount} ${labels[name as keyof Resources]}`);
    }
    return {
      activity: record,
      reward: {
        xp,
        resources,
        bond: equipped ? { creatureId: equipped.creatureId, points: equipped.bondPoints } : null,
        capped: record.capped,
        message: record.capped
          ? "You've earned today's full reward — this activity is still recorded in your journal. Rest well, Guardian."
          : `${parts.join(' · ')} — the Frostwood trail is thawing!`,
      },
      levelUp: newLevel > oldLevel ? { from: oldLevel, to: newLevel } : null,
      unlocks: state.activityCount === 1 ? [{ kind: 'region', id: 'frostwood', message: 'Frostwood Forest is now open!' }] : [],
      duplicate: false,
      snapshot: snapshot(state),
    } as LogActivityResponse as T;
  }

  if (path === '/world') {
    const snap = snapshot(state);
    return { regions: snap.regions, structures: snap.structures, missions: snap.missions } as T;
  }

  if (/^\/expeditions\/[^/]+\/start$/.test(path) && method === 'POST') {
    requireCreated(state);
    const missionId = path.split('/')[2];
    const mission = MOCK_CONFIG.missions.find((item) => item.id === missionId);
    const snap = snapshot(state);
    const missionState = snap.missions.find((item) => item.missionId === missionId);
    const regionState = snap.regions.find((item) => item.regionId === mission?.region);
    if (!mission?.playable || !mission.level || missionState?.status === 'LOCKED' || regionState?.status === 'LOCKED') {
      throw new MockApiError(403, 'LOCKED', mission?.unlock?.label ?? 'This adventure is not open yet.');
    }
    const run: MockRun = {
      runId: newUlid(),
      missionId,
      status: 'STARTED',
      startedAt: new Date().toISOString(),
    };
    state.runs.push(run);
    write(state);
    return { runId: run.runId, startedAt: run.startedAt, level: mission.level } as StartRunResponse as T;
  }

  if (/^\/expeditions\/[^/]+\/complete$/.test(path) && method === 'POST') {
    requireCreated(state);
    const missionId = path.split('/')[2];
    const runId = String(body.runId ?? '');
    const run = state.runs.find((item) => item.runId === runId);
    if (!run || run.missionId !== missionId) {
      throw new MockApiError(409, 'RUN_INVALID', "We couldn't find this run. Start a new adventure.");
    }
    if (run.status === 'CLAIMED') {
      throw new MockApiError(409, 'ALREADY_CLAIMED', 'This run has already been claimed.');
    }
    if (run.status !== 'STARTED') {
      throw new MockApiError(409, 'RUN_INVALID', 'This run is no longer valid. Start a new adventure.');
    }
    const seconds = Math.max(0, Math.floor((Date.now() - Date.parse(run.startedAt)) / 1000));
    const rules = MOCK_CONFIG.missionRules;
    if (seconds < rules.minRunSeconds || seconds > rules.maxRunSeconds) {
      throw new MockApiError(409, 'RUN_INVALID', 'That run finished outside the allowed window. Start a new adventure.');
    }

    const crystals = numberField(body, 'crystalsCollected', 0, rules.maxCrystals);
    const supplies = numberField(body, 'suppliesCollected', 0, rules.maxSupplies);
    numberField(body, 'checkpointsReached', 0, rules.maxCheckpoints);
    numberField(body, 'clientTimeMs', 0, rules.maxRunSeconds * 1000 + 60_000);
    const completed = body.completed === true;

    if (!completed) {
      run.status = 'ABANDONED';
      write(state);
      return {
        result: { completed: false, score: 0, firstClear: false, newBest: false, seconds },
        reward: { xp: 0, resources: {} },
        discoveredCreature: null,
        levelUp: null,
        snapshot: snapshot(state),
      } as CompleteRunResponse as T;
    }

    const mission = MOCK_CONFIG.missions.find((item) => item.id === missionId);
    const profile = missionProfile(missionId);
    const creatureId = mission?.creature ?? null;
    const clears = state.missionClearsById[missionId] ?? 0;
    const firstClear = clears === 0
      && (!creatureId || !state.creatures.some((item) => item.creatureId === creatureId));
    const repeatsUsed = state.missionRewardedRepeatsById[missionId] ?? 0;
    const repeatsLeft = Math.max(0, rules.rewardedRepeatsPerDay - repeatsUsed);
    const tier = firstClear ? profile.firstClear : profile.repeat;
    const rewardResources: PartialResources = firstClear || repeatsLeft > 0
      ? { ...tier.resources }
      : {};
    const crystalAmount = Math.floor((crystals * tier.crystalMultiplier) / tier.crystalDivisor);
    if (crystalAmount > 0) rewardResources.crystal = (rewardResources.crystal ?? 0) + crystalAmount;
    const rewardXP = firstClear || repeatsLeft > 0 ? tier.xp : 0;
    const score = missionScore(missionId, crystals, supplies, seconds);
    const newBest = score > (state.bestScoreById[missionId] ?? 0);
    const oldLevel = levelFor(state.totalXP);

    run.status = 'CLAIMED';
    state.missionClearsById[missionId] = clears + 1;
    state.bestScoreById[missionId] = Math.max(state.bestScoreById[missionId] ?? 0, score);
    if (!firstClear && rewardXP > 0) state.missionRewardedRepeatsById[missionId] = repeatsUsed + 1;
    state.totalXP += rewardXP;
    addResources(state.inventory, rewardResources);
    let discoveredCreature: CompleteRunResponse['discoveredCreature'] = null;
    if (firstClear && creatureId) {
      state.creatures.push({
        creatureId,
        discoveredAt: new Date().toISOString(),
        bondPoints: 0,
        bondTier: 'Wary',
      });
      state.equippedCreature ??= creatureId;
      discoveredCreature = {
        creatureId,
        name: MOCK_CONFIG.creatures.find((item) => item.id === creatureId)?.name ?? creatureId,
      };
    }
    const newLevel = levelFor(state.totalXP);
    write(state);
    return {
      result: { completed: true, score, firstClear, newBest, seconds },
      reward: { xp: rewardXP, resources: rewardResources },
      discoveredCreature,
      levelUp: newLevel > oldLevel ? { from: oldLevel, to: newLevel } : null,
      snapshot: snapshot(state),
    } as CompleteRunResponse as T;
  }

  if (path === '/creatures' && method === 'GET') {
    const snap = snapshot(state);
    const discovered = new Set(snap.creatures.map((item) => item.creatureId));
    return {
      owned: snap.creatures,
      catalog: MOCK_CONFIG.creatures.map((item) => ({
        id: item.id,
        name: item.name,
        rarity: item.rarity,
        habitat: item.habitat,
        discovered: discovered.has(item.id),
        hint: item.hint,
      })),
    } as T;
  }

  const equipMatch = path.match(/^\/creatures\/([^/]+)\/equip$/);
  if (equipMatch && method === 'POST') {
    requireCreated(state);
    const creatureId = equipMatch[1] as CreatureId;
    if (!state.creatures.some((item) => item.creatureId === creatureId)) {
      throw new MockApiError(404, 'NOT_FOUND', 'Discover this companion before equipping it.');
    }
    state.equippedCreature = creatureId;
    write(state);
    return { snapshot: snapshot(state) } as SnapshotResponse as T;
  }

  const restoreMatch = path.match(/^\/structures\/([^/]+)\/restore$/);
  if (restoreMatch && method === 'POST') {
    requireCreated(state);
    const structureId = restoreMatch[1] as StructureId;
    const config = MOCK_CONFIG.structures.find((item) => item.id === structureId);
    const snap = snapshot(state);
    const current = snap.structures.find((item) => item.structureId === structureId);
    if (!config || !current) throw new MockApiError(404, 'NOT_FOUND', 'That structure is not in the village.');
    if (current.stage >= 2) throw new MockApiError(400, 'VALIDATION_ERROR', 'This structure is fully restored.');
    if (current.locked) throw new MockApiError(403, 'LOCKED', current.lockedReason ?? 'This structure is not ready yet.');
    if (current.stage !== numberField(body, 'expectedStage', 0, 2)) {
      throw new MockApiError(409, 'STAGE_CONFLICT', 'The village changed in another tab. Refresh and try again.');
    }
    const cost = current.nextCost ?? {};
    const missing: PartialResources = {};
    for (const [name, amount] of Object.entries(cost)) {
      const have = state.inventory[name as keyof Resources];
      if (have < amount) missing[name as keyof Resources] = amount - have;
    }
    if (Object.keys(missing).length > 0) {
      throw new MockApiError(409, 'INSUFFICIENT_RESOURCES', 'You need more supplies before this restoration can begin.', { missing });
    }
    for (const [name, amount] of Object.entries(cost)) {
      state.inventory[name as keyof Resources] -= amount;
    }
    const nextStage = current.stage + 1;
    state.structures[structureId] = nextStage;
    let discoveredCreature: RestoreResponse['discoveredCreature'] = null;
    if (structureId === 'sanctuary' && nextStage === 1) {
      if (!state.creatures.some((item) => item.creatureId === 'frost-owl')) {
        state.creatures.push({
          creatureId: 'frost-owl',
          discoveredAt: new Date().toISOString(),
          bondPoints: 0,
          bondTier: 'Wary',
        });
        state.equippedCreature ??= 'frost-owl';
      }
      discoveredCreature = { creatureId: 'frost-owl', name: 'Frost Owl' };
    }
    write(state);
    return {
      structure: { structureId, from: current.stage, to: nextStage, stageName: config.stages[nextStage] },
      spent: cost,
      discoveredCreature,
      message: config.messages[nextStage - 1],
      snapshot: snapshot(state),
    } as RestoreResponse as T;
  }

  throw new MockApiError(400, 'VALIDATION_ERROR', `Unknown mock route: ${method} ${path}`);
}
