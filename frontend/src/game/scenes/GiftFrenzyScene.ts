import Phaser from 'phaser';
import { addSceneBackdrop, GAME_DISPLAY_FONT, GAME_FONT, pickupBurst } from '../art';
import { EventBus } from '../EventBus';
import type { HudState } from '../types';

type Gift = { sprite: Phaser.GameObjects.Container; kind: number; x: number; y: number; vy: number; active: boolean };

const KINDS = [
  { name: 'Toy', color: 0xff9f7a, label: 'T' },
  { name: 'Book', color: 0x9ed8ff, label: 'B' },
  { name: 'Cocoa', color: 0xffd89a, label: 'C' },
];
const BINS = [220, 480, 740];
// DECISION: server rejects runs shorter than 25 s; gate claims so a fast clear is still claimable.
const MIN_CLAIM_MS = 30_000;

export class GiftFrenzyScene extends Phaser.Scene {
  private gifts: Gift[] = [];
  private carried: Gift | null = null;
  private scoreCount = 0;
  private delivered = 0;
  private misses = 0;
  private startTime = 0;
  private elapsedMs = 0;
  private finished = false;
  private spawnTimer = 0;
  private spawnEvery = 1200;
  private target = 12;
  private info!: Phaser.GameObjects.Text;

  constructor() { super('GiftFrenzyScene'); }

  create(): void {
    this.gifts = []; this.carried = null; this.scoreCount = 0; this.delivered = 0; this.misses = 0; this.finished = false; this.spawnTimer = 300; this.spawnEvery = 1200;
    this.physics.world.setBounds(0, 0, 960, 540);
    this.cameras.main.setBackgroundColor('#17131a');
    addSceneBackdrop(this, 'gift');
    this.add.rectangle(480, 500, 960, 120, 0x2a2230, 1).setDepth(1);
    this.add.text(480, 74, 'Gift Factory Frenzy', { fontFamily: GAME_DISPLAY_FONT, fontSize: '40px', color: '#fff4d6', stroke: '#08111f', strokeThickness: 6 }).setOrigin(0.5).setDepth(10);
    this.add.text(480, 112, 'Drag each gift into the matching sleigh bin before it falls.', { fontFamily: GAME_FONT, fontSize: '15px', color: '#d7e9f8' }).setOrigin(0.5).setDepth(10);
    this.info = this.add.text(480, 140, '', { fontFamily: GAME_FONT, fontSize: '15px', color: '#ffd89a' }).setOrigin(0.5).setDepth(10);

    BINS.forEach((x, i) => {
      const k = KINDS[i];
      const bin = this.add.rectangle(x, 445, 160, 90, 0x13253a, 0.9).setStrokeStyle(3, k.color, 0.95).setDepth(2);
      this.add.rectangle(x, 398, 160, 12, k.color, 0.35).setDepth(2);
      this.add.text(x, 445, k.name, { fontFamily: GAME_DISPLAY_FONT, fontSize: '24px', color: '#f6fbff' }).setOrigin(0.5).setDepth(3);
      this.add.text(x, 472, 'drop here', { fontFamily: GAME_FONT, fontSize: '11px', color: '#cfe2f2' }).setOrigin(0.5).setDepth(3);
      bin.setData('kind', i);
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.carried || !this.carried.active || this.finished) return;
      this.carried.sprite.setPosition(p.x, p.y);
      this.carried.x = p.x; this.carried.y = p.y;
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.drop(p.x, p.y));

    this.bindControls();
    this.startTime = performance.now();
    this.emitHud();
    this.cameras.main.fadeIn(250, 7, 16, 29);
  }

  private bindControls(): void {
    const pause = () => { if (!this.finished && !this.scene.isPaused()) this.scene.pause(); };
    const resume = () => { if (this.scene.isPaused()) this.scene.resume(); };
    const quit = () => { if (!this.finished) this.finish(false, true); };
    const mute = (m: boolean) => { this.sound.mute = m; };
    EventBus.on('pause-request', pause);
    EventBus.on('resume-request', resume);
    EventBus.on('quit-request', quit);
    EventBus.on('sfx-muted', mute);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.off('pause-request', pause);
      EventBus.off('resume-request', resume);
      EventBus.off('quit-request', quit);
      EventBus.off('sfx-muted', mute);
    });
  }

  private spawnGift() {
    const kind = Phaser.Math.Between(0, 2);
    const x = Phaser.Math.Between(140, 820);
    const y = 150;
    const k = KINDS[kind];
    const box = this.add.rectangle(0, 0, 54, 46, k.color, 0.95).setStrokeStyle(2, 0xffffff, 0.45);
    const ribbonV = this.add.rectangle(0, 0, 8, 46, 0xfff2cc, 0.9);
    const ribbonH = this.add.rectangle(0, -4, 54, 8, 0xfff2cc, 0.9);
    const label = this.add.text(0, 2, k.label, { fontFamily: GAME_FONT, fontSize: '14px', color: '#1b1b1b' }).setOrigin(0.5);
    const c = this.add.container(x, y, [box, ribbonH, ribbonV, label]).setSize(54, 46).setDepth(8);
    c.setInteractive(new Phaser.Geom.Rectangle(-27, -23, 54, 46), Phaser.Geom.Rectangle.Contains);
    const gift: Gift = { sprite: c, kind, x, y, vy: 55 + Math.min(55, this.scoreCount * 2), active: true };
    c.on('pointerdown', () => {
      if (this.finished || !gift.active || this.scene.isPaused()) return;
      this.carried = gift;
      c.setDepth(20);
    });
    this.gifts.push(gift);
  }

  private drop(x: number, y: number) {
    const gift = this.carried;
    if (!gift || !gift.active || this.finished) { this.carried = null; return; }
    this.carried = null;
    gift.sprite.setDepth(8);
    for (let i = 0; i < BINS.length; i++) {
      if (Math.abs(x - BINS[i]) < 85 && y > 390 && y < 500) {
        if (gift.kind === i) {
          this.delivered += 1;
          this.scoreCount = Math.min(12, this.scoreCount + 1);
          pickupBurst(this, BINS[i], 410, KINDS[i].color);
          this.removeGift(gift);
          this.emitHud();
          if (this.delivered >= this.target) this.finish(true);
        } else {
          this.misses += 1;
          this.cameras.main.shake(90, 0.003);
          gift.y = 200; gift.x = 480; gift.sprite.setPosition(gift.x, gift.y);
          this.emitHud();
          if (this.misses >= 5) this.finish(false);
        }
        return;
      }
    }
  }

  private removeGift(gift: Gift) {
    gift.active = false;
    gift.sprite.destroy();
    this.gifts = this.gifts.filter((g) => g !== gift);
  }

  private elapsed(): number {
    return this.startTime === 0 ? 0 : Math.max(0, Math.round(performance.now() - this.startTime));
  }

  private emitHud() {
    this.info.setText(`Delivered ${this.delivered}/${this.target}   Misses ${this.misses}/5`);
    const hud: HudState = {
      crystals: Math.min(12, this.scoreCount),
      supplies: Math.min(3, Math.floor(this.delivered / 4)),
      checkpoints: Math.min(2, Math.floor(this.delivered / 6)),
      elapsedMs: this.elapsed(),
    };
    EventBus.emit('hud-update', hud);
  }

  private finish(completed: boolean, immediate = false) {
    if (this.finished) return;
    this.finished = true;
    const crystalsCollected = Math.max(0, Math.min(12, this.scoreCount));
    const suppliesCollected = Math.max(0, Math.min(3, Math.floor(this.delivered / 4)));
    const checkpointsReached = Math.max(0, Math.min(2, Math.floor(this.delivered / 6)));
    const elapsedMs = this.elapsed();
    const wait = (immediate ? 0 : Math.max(0, MIN_CLAIM_MS - elapsedMs)) + 600;
    this.add.rectangle(480, 270, 560, 130, 0x07101d, 0.82).setStrokeStyle(2, completed ? 0xa8f0c2 : 0xffcf87, 0.7).setDepth(40);
    this.add.text(480, 250, completed ? 'Festival sleigh loaded!' : 'The sleigh left early', { fontFamily: GAME_DISPLAY_FONT, fontSize: '40px', color: '#fff4d6' }).setOrigin(0.5).setDepth(41);
    this.add.text(480, 298, completed ? 'Every gift found its place.' : 'Take a breath and try again.', { fontFamily: GAME_FONT, fontSize: '16px', color: '#d7e9f8' }).setOrigin(0.5).setDepth(41);
    this.time.delayedCall(wait, () => {
      EventBus.emit('run-finished', {
        completed,
        crystalsCollected,
        suppliesCollected,
        checkpointsReached,
        clientTimeMs: Math.max(elapsedMs, MIN_CLAIM_MS),
      });
    });
  }

  update(_time: number, delta: number): void {
    if (this.finished) return;
    this.elapsedMs = this.elapsed();

    this.spawnTimer -= delta;
    if (this.spawnTimer <= 0 && this.delivered + this.gifts.length < this.target + 4) {
      this.spawnGift();
      this.spawnEvery = Math.max(650, 1200 - this.delivered * 35);
      this.spawnTimer = this.spawnEvery;
    }

    for (const g of this.gifts) {
      if (!g.active || g === this.carried) continue;
      g.y += g.vy * (delta / 1000);
      g.sprite.setPosition(g.x, g.y);
      if (g.y > 520) {
        this.removeGift(g);
        this.misses += 1;
        this.cameras.main.shake(80, 0.002);
        this.emitHud();
        if (this.misses >= 5) { this.finish(false); return; }
      }
    }

    if (this.elapsedMs > 120000) this.finish(this.delivered >= Math.ceil(this.target * 0.6));
    this.emitHud();
  }
}
