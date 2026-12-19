import Phaser from 'phaser';
import { GAME_FONT } from '../art';
import { EventBus } from '../EventBus';
import type { HudState } from '../types';

function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

type HudProfile = { crystals: string; supplies: string; hint: string; tint: number };

// DECISION: HUD copy is per level; counters and score rules stay server-authored.
const LEVEL_HUD: Record<string, HudProfile> = {
  'rescue-trail-v1': {
    crystals: 'CRYSTALS',
    supplies: 'SUPPLIES',
    hint: '← → / A D move    ·    Space / W / ↑ jump    ·    reach the fox',
    tint: 0x07101d,
  },
  'sleigh-rush-v1': {
    crystals: 'FROST GEMS',
    supplies: 'SUPPLY CRATES',
    hint: 'Auto-running    ·    Space / W / ↑ jump    ·    ← brake    ·    → burst    ·    reach the sleigh',
    tint: 0x12152c,
  },
  'workshop-siege-v1': {
    crystals: 'TOY PARTS',
    supplies: 'SPARE GEARS',
    hint: 'Click a lane to place a sentry (max 5)    ·    sentries throw automatically    ·    hold 3 waves',
    tint: 0x120f1a,
  },
  'lost-dispatch-v1': {
    crystals: 'SIGNAL SHARDS',
    supplies: 'CLARITY',
    hint: 'Watch the runes    ·    repeat the sequence    ·    3 mistakes end the attempt',
    tint: 0x08121e,
  },
  'gift-frenzy-v1': {
    crystals: 'GIFTS SORTED',
    supplies: 'SLEIGH LOAD',
    hint: 'Drag each gift to its matching bin    ·    5 misses and the sleigh leaves',
    tint: 0x17131a,
  },
};

export class HudScene extends Phaser.Scene {
  private crystalsText!: Phaser.GameObjects.Text;
  private suppliesText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private profile: HudProfile = LEVEL_HUD['rescue-trail-v1']!;

  constructor() {
    super('HudScene');
  }

  create(): void {
    const level = String(this.registry.get('level') ?? 'rescue-trail-v1');
    this.profile = LEVEL_HUD[level] ?? LEVEL_HUD['rescue-trail-v1']!;
    this.add.rectangle(480, 32, 944, 64, this.profile.tint, 0.88).setScrollFactor(0).setDepth(100);
    this.add.rectangle(480, 64, 944, 1, 0x7fc5ea, 0.15).setScrollFactor(0).setDepth(100);
    for (const x of [158, 344]) {
      this.add.rectangle(x, 32, 1, 36, 0xbcdff2, 0.1).setScrollFactor(0).setDepth(100);
    }

    const label: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: GAME_FONT,
      fontSize: '11px',
      color: '#7fc5ea',
      fontStyle: 'bold',
    };
    const value: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: GAME_FONT,
      fontSize: '17px',
      color: '#f8fbff',
      fontStyle: 'bold',
    };

    this.add.text(24, 13, this.profile.crystals, label).setScrollFactor(0).setDepth(101);
    this.crystalsText = this.add.text(24, 29, '0 / 12', value).setScrollFactor(0).setDepth(101);

    this.add.text(170, 13, this.profile.supplies, label).setScrollFactor(0).setDepth(101);
    this.suppliesText = this.add.text(170, 29, '0 / 3', value).setScrollFactor(0).setDepth(101);

    this.add.text(936, 13, 'ELAPSED', { ...label, align: 'right' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(101);
    this.timerText = this.add.text(936, 29, '00:00', { ...value, color: '#f2a66a' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(101);

    this.add
      .text(480, 76, this.profile.hint, {
        fontFamily: GAME_FONT,
        fontSize: '12px',
        color: '#bcdff2',
        backgroundColor: '#07101d',
        padding: { x: 12, y: 5 },
      })
      .setOrigin(0.5, 0)
      .setAlpha(0.9)
      .setScrollFactor(0)
      .setDepth(101);

    EventBus.on('hud-update', this.handleHud);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.off('hud-update', this.handleHud);
    });
  }

  private handleHud = (state: HudState): void => {
    this.crystalsText.setText(`${state.crystals} / 12`);
    this.suppliesText.setText(`${state.supplies} / 3`);
    this.timerText.setText(formatTime(state.elapsedMs));
  };
}
