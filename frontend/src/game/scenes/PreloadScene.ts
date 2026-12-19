import Phaser from 'phaser';
import { generateGameTextures } from '../art';

/** Maps a server-supplied level id to the Phaser scene that plays it. */
const LEVEL_SCENES: Record<string, string> = {
  'rescue-trail-v1': 'TrailScene',
  'sleigh-rush-v1': 'SleighScene',
  'workshop-siege-v1': 'WorkshopSiegeScene',
  'lost-dispatch-v1': 'LostDispatchScene',
  'gift-frenzy-v1': 'GiftFrenzyScene',
};

/** Generates every texture at runtime so the demo has no external asset dependency. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  create(): void {
    // DECISION: Texture keys and sprite sizes stay fixed so art polish cannot alter physics.
    generateGameTextures(this);

    const level = String(this.registry.get('level') ?? 'rescue-trail-v1');
    // DECISION: Unknown levels fall back to the demo loop rather than showing a blank canvas.
    this.scene.start(LEVEL_SCENES[level] ?? 'TrailScene');
    this.scene.launch('HudScene');
  }
}
