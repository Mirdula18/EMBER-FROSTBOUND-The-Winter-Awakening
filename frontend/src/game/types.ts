import type { CompleteRunBody } from '../lib/types';

/** Stats sent from Phaser to React; React adds the authoritative runId. */
export type RunStats = Omit<CompleteRunBody, 'runId'>;

export interface HudState {
  crystals: number;
  supplies: number;
  checkpoints: number;
  elapsedMs: number;
}
