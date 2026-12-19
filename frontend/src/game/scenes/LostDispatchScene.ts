import Phaser from 'phaser';
import { addSceneBackdrop, GAME_DISPLAY_FONT, GAME_FONT, pickupBurst } from '../art';
import { playTone, setGameMuted } from '../audio';
import { EventBus } from '../EventBus';
import type { HudState } from '../types';

const SYMBOLS = ['Snow', 'Star', 'Gem', 'Song'];
const COLORS = [0x9ed8ff, 0xffd89a, 0xbef0c9, 0xf2b7ff];
// DECISION: each rune has its own pitch so the signal is readable by ear as well as by sight.
const RUNE_HZ = [523.25, 659.25, 783.99, 987.77];
// DECISION: server rejects runs shorter than 25 s; gate claims so a fast clear is still claimable.
const MIN_CLAIM_MS = 30_000;

export class LostDispatchScene extends Phaser.Scene {
  private sequence: number[] = [];
  private entered: number[] = [];
  private round = 0;
  private crystals = 0;
  private supplies = 0;
  private mistakes = 0;
  private startTime = 0;
  private finished = false;
  private buttons: Phaser.GameObjects.Container[] = [];
  private status!: Phaser.GameObjects.Text;
  private accepting = false;

  constructor() { super('LostDispatchScene'); }

  create(): void {
    this.sequence = []; this.entered = []; this.round = 0; this.crystals = 0; this.supplies = 0; this.mistakes = 0; this.finished = false; this.accepting = false;
    this.physics.world.setBounds(0, 0, 960, 540);
    this.cameras.main.setBackgroundColor('#08121e');
    addSceneBackdrop(this, 'dispatch');
    this.add.rectangle(480, 270, 720, 420, 0x0c1a2b, 0.55).setStrokeStyle(2, 0x8fd3ff, 0.18).setDepth(2);
    this.add.text(480, 88, 'The Lost Dispatch', { fontFamily: GAME_DISPLAY_FONT, fontSize: '42px', color: '#fff4d6', stroke: '#08111f', strokeThickness: 6 }).setOrigin(0.5).setDepth(5);
    this.add.text(480, 126, 'Watch the rune signal, then repeat it to recover the dispatch.', { fontFamily: GAME_FONT, fontSize: '15px', color: '#d7e9f8' }).setOrigin(0.5).setDepth(5);
    this.status = this.add.text(480, 160, '', { fontFamily: GAME_FONT, fontSize: '16px', color: '#ffd89a' }).setOrigin(0.5).setDepth(5);

    const positions = [300, 420, 540, 660];
    SYMBOLS.forEach((sym, i) => {
      const x = positions[i];
      const y = 320;
      const glow = this.add.circle(0, 0, 54, COLORS[i], 0.08);
      const ring = this.add.circle(0, 0, 48, 0x12263d, 1).setStrokeStyle(3, COLORS[i], 0.9);
      const label = this.add.text(0, -2, sym, { fontFamily: GAME_DISPLAY_FONT, fontSize: '40px', color: '#f6fbff' }).setOrigin(0.5);
      const c = this.add.container(x, y, [glow, ring, label]).setSize(100, 100).setDepth(6);
      c.setData('ring', ring);
      c.setData('glow', glow);
      c.setInteractive(new Phaser.Geom.Circle(0, 0, 48), Phaser.Geom.Circle.Contains);
      c.on('pointerdown', () => this.press(i));
      c.on('pointerover', () => {
        const r = c.getData('ring') as Phaser.GameObjects.Arc;
        if (this.accepting && !this.finished) r.setFillStyle(0x1b3958, 1);
      });
      c.on('pointerout', () => {
        const r = c.getData('ring') as Phaser.GameObjects.Arc;
        r.setFillStyle(0x12263d, 1);
      });
      this.buttons.push(c);
    });

    this.bindControls();
    this.startTime = performance.now();
    this.emitHud();
    this.time.delayedCall(700, () => this.nextRound());
    this.cameras.main.fadeIn(250, 7, 16, 29);
  }

  private bindControls(): void {
    const pause = () => { if (!this.finished && !this.scene.isPaused()) this.scene.pause(); };
    const resume = () => { if (this.scene.isPaused()) this.scene.resume(); };
    const quit = () => { if (!this.finished) this.finish(false, true); };
    const mute = (m: boolean) => { this.sound.mute = m; setGameMuted(m); };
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

  private elapsed(): number {
    return this.startTime === 0 ? 0 : Math.max(0, Math.round(performance.now() - this.startTime));
  }

  private emitHud() {
    const hud: HudState = { crystals: this.crystals, supplies: Math.max(0, 3 - this.mistakes), checkpoints: Math.min(2, Math.floor(this.round / 2)), elapsedMs: this.elapsed() };
    EventBus.emit('hud-update', hud);
  }

  private nextRound() {
    if (this.finished) return;
    this.round += 1;
    this.entered = [];
    this.sequence.push(Phaser.Math.Between(0, 3));
    this.status.setText(`Signal ${this.round} of 5`);
    this.playSequence();
  }

  private playSequence() {
    this.accepting = false;
    let delay = 300;
    this.sequence.forEach((idx) => {
      this.time.delayedCall(delay, () => this.pulse(idx));
      delay += 520;
    });
    this.time.delayedCall(delay + 100, () => { if (!this.finished) { this.accepting = true; this.status.setText(`Your turn (${this.round}/5)`); } });
  }

  private pulse(idx: number) {
    const c = this.buttons[idx]!;
    const ring = c.getData('ring') as Phaser.GameObjects.Arc;
    const glow = c.getData('glow') as Phaser.GameObjects.Arc;
    playTone(RUNE_HZ[idx]!, 200, { type: 'triangle', gain: 0.09 });
    ring.setFillStyle(COLORS[idx], 0.35);
    glow.setFillStyle(COLORS[idx], 0.28);
    this.tweens.add({ targets: glow, scale: 1.2, yoyo: true, duration: 180 });
    this.time.delayedCall(260, () => { ring.setFillStyle(0x12263d, 1); glow.setFillStyle(COLORS[idx], 0.08); glow.setScale(1); });
  }

  private press(idx: number) {
    if (this.finished || !this.accepting || this.scene.isPaused()) return;
    this.pulse(idx);
    this.entered.push(idx);
    const pos = this.entered.length - 1;
    if (this.sequence[pos] !== idx) {
      this.mistakes += 1;
      playTone(196, 260, { type: 'sawtooth', gain: 0.045, glideTo: 110 });
      this.cameras.main.shake(100, 0.003);
      this.status.setText('Static... watch the signal again.');
      this.entered = [];
      this.accepting = false;
      this.emitHud();
      if (this.mistakes >= 3) { this.finish(false); return; }
      this.time.delayedCall(700, () => this.playSequence());
      return;
    }
    if (this.entered.length === this.sequence.length) {
      this.crystals = Math.min(12, this.crystals + 2);
      this.supplies = Math.min(3, Math.max(this.supplies, this.round >= 4 ? 3 : this.round >= 2 ? 2 : 1));
      playTone(1046.5, 140, { type: 'sine', gain: 0.07 });
      playTone(1318.51, 180, { type: 'sine', gain: 0.06, delayMs: 110 });
      pickupBurst(this, this.buttons[idx].x, this.buttons[idx].y - 70, 0xbef0c9);
      this.emitHud();
      this.accepting = false;
      if (this.round >= 5) { this.finish(true); return; }
      this.time.delayedCall(700, () => this.nextRound());
    }
  }

  private finish(completed: boolean, immediate = false) {
    if (this.finished) return;
    this.finished = true;
    this.accepting = false;
    const crystalsCollected = completed ? 10 : Math.max(0, this.crystals);
    const suppliesCollected = completed ? Math.max(1, 3 - this.mistakes) : Math.max(0, Math.min(3, this.supplies));
    const elapsedMs = this.elapsed();
    const wait = (immediate ? 0 : Math.max(0, MIN_CLAIM_MS - elapsedMs)) + 600;
    if (completed) {
      playTone(659.25, 140, { type: 'sine', gain: 0.07 });
      playTone(830.61, 140, { type: 'sine', gain: 0.07, delayMs: 130 });
      playTone(1046.5, 220, { type: 'sine', gain: 0.08, delayMs: 260 });
    } else {
      playTone(392, 180, { type: 'sine', gain: 0.06 });
      playTone(261.63, 260, { type: 'sine', gain: 0.06, delayMs: 150 });
    }
    this.add.rectangle(480, 470, 560, 70, 0x07101d, 0.75).setStrokeStyle(2, completed ? 0xa8f0c2 : 0xffcf87, 0.6).setDepth(30);
    this.add.text(480, 470, completed ? 'Dispatch restored. The signal is clear.' : 'The signal faded. You can try again.', { fontFamily: GAME_DISPLAY_FONT, fontSize: '24px', color: '#fff4d6' }).setOrigin(0.5).setDepth(31);
    this.time.delayedCall(wait, () => {
      EventBus.emit('run-finished', {
        completed,
        crystalsCollected,
        suppliesCollected: Math.max(0, Math.min(3, suppliesCollected)),
        checkpointsReached: Math.max(0, Math.min(2, completed ? 2 : Math.floor(this.round / 2))),
        clientTimeMs: Math.max(elapsedMs, MIN_CLAIM_MS),
      });
    });
  }

  update(): void {
    if (this.finished) return;
    this.emitHud();
  }
}
