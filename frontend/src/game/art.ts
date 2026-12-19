import Phaser from 'phaser';

// DECISION: Visual-only art keeps every existing texture key and sprite size, so physics bodies,
// collision offsets, timings, and reward rules stay exactly as they are.
export const GAME_FONT = 'Manrope, system-ui, sans-serif';
export const GAME_DISPLAY_FONT = 'Cormorant Garamond, Georgia, serif';

type Tone = 'frost' | 'ember' | 'aurora';

const BURST_COLORS: Record<Tone, number> = {
  frost: 0x8fe4ce,
  ember: 0xf2a66a,
  aurora: 0xbff3e6,
};

/** Generates layered winter textures at runtime; no external image dependency. */
export function generateGameTextures(scene: Phaser.Scene): void {
  const g = scene.add.graphics();
  const make = (key: string, width: number, height: number, paint: () => void): void => {
    g.clear();
    paint();
    g.generateTexture(key, width, height);
  };

  make('sky-trail', 960, 540, () => {
    g.fillStyle(0x07101d, 1);
    g.fillRect(0, 0, 960, 540);
    g.fillStyle(0x0c1728, 0.85);
    g.fillRect(0, 150, 960, 230);
    g.fillStyle(0x123653, 0.5);
    g.fillRect(0, 350, 960, 190);
    g.fillStyle(0x8fe4ce, 0.07);
    g.fillEllipse(180, 64, 540, 110);
    g.fillStyle(0x7fc5ea, 0.06);
    g.fillEllipse(720, 30, 620, 90);
    g.fillStyle(0x4d9b78, 0.05);
    g.fillEllipse(470, 120, 760, 70);
    g.fillStyle(0x7fc5ea, 0.06);
    g.fillCircle(780, 92, 36);
    g.fillStyle(0xf8fbff, 0.12);
    g.fillCircle(780, 92, 17);
    g.fillStyle(0xf8fbff, 0.75);
    g.fillCircle(780, 92, 8);
    for (let index = 0; index < 42; index += 1) {
      const x = (index * 137 + 41) % 940;
      const y = (index * 67 + 23) % 210;
      g.fillStyle(0xf8fbff, 0.22 + (index % 3) * 0.14);
      g.fillCircle(x + 10, y + 8, 1 + (index % 2));
    }
  });

  make('sky-sleigh', 960, 540, () => {
    g.fillStyle(0x080d20, 1);
    g.fillRect(0, 0, 960, 540);
    g.fillStyle(0x172c52, 0.55);
    g.fillRect(0, 170, 960, 220);
    g.fillStyle(0x244c78, 0.35);
    g.fillRect(0, 370, 960, 170);
    g.fillStyle(0x5a4b8c, 0.12);
    g.fillEllipse(300, 70, 640, 100);
    g.fillStyle(0x2d6f8f, 0.11);
    g.fillEllipse(780, 110, 560, 90);
    g.fillStyle(0x8fe4ce, 0.06);
    g.fillEllipse(520, 40, 780, 70);
    for (let index = 0; index < 36; index += 1) {
      const x = (index * 181 + 67) % 940;
      const y = (index * 53 + 19) % 190;
      g.fillStyle(0xf8fbff, 0.2 + (index % 4) * 0.11);
      g.fillCircle(x + 10, y + 6, 1 + (index % 2));
    }
  });

  make('tile-snow', 64, 64, () => {
    g.fillStyle(0xeaf5ff, 1);
    g.fillRect(0, 0, 64, 64);
    g.fillStyle(0xffffff, 0.85);
    g.fillRect(0, 0, 64, 9);
    g.fillStyle(0xd8e9f6, 1);
    g.fillRect(0, 9, 64, 55);
    g.fillStyle(0x9fc4df, 0.35);
    g.fillRect(0, 56, 64, 8);
    g.fillStyle(0xbcdff2, 0.5);
    g.fillTriangle(6, 24, 24, 18, 16, 38);
    g.fillTriangle(38, 44, 58, 36, 50, 56);
    for (let index = 0; index < 7; index += 1) {
      g.fillStyle(0xffffff, 0.55);
      g.fillCircle((index * 19 + 7) % 60, (index * 27 + 17) % 52, 1);
    }
  });

  make('tile-ice', 64, 64, () => {
    g.fillStyle(0x8fc9ea, 1);
    g.fillRect(0, 0, 64, 64);
    g.fillStyle(0xdff4ff, 0.92);
    g.fillRect(0, 0, 64, 6);
    g.fillStyle(0xffffff, 0.2);
    g.fillTriangle(4, 8, 28, 8, 10, 62);
    g.lineStyle(2, 0x7fc5ea, 0.8);
    g.lineBetween(10, 16, 43, 16);
    g.lineBetween(29, 35, 60, 35);
    g.lineStyle(1, 0xe8f3fb, 0.4);
    g.lineBetween(14, 22, 28, 30);
    g.lineBetween(43, 42, 50, 54);
  });

  make('tile-ridge', 64, 64, () => {
    g.fillStyle(0x162b4d, 1);
    g.fillRect(0, 0, 64, 64);
    g.fillStyle(0x2b4c78, 1);
    g.fillRect(0, 0, 64, 8);
    g.fillStyle(0xdff4ff, 0.75);
    g.fillTriangle(0, 8, 22, 0, 44, 8);
    g.lineStyle(2, 0x4d78a8, 0.6);
    g.lineBetween(6, 22, 50, 22);
    g.lineBetween(20, 42, 60, 42);
    g.lineStyle(1, 0x7fc5ea, 0.25);
    g.lineBetween(12, 28, 30, 34);
  });

  make('guardian', 32, 48, () => {
    g.fillStyle(0x123653, 1);
    g.fillRoundedRect(5, 10, 22, 30, 6);
    g.fillStyle(0x1d5b85, 1);
    g.fillRoundedRect(8, 12, 16, 26, 5);
    g.fillStyle(0xf8fbff, 1);
    g.fillEllipse(16, 11, 22, 16);
    g.fillStyle(0x0c1728, 1);
    g.fillEllipse(16, 13, 13, 10);
    g.fillStyle(0xf2a66a, 1);
    g.fillRect(12, 11, 2, 2);
    g.fillRect(18, 11, 2, 2);
    g.fillRect(6, 19, 20, 5);
    g.fillTriangle(8, 22, 2, 33, 11, 28);
    g.fillStyle(0xbcdff2, 0.85);
    g.fillCircle(9, 9, 2);
    g.fillCircle(23, 9, 2);
    g.fillStyle(0x07101d, 1);
    g.fillRect(7, 31, 18, 3);
    g.fillRect(9, 41, 6, 5);
    g.fillRect(17, 41, 6, 5);
  });

  make('runner', 48, 44, () => {
    g.lineStyle(2, 0x7fc5ea, 0.9);
    g.lineBetween(5, 37, 42, 37);
    g.lineBetween(8, 41, 45, 41);
    g.fillStyle(0x123653, 1);
    g.fillRoundedRect(13, 9, 22, 24, 6);
    g.fillStyle(0x1d5b85, 1);
    g.fillRoundedRect(16, 12, 16, 19, 4);
    g.fillStyle(0xf8fbff, 1);
    g.fillEllipse(24, 10, 20, 14);
    g.fillStyle(0x0c1728, 1);
    g.fillEllipse(25, 12, 12, 9);
    g.fillStyle(0xf2a66a, 1);
    g.fillRect(13, 17, 19, 4);
    g.fillTriangle(13, 18, 0, 13, 14, 23);
    g.fillStyle(0xbcdff2, 0.8);
    g.fillCircle(18, 9, 2);
    g.fillCircle(29, 9, 2);
    g.fillStyle(0x07101d, 1);
    g.fillRect(18, 31, 15, 3);
    g.fillRect(20, 34, 5, 4);
    g.fillRect(29, 34, 5, 4);
  });

  make('crystal', 16, 16, () => {
    g.fillStyle(0x8fe4ce, 0.18);
    g.fillCircle(8, 8, 7);
    g.fillStyle(0x6fd7cf, 1);
    g.fillTriangle(8, 0, 14, 7, 8, 16);
    g.fillStyle(0xa8f2df, 1);
    g.fillTriangle(8, 0, 2, 7, 8, 16);
    g.fillStyle(0xf8fbff, 0.8);
    g.fillTriangle(8, 2, 5, 7, 8, 9);
  });

  make('supply', 24, 24, () => {
    g.fillStyle(0x8b5a3c, 1);
    g.fillRoundedRect(1, 2, 22, 20, 3);
    g.fillStyle(0xd97943, 1);
    g.fillRect(1, 2, 22, 4);
    g.fillStyle(0x5a3826, 0.7);
    g.fillRect(1, 10, 22, 2);
    g.fillStyle(0xf8fbff, 1);
    g.fillRect(10, 7, 4, 12);
    g.fillRect(6, 11, 12, 4);
  });

  make('snowdrift', 48, 28, () => {
    g.fillStyle(0xeaf4ff, 1);
    g.fillEllipse(24, 16, 48, 24);
    g.fillStyle(0xbcdff2, 1);
    g.fillEllipse(24, 22, 34, 10);
    g.fillStyle(0xffffff, 0.7);
    g.fillEllipse(18, 10, 20, 7);
  });

  const checkpoint = (key: string, color: number): void => {
    make(key, 16, 48, () => {
      g.fillStyle(0xbcdff2, 1);
      g.fillRect(6, 8, 2, 38);
      g.fillStyle(0x7fc5ea, 0.8);
      g.fillRect(4, 44, 8, 2);
      g.fillStyle(color, 0.95);
      g.fillTriangle(8, 8, 8, 24, 16, 16);
      g.fillStyle(0xf8fbff, 0.75);
      g.fillCircle(7, 7, 2);
      g.fillStyle(color, 0.25);
      g.fillCircle(7, 16, 5);
    });
  };
  checkpoint('checkpoint-cold', 0x7fc5ea);
  checkpoint('checkpoint-warm', 0xf2a66a);

  make('icicle', 18, 42, () => {
    g.fillStyle(0xdff4ff, 0.95);
    g.fillTriangle(9, 0, 18, 42, 0, 42);
    g.fillStyle(0x7fc5ea, 0.7);
    g.fillTriangle(9, 4, 13, 40, 6, 40);
    g.fillStyle(0xffffff, 0.55);
    g.fillTriangle(8, 4, 10, 35, 7, 30);
  });

  make('snowball', 36, 36, () => {
    g.fillStyle(0xf8fbff, 1);
    g.fillCircle(18, 18, 17);
    g.fillStyle(0xd8e9f6, 1);
    g.fillCircle(11, 13, 4);
    g.fillCircle(24, 22, 5);
    g.fillStyle(0xbcdff2, 0.8);
    g.fillCircle(19, 10, 3);
    g.fillStyle(0xffffff, 0.7);
    g.fillCircle(13, 22, 3);
  });

  make('snowfox', 40, 32, () => {
    g.fillStyle(0xf2a66a, 1);
    g.fillTriangle(5, 18, 0, 7, 13, 14);
    g.fillEllipse(23, 18, 30, 20);
    g.fillTriangle(14, 11, 13, 0, 21, 8);
    g.fillTriangle(26, 10, 30, 0, 33, 11);
    g.fillStyle(0xf8fbff, 0.9);
    g.fillEllipse(23, 23, 18, 8);
    g.fillStyle(0x07101d, 1);
    g.fillCircle(28, 14, 2);
    g.fillCircle(30, 14, 2);
  });

  make('sleigh', 48, 32, () => {
    g.fillStyle(0xb4472f, 1);
    g.fillRect(6, 14, 36, 12);
    g.fillStyle(0xd97943, 1);
    g.fillRect(6, 14, 36, 3);
    g.fillStyle(0xf8fbff, 1);
    g.fillRect(17, 6, 14, 9);
    g.fillStyle(0x7fc5ea, 1);
    g.fillRect(23, 6, 3, 9);
    g.lineStyle(2, 0x7fc5ea, 0.95);
    g.lineBetween(2, 28, 44, 28);
    g.lineBetween(7, 31, 40, 31);
    g.fillStyle(0xf2a66a, 0.8);
    g.fillCircle(11, 12, 2);
  });

  make('pine', 48, 72, () => {
    g.fillStyle(0x4a3527, 1);
    g.fillRect(21, 54, 6, 16);
    g.fillStyle(0x123653, 1);
    g.fillTriangle(24, 2, 5, 34, 43, 34);
    g.fillTriangle(24, 18, 2, 52, 46, 52);
    g.fillStyle(0x1d5b85, 0.9);
    g.fillTriangle(24, 6, 10, 30, 38, 30);
    g.fillStyle(0xeaf5ff, 0.75);
    g.fillTriangle(24, 2, 16, 15, 32, 15);
    g.fillTriangle(24, 18, 11, 35, 37, 35);
  });

  make('snowflake', 4, 4, () => {
    g.fillStyle(0xf8fbff, 0.95);
    g.fillCircle(2, 2, 1.6);
  });

  make('wind-streak', 26, 2, () => {
    g.fillStyle(0xbcdff2, 0.8);
    g.fillRoundedRect(0, 0, 26, 2, 1);
  });

  const spark = (key: string, color: number): void => {
    make(key, 8, 8, () => {
      g.fillStyle(color, 0.22);
      g.fillCircle(4, 4, 4);
      g.fillStyle(color, 0.7);
      g.fillCircle(4, 4, 2.2);
      g.fillStyle(0xf8fbff, 0.9);
      g.fillCircle(4, 4, 1);
    });
  };
  spark('spark-frost', 0x8fe4ce);
  spark('spark-ember', 0xf2a66a);

  const glow = (key: string, color: number): void => {
    make(key, 96, 96, () => {
      for (let index = 5; index >= 1; index -= 1) {
        g.fillStyle(color, 0.045 + (5 - index) * 0.025);
        g.fillCircle(48, 48, index * 9);
      }
    });
  };
  glow('glow-frost', 0x8fe4ce);
  glow('glow-ember', 0xf2a66a);
}

export type BackdropVariant = 'trail' | 'sleigh' | 'workshop' | 'dispatch' | 'gift';

/** Parallax winter scenery. Purely visual: no bodies, overlaps, or input are created here. */
export function addSceneBackdrop(scene: Phaser.Scene, variant: BackdropVariant): void {
  const sleigh = variant === 'sleigh';
  const workshop = variant === 'workshop' || variant === 'gift';
  const dispatch = variant === 'dispatch';
  scene.add.image(480, 270, sleigh ? 'sky-sleigh' : 'sky-trail').setScrollFactor(0).setDepth(-60);

  if (workshop) {
    scene.add.rectangle(480, 270, 960, 540, 0x2a160d, 0.18).setScrollFactor(0).setDepth(-59);
    scene.add.circle(760, 120, 90, 0xffb36b, 0.08).setScrollFactor(0).setDepth(-58);
  }
  if (dispatch) {
    scene.add.rectangle(480, 270, 960, 540, 0x081a2a, 0.2).setScrollFactor(0).setDepth(-59);
    scene.add.circle(480, 150, 120, 0x8fd3ff, 0.06).setScrollFactor(0).setDepth(-58);
  }

  const ridgeColors = sleigh
    ? [0x101a35, 0x172c52, 0x244c78]
    : workshop
      ? [0x1a1418, 0x2a2230, 0x4a3a3a]
      : dispatch
        ? [0x08131f, 0x10263d, 0x1d4263]
        : [0x0c1728, 0x123653, 0x1d5b85];
  const layers = [
    { scroll: 0.1, baseY: 385, height: 120, alpha: 0.55, scale: 0.5 },
    { scroll: 0.25, baseY: 440, height: 170, alpha: 0.7, scale: 0.68 },
    { scroll: 0.45, baseY: 500, height: 220, alpha: 0.9, scale: 0.86 },
  ];

  layers.forEach((layer, index) => {
    for (let item = 0; item < 10 + index * 2; item += 1) {
      const height = layer.height + ((item + index) % 3) * 22;
      scene.add
        .triangle(item * 250 - 80 + index * 46, layer.baseY - height / 2, 225 + index * 30, height, ridgeColors[index], layer.alpha)
        .setScrollFactor(layer.scroll)
        .setDepth(-55 + index);
    }
    for (let item = 0; item < 12 + index * 2; item += 1) {
      const scale = layer.scale + ((item + index) % 3) * 0.06;
      scene.add
        .image(item * 185 - 60 + index * 33, layer.baseY + 22 - index * 4, 'pine')
        .setScrollFactor(layer.scroll + 0.04)
        .setDepth(-54 + index)
        .setScale(scale)
        .setAlpha(0.4 + index * 0.16);
    }
  });

  if (sleigh) {
    scene.add
      .particles(0, 0, 'wind-streak', {
        x: { min: -40, max: 1080 },
        y: { min: 90, max: 500 },
        speedX: { min: -460, max: -280 },
        speedY: { min: -24, max: 24 },
        lifespan: 2600,
        frequency: 42,
        quantity: 1,
        alpha: { start: 0.45, end: 0 },
        scaleX: { min: 1, max: 2.4 },
      })
      .setScrollFactor(0)
      .setDepth(28);
  }

  scene.add
    .particles(0, 0, 'snowflake', {
      x: { min: 0, max: 960 },
      y: -8,
      speedX: sleigh ? { min: -70, max: -20 } : { min: -14, max: 14 },
      speedY: sleigh ? { min: 70, max: 150 } : { min: 35, max: 90 },
      lifespan: sleigh ? 4200 : 6500,
      frequency: sleigh ? 55 : 85,
      quantity: 1,
      alpha: { start: sleigh ? 0.85 : 0.75, end: 0 },
    })
    .setScrollFactor(0)
    .setDepth(30);
}

/** Short decorative flourish when a pickup or checkpoint is claimed. */
export function pickupBurst(scene: Phaser.Scene, x: number, y: number, tone: Tone | number): void {
  const color = typeof tone === 'number' ? tone : BURST_COLORS[tone];
  const ring = scene.add
    .circle(x, y, 7, color, 0.18)
    .setStrokeStyle(1, color, 0.7)
    .setDepth(12);
  scene.tweens.add({
    targets: ring,
    scale: 2.4,
    alpha: 0,
    duration: 340,
    ease: 'Quad.easeOut',
    onComplete: () => ring.destroy(),
  });

  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2 + (index % 2) * 0.18;
    const distance = 19 + (index % 3) * 4;
    const dot = scene.add.circle(x, y, 2, color, 0.95).setDepth(13);
    scene.tweens.add({
      targets: dot,
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance,
      alpha: 0,
      scale: 0.2,
      duration: 380,
      ease: 'Quad.easeOut',
      onComplete: () => dot.destroy(),
    });
  }
}
