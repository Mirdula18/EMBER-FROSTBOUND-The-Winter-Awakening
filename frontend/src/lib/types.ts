// API contract types. Source of truth: docs/05-API-SPEC.md.
// If you change anything here, change the spec in the same commit (AGENTS.md §2).

// ---------------------------------------------------------------------------
// Core state (copied verbatim from 05-API-SPEC "Types")
// ---------------------------------------------------------------------------

export type ActivityType = 'walk' | 'hike' | 'run' | 'cycle' | 'strength' | 'yoga';
export type ResourceId = 'timber' | 'crystal' | 'warmstone' | 'guildTokens';
export type Resources = Record<ResourceId, number>;
export type PartialResources = Partial<Resources>;
export type StructureId = 'cabin' | 'workshop' | 'sanctuary';
export type CreatureId = 'snowfox' | 'frost-owl';
export type MissionId = 'rescue-trail' | 'sleigh-rush' | 'workshop-siege' | 'lost-dispatch' | 'gift-frenzy';
export type RegionId = 'emberforge' | 'frostwood' | 'blizzard-peaks' | 'crystal-lake' | 'aurora-sanctuary';

export interface Attributes {
  exploration: number;
  agility: number;
  traversal: number;
  construction: number;
  bonding: number;
}
export type AttributeId = keyof Attributes;

export interface PlayerProfile {
  displayName: string;
  avatar: string;
  preferredActivities: ActivityType[];
  level: number;
  totalXP: number;
  xpIntoLevel: number; // XP earned since current level started
  xpForNextLevel: number; // XP span of current level (for progress bar); 0 at max level
  attributes: Attributes;
  activityCount: number;
  equippedCreature: CreatureId | null;
  createdAt: string;
  lastSeenAt: string;
}

export type BondTier = 'Wary' | 'Curious' | 'Friendly' | 'Loyal' | 'Kindred';

export interface OwnedCreature {
  creatureId: CreatureId;
  discoveredAt: string;
  bondPoints: number;
  bondTier: BondTier;
}

export interface StructureState {
  structureId: StructureId;
  stage: 0 | 1 | 2;
  stageName: string;
  maxStage: 2;
  nextCost: PartialResources | null; // null when maxed
  canAfford: boolean;
  locked: boolean;
  lockedReason: string | null;
}

export interface MissionState {
  missionId: MissionId;
  status: 'LOCKED' | 'AVAILABLE' | 'COMPLETED' | 'COMING_SOON';
  clears: number;
  bestScore: number;
  rewardedRepeatsLeftToday: number;
}

export interface RegionState {
  regionId: RegionId;
  status: 'AVAILABLE' | 'LOCKED' | 'COMING_SOON';
  lockedReason: string | null;
}

export interface Achievement {
  id: string;
  name: string;
  unlocked: boolean;
}

export interface TodayState {
  date: string;
  activityXP: number;
  activityXPCap: number;
  activities: number;
  activitiesCap: number;
}

export interface PlayerSnapshot {
  profile: PlayerProfile;
  inventory: Resources;
  creatures: OwnedCreature[];
  structures: StructureState[];
  missions: MissionState[];
  regions: RegionState[];
  achievements: Achievement[];
  today: TodayState;
  nextGoal: string;
  welcomeBack: boolean;
}

export interface ActivityRecord {
  activityId: string;
  activityType: ActivityType;
  durationMin: number;
  distanceKm: number | null;
  note: string | null;
  awardedXP: number;
  resources: PartialResources;
  capped: boolean;
  createdAt: string;
}

export interface ApiError {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

// ---------------------------------------------------------------------------
// GET /config — static game catalog
// ---------------------------------------------------------------------------

/** amount = max(min, floor(units * multiplier / divisor)) — see 02-GAME-DESIGN §3.2 */
export interface ResourceRule {
  resource: ResourceId;
  multiplier: number;
  divisor: number;
  min: number;
}

export interface ActivityTypeConfig {
  id: ActivityType;
  label: string;
  attribute: AttributeId;
  minDuration: number;
  maxDuration: number;
  resourceRules: ResourceRule[];
  affinityRegion: RegionId;
}

export interface RewardRules {
  baseXP: number;
  xpPerMinute: number;
  maxRewardMinutes: number;
  minutesPerUnit: number;
  dailyXPCap: number;
  dailyActivityCap: number;
  maxDistanceKm: number;
  maxNoteLength: number;
  bondAffinityMultiplier: number;
  maxBond: number;
}

export interface MissionRewardTier {
  xp: number;
  /** crystal reward = floor(crystalsCollected * crystalMultiplier / crystalDivisor) */
  crystalMultiplier: number;
  crystalDivisor: number;
  resources: PartialResources;
}

export interface MissionRewardProfile {
  firstClear: MissionRewardTier;
  repeat: MissionRewardTier;
  score: { perCrystal: number; perSupply: number; parSeconds: number; perSecondUnderPar: number };
}

export interface MissionRules {
  minRunSeconds: number;
  maxRunSeconds: number;
  maxCrystals: number;
  maxSupplies: number;
  maxCheckpoints: number;
  rewardedRepeatsPerDay: number;
  firstClear: MissionRewardTier;
  repeat: MissionRewardTier;
  score: { perCrystal: number; perSupply: number; parSeconds: number; perSecondUnderPar: number };
  byMission: Partial<Record<MissionId, MissionRewardProfile>>;
}

export interface ResourceConfig {
  id: ResourceId;
  name: string;
  description: string;
}

export type StructurePrerequisite =
  | { kind: 'structure'; id: StructureId; stage: number; label: string }
  | { kind: 'creature'; id: CreatureId; label: string };

export interface StructureConfig {
  id: StructureId;
  name: string;
  stages: string[];
  costs: PartialResources[];
  prerequisite: StructurePrerequisite | null;
  messages: string[]; // flavour line shown when reaching stage 1, 2
}

export interface CreatureConfig {
  id: CreatureId;
  name: string;
  rarity: 'Common' | 'Rare';
  habitat: RegionId;
  affinity: ActivityType[];
  lore: string;
  hint: string;
}

export type MissionUnlock =
  | { kind: 'activity'; count: number; label: string }
  | { kind: 'mission'; id: MissionId; clears: number; label: string };

export interface MissionConfig {
  id: MissionId;
  title: string;
  genre: string;
  region: RegionId;
  playable: boolean;
  recommendedLevel: number;
  pitch: string;
  rewardTypes: (ResourceId | 'creature')[];
  /** Present on playable missions; preview missions omit it. */
  level?: string;
  /** Present on playable missions; preview missions omit it. */
  unlock?: MissionUnlock;
  /** Present when a mission discovers a companion on first clear. */
  creature?: CreatureId | null;
}

export interface RegionConfig {
  id: RegionId;
  name: string;
  theme: string;
  lore: string;
  comingSoon: boolean;
}

export interface AchievementConfig {
  id: string;
  name: string;
  description: string;
}

export interface GameConfig {
  version: string;
  activityTypes: ActivityTypeConfig[];
  rewardRules: RewardRules;
  missionRules: MissionRules;
  levels: number[];
  maxLevel: number;
  bondTiers: { min: number; tier: BondTier }[];
  starterInventory: Resources;
  avatars: string[];
  resources: ResourceConfig[];
  structures: StructureConfig[];
  creatures: CreatureConfig[];
  missions: MissionConfig[];
  regions: RegionConfig[];
  achievements: AchievementConfig[];
}

// ---------------------------------------------------------------------------
// Request / response bodies
// ---------------------------------------------------------------------------

export interface HealthResponse {
  ok: boolean;
  stage: string;
}

export interface SnapshotResponse {
  snapshot: PlayerSnapshot;
}

export interface CreatePlayerBody {
  displayName: string;
  avatar: string;
  preferredActivities: ActivityType[];
}

export interface LogActivityBody {
  clientActivityId: string;
  type: ActivityType;
  durationMin: number;
  distanceKm?: number;
  note?: string;
}

export interface LevelUp {
  from: number;
  to: number;
}

export interface Unlock {
  kind: 'region' | 'mission' | 'structure' | 'creature';
  id: string;
  message: string;
}

export interface ActivityRewardSummary {
  xp: number;
  resources: PartialResources;
  bond: { creatureId: CreatureId; points: number } | null;
  capped: boolean;
  message: string;
}

export interface LogActivityResponse extends SnapshotResponse {
  activity: ActivityRecord;
  reward: ActivityRewardSummary;
  levelUp: LevelUp | null;
  unlocks: Unlock[];
  duplicate: boolean;
}

export interface ActivitiesResponse {
  items: ActivityRecord[];
}

export interface WorldResponse {
  regions: RegionState[];
  structures: StructureState[];
  missions: MissionState[];
}

export interface StartRunResponse {
  runId: string;
  startedAt: string;
  level: string;
}

export interface CompleteRunBody {
  runId: string;
  completed: boolean;
  crystalsCollected: number;
  suppliesCollected: number;
  checkpointsReached: number;
  clientTimeMs: number;
}

export interface CompleteRunResponse extends SnapshotResponse {
  result: { completed: boolean; score: number; firstClear: boolean; newBest: boolean; seconds: number };
  reward: { xp: number; resources: PartialResources };
  discoveredCreature: { creatureId: CreatureId; name: string } | null;
  levelUp: LevelUp | null;
}

export interface CreatureCatalogEntry {
  id: CreatureId;
  name: string;
  rarity: 'Common' | 'Rare';
  habitat: RegionId;
  discovered: boolean;
  hint: string;
}

export interface CreaturesResponse {
  owned: OwnedCreature[];
  catalog: CreatureCatalogEntry[];
}

export interface RestoreResponse extends SnapshotResponse {
  structure: { structureId: StructureId; from: number; to: number; stageName: string };
  spent: PartialResources;
  discoveredCreature: { creatureId: CreatureId; name: string } | null;
  message: string;
}
