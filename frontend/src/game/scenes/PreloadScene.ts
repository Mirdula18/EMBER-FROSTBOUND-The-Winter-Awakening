import Phaser from 'phaser';

/**
 * Generates every texture at runtime so the demo has no external asset dependency.
 * Texture keys match docs/07-MINIGAME-PHASER.md for a later art swap.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  create(): void {
    const g = this.add.graphics();

    const texture = (key: string, width: number, height: number): void => {
      g.generateTexture(key, width, height);
      g.clear();
    };

    g.fillStyle(0xf8fbff, 1);
    g.fillRect(0, 0, 64, 64);
    g.fillStyle(0xd8e9f6, 1);
    g.fillRect(0, 58, 64, 6);
    texture('tile-snow', 64, 64);

    g.fillStyle(0x8fc9ea, 1);
    g.fillRect(0, 0, 64, 64);
    g.fillStyle(0xdff4ff, 0.9);
    g.fillRect(0, 0, 64, 5);
    g.lineStyle(2, 0x7fc5ea, 0.8);
    g.lineBetween(10, 14, 42, 14);
    g.lineBetween(28, 34, 60, 34);
    texture('tile-ice', 64, 64);

    g.fillStyle(0x162b4d, 1);
    g.fillRect(0, 0, 64, 64);
    g.fillStyle(0x2b4c78, 1);
    g.fillRect(0, 0, 64, 8);
    g.lineStyle(2, 0x4d78a8, 0.6);
    g.lineBetween(6, 20, 50, 20);
    g.lineBetween(20, 40, 60, 40);
    texture('tile-ridge', 64, 64);

    g.fillStyle(0xf8fbff, 1);
    g.fillRect(8, 0, 16, 13);
    g.fillStyle(0x123653, 1);
    g.fillRect(6, 12, 20, 29);
    g.fillStyle(0xf2a66a, 1);
    g.fillRect(6, 10, 20, 6);
    g.fillStyle(0x07101d, 1);
    g.fillRect(11, 5, 3, 3);
    g.fillRect(18, 5, 3, 3);
    g.fillStyle(0x1d5b85, 1);
    g.fillRect(10, 41, 5, 7);
    g.fillRect(17, 41, 5, 7);
    texture('guardian', 32, 48);

    g.fillStyle(0x8fe4ce, 1);
    g.fillTriangle(8, 0, 16, 8, 8, 16);
    g.fillTriangle(8, 16, 0, 8, 8, 0);
    g.fillStyle(0xf8fbff, 0.7);
    g.fillTriangle(8, 2, 12, 8, 8, 9);
    texture('crystal', 16, 16);

    g.fillStyle(0x8b5a3c, 1);
    g.fillRect(0, 2, 24, 22);
    g.fillStyle(0xd97943, 1);
    g.fillRect(0, 2, 24, 4);
    g.fillStyle(0xf8fbff, 1);
    g.fillRect(10, 7, 4, 12);
    g.fillRect(6, 11, 12, 4);
    texture('supply', 24, 24);

    g.fillStyle(0xeaf4ff, 1);
    g.fillEllipse(24, 18, 48, 24);
    g.fillStyle(0xbcdff2, 1);
    g.fillEllipse(24, 22, 34, 10);
    texture('snowdrift', 48, 28);

    g.fillStyle(0x8b5a3c, 1);
    g.fillRect(2, 32, 44, 5);
    g.fillStyle(0x2b4c78, 1);
    g.fillRect(4, 39, 40, 3);
    g.fillStyle(0xf2a66a, 1);
    g.fillRect(10, 32, 16, 4);
    g.fillStyle(0xf8fbff, 1);
    g.fillRect(14, 10, 14, 14);
    g.fillStyle(0x123653, 1);
    g.fillRect(15, 16, 12, 8);
    g.fillStyle(0xf2a66a, 1);
    g.fillRect(14, 10, 14, 4);
    g.fillStyle(0x07101d, 1);
    g.fillRect(19, 19, 2, 2);
    g.fillRect(24, 19, 2, 2);
    g.fillStyle(0x1d5b85, 1);
    g.fillRect(15, 24, 4, 7);
    g.fillRect(23, 24, 4, 7);
    texture('runner', 48, 44);

    g.fillStyle(0x7fc5ea, 1);
    g.fillRect(7, 8, 2, 40);
    g.fillTriangle(9, 8, 9, 24, 15, 16);
    texture('checkpoint-cold', 16, 48);

    g.fillStyle(0xf2a66a, 1);
    g.fillRect(7, 8, 2, 40);
    g.fillTriangle(9, 8, 9, 24, 15, 16);
    texture('checkpoint-warm', 16, 48);

    g.fillStyle(0xdff4ff, 1);
    g.fillTriangle(9, 0, 18, 42, 0, 42);
    texture('icicle', 18, 42);

    g.fillStyle(0xf8fbff, 1);
    g.fillCircle(18, 18, 17);
    g.fillStyle(0xd8e9f6, 1);
    g.fillCircle(10, 12, 4);
    g.fillCircle(24, 22, 5);
    texture('snowball', 36, 36);

    g.fillStyle(0xf2a66a, 1);
    g.fillCircle(20, 17, 12);
    g.fillTriangle(10, 8, 14, 0, 18, 8);
    g.fillTriangle(22, 8, 26, 0, 30, 8);
    g.fillStyle(0x07101d, 1);
    g.fillCircle(16, 15, 2);
    g.fillCircle(24, 15, 2);
    texture('snowfox', 40, 32);

    g.fillStyle(0x8b5a3c, 1);
    g.fillRect(2, 26, 44, 4);
    g.fillRect(7, 29, 4, 3);
    g.fillRect(37, 29, 4, 3);
    g.fillStyle(0xb4472f, 1);
    g.fillRect(6, 15, 36, 12);
    g.fillStyle(0xd97943, 1);
    g.fillRect(6, 15, 36, 3);
    g.fillStyle(0xf8fbff, 1);
    g.fillRect(17, 7, 15, 9);
    g.fillStyle(0x7fc5ea, 1);
    g.fillRect(23, 7, 3, 9);
    texture('sleigh', 48, 32);

    g.fillStyle(0xf8fbff, 1);
    g.fillRect(0, 0, 4, 4);
    texture('snowflake', 4, 4);

    g.fillStyle(0xbcdff2, 0.85);
    g.fillRect(0, 0, 26, 2);
    texture('wind-streak', 26, 2);

    g.destroy();

    const level = String(this.registry.get('level') ?? 'rescue-trail-v1');
    this.scene.start(level === 'sleigh-rush-v1' ? 'SleighScene' : 'TrailScene');
    this.scene.launch('HudScene');
  }
}
