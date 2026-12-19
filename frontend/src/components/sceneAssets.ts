import type { RegionId, StructureId } from '../lib/types';

// DECISION: Static posters give data-dense screens atmosphere without adding video or changing state.
export const REGION_POSTERS: Record<RegionId, string> = {
  emberforge: '/video/winter-cabin.webp',
  frostwood: '/video/frostwood-forest.webp',
  'blizzard-peaks': '/video/blizzard-ridge.webp',
  'crystal-lake': '/video/snowfall-conifers.webp',
  'aurora-sanctuary': '/video/snowfall-conifers.webp',
};

export const MISSION_POSTERS: Record<string, string> = {
  'rescue-trail': '/video/frostwood-forest.webp',
  'sleigh-rush': '/video/blizzard-ridge.webp',
  'workshop-siege': '/video/winter-cabin.webp',
  'lost-dispatch': '/video/snowfall-conifers.webp',
  'gift-frenzy': '/video/winter-cabin.webp',
};

export const STRUCTURE_POSTERS: Record<StructureId, string> = {
  cabin: '/video/winter-cabin.webp',
  workshop: '/video/winter-cabin.webp',
  sanctuary: '/video/frostwood-forest.webp',
};

export const DEFAULT_POSTER = '/video/snowfall-conifers.webp';
