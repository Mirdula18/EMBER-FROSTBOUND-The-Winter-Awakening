import Phaser from 'phaser';
import { generateGameTextures } from '../art';

/** Generates every texture at runtime so the demo has no external asset dependency. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  create(): void {
    // DECISION: Texture keys and sprite sizes stay fixed so art polish cannot alter physics.
    generateGameTextures(this);

    const level = String(this.registry.get('level') ?? 'rescue-trail-v1');
    this.scene.start(level === 'sleigh-rush-v1' ? 'SleighScene' : 'TrailScene');
    this.scene.launch('HudScene');
  }
}
