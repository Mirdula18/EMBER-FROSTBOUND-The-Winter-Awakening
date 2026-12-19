import Phaser from 'phaser';
import { addSceneBackdrop, GAME_DISPLAY_FONT, pickupBurst } from '../art';
import { EventBus } from '../EventBus';
import level from '../levels/sleigh-rush.json';
import type { HudState } from '../types';

type PlatformKind = 'snow' | 'ice';

interface PointData { x: number; y: number }
interface PlatformData extends PointData { w: number; h: number; kind: PlatformKind }
interface SizeData extends PointData { w: number; h: number }
interface IcicleData extends PointData { triggerRange: number }
interface SnowballData extends PointData { minX: number; maxX: number; speed: number }
interface LevelData {
  id: string;
  world: { width: number; height: number };
  spawn: PointData;
  platforms: PlatformData[];
  crystals: PointData[];
  supplies: PointData[];
  checkpoints: PointData[];
  drifts: SizeData[];
  icicles: IcicleData[];
  snowballs: SnowballData[];
  goal: PointData;
  killY: number;
  runSpeed: number;
  boostSpeed: number;
  brakeSpeed: number;
  jumpSpeed: number;
}

const LEVEL = level as unknown as LevelData;

/** Sleigh Rush is an auto-runner: the sled never stops, the Guardian steers the jump. */
export class SleighScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private drifts!: Phaser.Physics.Arcade.Group;
  private crystals!: Phaser.Physics.Arcade.Group;
  private supplies!: Phaser.Physics.Arcade.Group;
  private checkpoints!: Phaser.Physics.Arcade.StaticGroup;
  private icicles!: Phaser.Physics.Arcade.Group;
  private snowballs!: Phaser.Physics.Arcade.Group;
  private goal!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private leftKey!: Phaser.Input.Keyboard.Key;
  private rightKey!: Phaser.Input.Keyboard.Key;
  private jumpKeys: Phaser.Input.Keyboard.Key[] = [];
  private devKey?: Phaser.Input.Keyboard.Key;

  private crystalsCollected = 0;
  private suppliesCollected = 0;
  private checkpointFlags = new Set<number>();
  private lastCheckpoint = new Phaser.Math.Vector2();
  private coyoteUntil = 0;
  private jumpBufferUntil = 0;
  private startedAt = 0;
  private finished = false;
  private respawning = false;
  private hudAccumulator = 0;

  constructor() {
    super('SleighScene');
  }

  create(): void {
    this.lastCheckpoint.set(LEVEL.spawn.x, LEVEL.spawn.y);
    this.physics.world.setBounds(0, 0, LEVEL.world.width, LEVEL.world.height + 160);
    this.cameras.main.setBounds(0, 0, LEVEL.world.width, LEVEL.world.height);

    this.createBackdrop();
    this.createPlatforms();
    this.createDrifts();
    this.createPickups();
    this.createCheckpoints();
    this.createHazards();
    this.createGoal();
    this.createPlayer();
    this.createOverlaps();
    this.setupInput();
    this.setupBridge();

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setFollowOffset(-160, 24);
    this.cameras.main.setDeadzone(120, 80);
    this.startedAt = performance.now();
    this.emitHud();
  }

  update(time: number, delta: number): void {
    if (this.finished || this.respawning) return;

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const braking = this.cursors.left.isDown || this.leftKey.isDown;
    const boosting = this.cursors.right.isDown || this.rightKey.isDown;
    const speed = braking ? LEVEL.brakeSpeed : boosting ? LEVEL.boostSpeed : LEVEL.runSpeed;
    body.setVelocityX(speed);

    if (this.jumpKeys.some((key) => Phaser.Input.Keyboard.JustDown(key))) {
      this.jumpBufferUntil = time + 140;
    }
    if (body.blocked.down) this.coyoteUntil = time + 110;

    if (time <= this.coyoteUntil && time <= this.jumpBufferUntil) {
      body.setVelocityY(LEVEL.jumpSpeed);
      this.coyoteUntil = 0;
      this.jumpBufferUntil = 0;
      this.cameras.main.shake(70, 0.002);
    }

    if (import.meta.env.DEV && this.devKey && Phaser.Input.Keyboard.JustDown(this.devKey)) {
      this.devGoal();
    }

    this.updateHazards();
    if (this.player.y > LEVEL.killY) this.respawn();

    this.hudAccumulator += delta;
    if (this.hudAccumulator >= 200) {
      this.hudAccumulator = 0;
      this.emitHud();
    }
  }

  private createBackdrop(): void {
    addSceneBackdrop(this, 'sleigh');
  }

  private createPlatforms(): void {
    this.platforms = this.physics.add.staticGroup();
    for (const platform of LEVEL.platforms) {
      const sprite = this.platforms.create(
        platform.x + platform.w / 2,
        platform.y + platform.h / 2,
        platform.kind === 'ice' ? 'tile-ice' : 'tile-ridge',
      ) as Phaser.Physics.Arcade.Sprite;
      sprite.setDisplaySize(platform.w, platform.h);
      sprite.refreshBody();
      sprite.setDepth(-1);
    }
  }

  private createDrifts(): void {
    this.drifts = this.physics.add.group({ allowGravity: false, immovable: true });
    for (const drift of LEVEL.drifts) {
      const sprite = this.drifts.create(
        drift.x + drift.w / 2,
        drift.y + drift.h / 2,
        'snowdrift',
      ) as Phaser.Physics.Arcade.Sprite;
      sprite.setDisplaySize(drift.w, drift.h);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setSize(drift.w, drift.h);
      body.setAllowGravity(false);
      body.setImmovable(true);
      sprite.setDepth(5);
    }
  }

  private createPickups(): void {
    this.crystals = this.physics.add.group({ allowGravity: false, immovable: true });
    this.supplies = this.physics.add.group({ allowGravity: false, immovable: true });

    LEVEL.crystals.forEach((point, index) => {
      const crystal = this.crystals.create(point.x, point.y, 'crystal') as Phaser.Physics.Arcade.Sprite;
      crystal.setDepth(6);
      this.tweens.add({
        targets: crystal,
        angle: 180,
        duration: 1100 + (index % 4) * 90,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    LEVEL.supplies.forEach((point, index) => {
      const supply = this.supplies.create(point.x, point.y, 'supply') as Phaser.Physics.Arcade.Sprite;
      supply.setDepth(6);
      this.tweens.add({
        targets: supply,
        angle: index % 2 === 0 ? 8 : -8,
        duration: 600,
        yoyo: true,
        repeat: -1,
      });
    });
  }

  private createCheckpoints(): void {
    this.checkpoints = this.physics.add.staticGroup();
    LEVEL.checkpoints.forEach((point, index) => {
      const flag = this.checkpoints.create(point.x, point.y, 'checkpoint-cold') as Phaser.Physics.Arcade.Sprite;
      flag.setData('index', index);
      flag.setDepth(4);
    });
  }

  private createHazards(): void {
    this.icicles = this.physics.add.group({ allowGravity: false, immovable: true });
    for (const icicle of LEVEL.icicles) {
      const sprite = this.icicles.create(icicle.x, icicle.y, 'icicle') as Phaser.Physics.Arcade.Sprite;
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      sprite.setData('originX', icicle.x);
      sprite.setData('originY', icicle.y);
      sprite.setData('triggerRange', icicle.triggerRange);
      sprite.setData('triggered', false);
      sprite.setDepth(6);
    }

    this.snowballs = this.physics.add.group({ allowGravity: false, immovable: false });
    for (const snowball of LEVEL.snowballs) {
      const sprite = this.snowballs.create(snowball.x, snowball.y, 'snowball') as Phaser.Physics.Arcade.Sprite;
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setCircle(17);
      body.setVelocityX(Math.abs(snowball.speed));
      sprite.setData('minX', snowball.minX);
      sprite.setData('maxX', snowball.maxX);
      sprite.setData('speed', Math.abs(snowball.speed));
      sprite.setDepth(6);
    }
  }

  private createGoal(): void {
    this.add
      .image(LEVEL.goal.x, LEVEL.goal.y - 4, 'glow-ember')
      .setDepth(7)
      .setAlpha(0.5);
    this.goal = this.physics.add.sprite(LEVEL.goal.x, LEVEL.goal.y, 'sleigh').setDepth(8);
    const body = this.goal.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    this.tweens.add({
      targets: this.goal,
      y: LEVEL.goal.y - 8,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private createPlayer(): void {
    this.player = this.physics.add.sprite(LEVEL.spawn.x, LEVEL.spawn.y, 'runner').setDepth(10);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(30, 40);
    body.setOffset(8, 6);
    body.setMaxVelocity(LEVEL.boostSpeed, 800);
    body.setVelocityX(LEVEL.runSpeed);
  }

  private createOverlaps(): void {
    this.physics.add.collider(this.player, this.platforms);

    this.physics.add.overlap(this.player, this.crystals, (_player, item) => {
      const sprite = item as Phaser.Physics.Arcade.Sprite;
      pickupBurst(this, sprite.x, sprite.y, 'aurora');
      sprite.disableBody(true, true);
      this.crystalsCollected += 1;
      this.emitHud();
    });

    this.physics.add.overlap(this.player, this.supplies, (_player, item) => {
      const sprite = item as Phaser.Physics.Arcade.Sprite;
      pickupBurst(this, sprite.x, sprite.y, 'ember');
      sprite.disableBody(true, true);
      this.suppliesCollected += 1;
      this.emitHud();
    });

    this.physics.add.overlap(this.player, this.checkpoints, (_player, flag) => {
      const sprite = flag as Phaser.Physics.Arcade.Sprite;
      const index = Number(sprite.getData('index'));
      if (this.checkpointFlags.has(index)) return;
      this.checkpointFlags.add(index);
      sprite.setTexture('checkpoint-warm');
      pickupBurst(this, sprite.x, sprite.y - 16, 'ember');
      (sprite.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
      const point = LEVEL.checkpoints[index]!;
      this.lastCheckpoint.set(point.x, point.y + 12);
      this.cameras.main.flash(160, 242, 166, 106);
      this.emitHud();
    });

    this.physics.add.overlap(this.player, this.drifts, () => this.respawn());
    this.physics.add.overlap(this.player, this.icicles, () => this.respawn());
    this.physics.add.overlap(this.player, this.snowballs, () => this.respawn());
    this.physics.add.overlap(this.player, this.goal, () => this.completeGoal());
  }

  private setupInput(): void {
    if (!this.input.keyboard) return;
    this.cursors = this.input.keyboard.createCursorKeys();
    this.leftKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.rightKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.jumpKeys = [
      this.cursors.up,
      this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
    ];
    if (import.meta.env.DEV) this.devKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.G);
  }

  private setupBridge(): void {
    EventBus.on('pause-request', this.handlePause);
    EventBus.on('resume-request', this.handleResume);
    EventBus.on('quit-request', this.handleQuit);
    EventBus.on('sfx-muted', this.handleMute);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      EventBus.off('pause-request', this.handlePause);
      EventBus.off('resume-request', this.handleResume);
      EventBus.off('quit-request', this.handleQuit);
      EventBus.off('sfx-muted', this.handleMute);
    });
  }

  private handlePause = (): void => {
    if (!this.finished) this.scene.pause();
  };

  private handleResume = (): void => {
    if (this.scene.isPaused()) this.scene.resume();
  };

  private handleQuit = (): void => {
    if (this.finished) return;
    this.finished = true;
    this.emitFinished(false);
  };

  private handleMute = (muted: boolean): void => {
    this.sound.mute = muted;
  };

  private devGoal = (): void => {
    this.player.setPosition(LEVEL.goal.x - 40, LEVEL.goal.y - 10);
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
  };

  private updateHazards(): void {
    for (const child of this.icicles.getChildren()) {
      const icicle = child as Phaser.Physics.Arcade.Sprite;
      const body = icicle.body as Phaser.Physics.Arcade.Body;
      const originX = Number(icicle.getData('originX'));
      const originY = Number(icicle.getData('originY'));
      const triggerRange = Number(icicle.getData('triggerRange'));

      if (icicle.getData('triggered') !== true && Math.abs(this.player.x - icicle.x) < triggerRange) {
        icicle.setData('triggered', true);
        this.time.delayedCall(220, () => {
          body.setImmovable(false);
          body.setAllowGravity(true);
        });
      }
      if (icicle.y > LEVEL.world.height + 40) {
        body.reset(originX, originY);
        body.setVelocity(0, 0);
        body.setAllowGravity(false);
        body.setImmovable(true);
        icicle.setData('triggered', false);
      }
    }

    for (const child of this.snowballs.getChildren()) {
      const snowball = child as Phaser.Physics.Arcade.Sprite;
      const body = snowball.body as Phaser.Physics.Arcade.Body;
      const minX = Number(snowball.getData('minX'));
      const maxX = Number(snowball.getData('maxX'));
      const speed = Number(snowball.getData('speed'));
      if (snowball.x <= minX) {
        snowball.setX(minX);
        body.setVelocityX(speed);
      } else if (snowball.x >= maxX) {
        snowball.setX(maxX);
        body.setVelocityX(-speed);
      }
    }
  }

  private respawn(): void {
    if (this.respawning || this.finished) return;
    this.respawning = true;
    this.cameras.main.fadeOut(130, 8, 13, 32);
    this.time.delayedCall(140, () => {
      this.player.setPosition(this.lastCheckpoint.x, this.lastCheckpoint.y);
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(LEVEL.runSpeed, 0);
      this.cameras.main.fadeIn(200);
      this.respawning = false;
    });
  }

  private completeGoal(): void {
    if (this.finished) return;
    this.finished = true;
    this.input.enabled = false;
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    this.tweens.killTweensOf(this.goal);
    this.tweens.add({
      targets: this.goal,
      x: this.goal.x + 70,
      duration: 700,
      ease: 'Sine.easeOut',
    });
    this.cameras.main.flash(220, 242, 166, 106);

    const banner = this.add
      .text(this.goal.x, this.goal.y - 58, 'DELIVERED!', {
        fontFamily: GAME_DISPLAY_FONT,
        fontSize: '30px',
        color: '#f2a66a',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({
      targets: banner,
      y: banner.y - 28,
      alpha: 0,
      duration: 1000,
      onComplete: () => banner.destroy(),
    });
    this.time.delayedCall(1100, () => this.emitFinished(true));
  }

  private emitFinished(completed: boolean): void {
    EventBus.emit('run-finished', {
      completed,
      crystalsCollected: this.crystalsCollected,
      suppliesCollected: this.suppliesCollected,
      checkpointsReached: this.checkpointFlags.size,
      clientTimeMs: Math.round(performance.now() - this.startedAt),
    } satisfies import('../types').RunStats);
  }

  private emitHud(): void {
    const state: HudState = {
      crystals: this.crystalsCollected,
      supplies: this.suppliesCollected,
      checkpoints: this.checkpointFlags.size,
      elapsedMs: Math.round(performance.now() - this.startedAt),
    };
    this.registry.set('hud', state);
    EventBus.emit('hud-update', state);
  }
}
