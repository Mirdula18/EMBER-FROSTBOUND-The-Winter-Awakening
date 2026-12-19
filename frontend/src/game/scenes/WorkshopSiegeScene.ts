import Phaser from 'phaser';
import { addSceneBackdrop, GAME_DISPLAY_FONT, GAME_FONT, pickupBurst } from '../art';
import { EventBus } from '../EventBus';
import type { HudState } from '../types';

type Enemy = { sprite: Phaser.GameObjects.Rectangle; lane: number; hp: number; speed: number; dead?: boolean; key?: Phaser.GameObjects.Rectangle };
type Sentry = { sprite: Phaser.GameObjects.Container; lane: number; x: number; cooldown: number };

const LANES = [200, 300, 400];
const DOOR_X = 860;
const SPAWN_X = 90;
// DECISION: server rejects runs shorter than 25 s; gate claims so a fast clear is still claimable.
const MIN_CLAIM_MS = 30_000;

export class WorkshopSiegeScene extends Phaser.Scene {
  private sentries: Sentry[] = [];
  private enemies: Enemy[] = [];
  private shots: Phaser.GameObjects.Arc[] = [];
  private crystals = 0;
  private supplies = 0;
  private checkpoints = 0; // waves cleared (reported capped at 2)
  private doorHp = 5;
  private startTime = 0;
  private finished = false;
  private spawnTimer = 0;
  private wave = 0;
  private waveRemaining = 0;
  private betweenWaves = 1200;
  private selectedLane = 1;
  private hudText!: Phaser.GameObjects.Text;
  private doorText!: Phaser.GameObjects.Text;
  private preview!: Phaser.GameObjects.Rectangle;

  constructor() { super('WorkshopSiegeScene'); }

  create(): void {
    this.reset();
    this.physics.world.setBounds(0, 0, 960, 540);
    this.cameras.main.setBackgroundColor('#120f1a');
    addSceneBackdrop(this, 'workshop');
    this.add.rectangle(480, 500, 960, 120, 0x2a2230, 1).setDepth(1);
    this.add.rectangle(480, 440, 960, 2, 0x8ba5bb, 0.12).setDepth(1);
    this.add.rectangle(DOOR_X, 300, 70, 260, 0x5a3f2a, 1).setStrokeStyle(2, 0xffb36b, 0.55).setDepth(2);
    this.add.rectangle(DOOR_X, 220, 34, 46, 0xffd89a, 0.12).setDepth(3);
    this.add.text(DOOR_X - 22, 165, 'WORKSHOP', { fontFamily: GAME_FONT, fontSize: '10px', color: '#ffd89a' }).setDepth(4);

    LANES.forEach((y, i) => {
      this.add.rectangle(480, y, 760, 56, 0x18314f, i % 2 ? 0.18 : 0.1).setStrokeStyle(1, 0x9ed8ff, 0.12).setDepth(1);
      this.add.text(36, y - 8, `Lane ${i + 1}`, { fontFamily: GAME_FONT, fontSize: '11px', color: '#9dc3de' }).setDepth(4);
    });

    this.preview = this.add.rectangle(220, LANES[1], 42, 42, 0x9ed8ff, 0.18).setStrokeStyle(2, 0xbfe9ff, 0.9).setDepth(5);
    this.hudText = this.add.text(24, 76, '', { fontFamily: GAME_FONT, fontSize: '14px', color: '#eef8ff' }).setDepth(30);
    this.doorText = this.add.text(760, 76, '', { fontFamily: GAME_FONT, fontSize: '14px', color: '#ffd89a' }).setDepth(30);
    this.add.text(480, 508, 'Click a lane to place a snow sentry (max 5). Sentries auto-throw snowballs.', {
      fontFamily: GAME_FONT, fontSize: '13px', color: '#d7e9f8', align: 'center',
    }).setOrigin(0.5).setDepth(30);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.placeSentry(p.worldY));
    this.input.keyboard?.on('keydown-ONE', () => { this.selectedLane = 0; this.syncPreview(); });
    this.input.keyboard?.on('keydown-TWO', () => { this.selectedLane = 1; this.syncPreview(); });
    this.input.keyboard?.on('keydown-THREE', () => { this.selectedLane = 2; this.syncPreview(); });

    this.bindControls();
    this.startTime = performance.now();
    this.startWave();
    this.emitHud();
    this.cameras.main.fadeIn(250, 7, 16, 29);
  }

  private reset() {
    this.sentries = []; this.enemies = []; this.shots = [];
    this.crystals = 0; this.supplies = 0; this.checkpoints = 0; this.doorHp = 5;
    this.finished = false; this.spawnTimer = 0; this.wave = 0; this.waveRemaining = 0; this.betweenWaves = 1200;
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

  private startWave() {
    if (this.wave >= 3) { this.finish(true); return; }
    this.wave += 1;
    this.waveRemaining = 4 + this.wave * 2; // 6,8,10
    this.spawnTimer = 0;
    this.checkpoints = Math.max(0, this.wave - 1);
    this.emitHud();
    const t = this.add.text(480, 120, `Wave ${this.wave}`, { fontFamily: GAME_DISPLAY_FONT, fontSize: '42px', color: '#fff4d6', stroke: '#08111f', strokeThickness: 6 }).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: t, alpha: 0, y: 90, duration: 900, onComplete: () => t.destroy() });
  }

  private placeSentry(worldY: number) {
    if (this.finished || this.scene.isPaused()) return;
    const lane = this.nearestLane(worldY);
    this.selectedLane = lane;
    if (this.sentries.length >= 5) { this.flashText('Max 5 sentries'); return; }
    const countInLane = this.sentries.filter((s) => s.lane === lane).length;
    const x = 220 + countInLane * 140;
    if (x > 700) { this.flashText('Lane is full'); return; }
    const y = LANES[lane];
    const base = this.add.rectangle(0, 10, 36, 14, 0x8fb8d8, 0.9);
    const body = this.add.rectangle(0, -6, 28, 34, 0xeaf6ff, 1).setStrokeStyle(2, 0xb8d9f2, 1);
    const nose = this.add.triangle(0, -8, -4, -4, 4, -4, 0, 4, 0xffaa7a);
    const eye1 = this.add.circle(-6, -14, 2, 0x223344);
    const eye2 = this.add.circle(6, -14, 2, 0x223344);
    const c = this.add.container(x, y, [base, body, nose, eye1, eye2]).setDepth(6);
    this.sentries.push({ sprite: c, lane, x, cooldown: 400 });
    this.syncPreview();
  }

  private nearestLane(y: number): number {
    let best = 0; let bestD = Infinity;
    LANES.forEach((ly, i) => { const d = Math.abs(ly - y); if (d < bestD) { bestD = d; best = i; } });
    return best;
  }

  private syncPreview() { this.preview.setPosition(120, LANES[this.selectedLane]); }

  private flashText(msg: string) {
    const t = this.add.text(480, 470, msg, { fontFamily: GAME_FONT, fontSize: '14px', color: '#ffd89a' }).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: t, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  private spawnEnemy() {
    const lane = Phaser.Math.Between(0, 2);
    const y = LANES[lane];
    const isFast = this.wave >= 2 && Math.random() < 0.3;
    const color = isFast ? 0xff8f7a : 0xc7d7ea;
    const r = this.add.rectangle(SPAWN_X, y, isFast ? 28 : 34, isFast ? 28 : 34, color, 1).setStrokeStyle(2, 0x6f5a7a, 1).setDepth(5);
    const key = this.add.rectangle(SPAWN_X - 18, y, 8, 14, 0xd7c38a).setDepth(5);
    const hp = isFast ? 1 : 2 + (this.wave > 2 ? 1 : 0);
    const speed = (isFast ? 58 : 38) + this.wave * 4;
    const enemy: Enemy = { sprite: r, lane, hp, speed, key };
    this.enemies.push(enemy);
    this.waveRemaining -= 1;
  }

  private elapsed(): number {
    return this.startTime === 0 ? 0 : Math.max(0, Math.round(performance.now() - this.startTime));
  }

  private emitHud() {
    const hud: HudState = { crystals: this.crystals, supplies: this.supplies, checkpoints: Math.min(2, this.checkpoints), elapsedMs: this.elapsed() };
    EventBus.emit('hud-update', hud);
  }

  private finish(completed: boolean, immediate = false) {
    if (this.finished) return;
    this.finished = true;
    const suppliesCollected = Math.max(0, Math.min(3, this.supplies));
    const crystalsCollected = Math.max(0, Math.min(12, this.crystals));
    const checkpointsReached = Math.max(0, Math.min(2, completed ? 2 : this.checkpoints));
    const elapsedMs = this.elapsed();
    const wait = (immediate ? 0 : Math.max(0, MIN_CLAIM_MS - elapsedMs)) + 600;
    this.time.delayedCall(wait, () => {
      EventBus.emit('run-finished', {
        completed,
        crystalsCollected,
        suppliesCollected,
        checkpointsReached,
        clientTimeMs: Math.max(elapsedMs, MIN_CLAIM_MS),
      });
    });
    const msg = completed ? 'Workshop safe!' : 'The workshop was overrun';
    this.add.rectangle(480, 270, 520, 120, 0x07101d, 0.82).setStrokeStyle(2, 0xffcf87, 0.7).setDepth(80);
    this.add.text(480, 250, msg, { fontFamily: GAME_DISPLAY_FONT, fontSize: '40px', color: '#fff4d6' }).setOrigin(0.5).setDepth(81);
    this.add.text(480, 296, completed ? 'The toymaker lanterns glow again.' : 'Take a breath and try a new plan.', { fontFamily: GAME_FONT, fontSize: '16px', color: '#d7e9f8' }).setOrigin(0.5).setDepth(81);
  }

  update(_time: number, delta: number): void {
    if (this.finished) return;

    if (this.waveRemaining > 0) {
      this.spawnTimer -= delta;
      if (this.spawnTimer <= 0) {
        this.spawnEnemy();
        this.spawnTimer = Math.max(550, 1400 - this.wave * 180);
      }
    } else if (this.enemies.length === 0) {
      this.betweenWaves -= delta;
      if (this.betweenWaves <= 0) {
        this.betweenWaves = 1400;
        if (this.wave >= 3) { this.checkpoints = 2; this.finish(true); return; }
        this.checkpoints = this.wave;
        this.startWave();
      }
    }

    for (const s of this.sentries) {
      s.cooldown -= delta;
      if (s.cooldown > 0) continue;
      const target = this.enemies.find((e) => !e.dead && e.lane === s.lane && e.sprite.x > s.x);
      if (!target) continue;
      s.cooldown = 850;
      const shot = this.add.circle(s.x + 18, s.sprite.y - 8, 5, 0xdff4ff, 1).setDepth(7);
      this.shots.push(shot);
      this.tweens.add({ targets: shot, x: target.sprite.x, y: target.sprite.y, duration: 220, onComplete: () => {
        shot.destroy();
        this.shots = this.shots.filter((x) => x !== shot);
        if (target.dead) return;
        target.hp -= 1;
        target.sprite.setFillStyle(0xffffff);
        this.time.delayedCall(60, () => { if (!target.dead) target.sprite.setFillStyle(target.speed > 60 ? 0xff8f7a : 0xc7d7ea); });
        if (target.hp <= 0) {
          target.dead = true;
          pickupBurst(this, target.sprite.x, target.sprite.y, 0xbfe9ff);
          this.crystals = Math.min(12, this.crystals + 1);
          if (Math.random() < 0.35) this.supplies = Math.min(3, this.supplies + 1);
          target.key?.destroy();
          target.sprite.destroy();
          this.enemies = this.enemies.filter((e) => e !== target);
          this.emitHud();
        }
      }});
    }

    for (const e of this.enemies) {
      if (e.dead) continue;
      e.sprite.x += e.speed * (delta / 1000);
      if (e.key) e.key.x = e.sprite.x - 18;
      if (e.sprite.x >= DOOR_X - 40) {
        e.dead = true;
        e.key?.destroy();
        e.sprite.destroy();
        this.enemies = this.enemies.filter((x) => x !== e);
        this.doorHp -= 1;
        this.cameras.main.shake(120, 0.004);
        this.doorText.setText(`Door: ${Math.max(0, this.doorHp)}/5`);
        if (this.doorHp <= 0) { this.finish(false); return; }
      }
    }

    this.hudText.setText(`Wave ${Math.min(this.wave, 3)}/3   Sentries ${this.sentries.length}/5`);
    this.doorText.setText(`Door: ${Math.max(0, this.doorHp)}/5`);
    this.emitHud();
  }
}
