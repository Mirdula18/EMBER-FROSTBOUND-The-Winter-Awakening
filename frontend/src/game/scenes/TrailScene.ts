import Phaser from 'phaser';
import { EventBus } from '../EventBus';
import rescueLevel from '../levels/rescue-trail.json';
import sleighLevel from '../levels/sleigh-rush.json';
import type { HudState } from '../types';

type PlatformKind = 'snow' | 'ice';

interface PlatformData { x: number; y: number; w: number; h: number; kind: PlatformKind }
interface PointData { x: number; y: number }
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
  icicles: IcicleData[];
  snowballs: SnowballData[];
  goal: PointData;
  killY: number;
  goalTexture?: string;
  goalMessage?: string;
}

const LEVELS: Record<string, LevelData> = {
  'rescue-trail-v1': rescueLevel as unknown as LevelData,
  'sleigh-rush-v1': sleighLevel as unknown as LevelData,
};
const MOVE_SPEED = 220;
const JUMP_SPEED = -460;

export class TrailScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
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

  private level: LevelData = LEVELS['rescue-trail-v1']!;
  private crystalsCollected = 0;
  private suppliesCollected = 0;
  private checkpointFlags = new Set<number>();
  private lastCheckpoint = new Phaser.Math.Vector2();
  private onIce = false;
  private coyoteUntil = 0;
  private jumpBufferUntil = 0;
  private startedAt = 0;
  private finished = false;
  private respawning = false;
  private hudAccumulator = 0;

  constructor() {
    super('TrailScene');
  }

  create(): void {
    const levelKey = String(this.registry.get('level') ?? 'rescue-trail-v1');
    this.level = LEVELS[levelKey] ?? LEVELS['rescue-trail-v1']!;
    this.lastCheckpoint.set(this.level.spawn.x, this.level.spawn.y);
    this.physics.world.setBounds(0, 0, this.level.world.width, this.level.world.height + 160);
    this.cameras.main.setBounds(0, 0, this.level.world.width, this.level.world.height);

    this.createBackdrop();
    this.createPlatforms();
    this.createPickups();
    this.createCheckpoints();
    this.createHazards();
    this.createGoal();
    this.createPlayer();
    this.createOverlaps();
    this.setupInput();
    this.setupBridge();

    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.setDeadzone(140, 100);
    this.emitHud();
  }

  update(time: number, delta: number): void {
    if (this.finished || this.respawning) return;

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const left = this.cursors.left.isDown || this.leftKey.isDown;
    const right = this.cursors.right.isDown || this.rightKey.isDown;
    const jumpPressed = this.jumpKeys.some((key) => Phaser.Input.Keyboard.JustDown(key));

    if (this.startedAt === 0 && (left || right || jumpPressed)) this.startedAt = performance.now();

    if (left && !right) body.setVelocityX(-MOVE_SPEED);
    else if (right && !left) body.setVelocityX(MOVE_SPEED);
    else if (body.blocked.down) body.setVelocityX(0);

    if (jumpPressed) this.jumpBufferUntil = time + 120;
    if (body.blocked.down) this.coyoteUntil = time + 100;
    body.setDragX(body.blocked.down ? (this.onIce ? 150 : 1600) : 1600);

    if (time <= this.coyoteUntil && time <= this.jumpBufferUntil) {
      body.setVelocityY(JUMP_SPEED);
      this.coyoteUntil = 0;
      this.jumpBufferUntil = 0;
    }
    if (import.meta.env.DEV && this.devKey && Phaser.Input.Keyboard.JustDown(this.devKey)) this.devGoal();

    this.updateHazards();
    if (this.player.y > this.level.killY) this.respawn();

    this.hudAccumulator += delta;
    if (this.hudAccumulator >= 200) {
      this.hudAccumulator = 0;
      this.emitHud();
    }
  }

  private createBackdrop(): void {
    this.add.rectangle(480, 270, 960, 540, 0x07101d).setScrollFactor(0).setDepth(-30);
    const layers = [
      { scroll: 0.1, color: 0x0c1728, count: 12, height: 130 },
      { scroll: 0.25, color: 0x123653, count: 14, height: 175 },
      { scroll: 0.45, color: 0x1d5b85, count: 18, height: 215 },
    ];
    for (const layer of layers) {
      for (let index = 0; index < layer.count; index += 1) {
        const height = layer.height + (index % 3) * 24;
        this.add
          .rectangle(index * 300 + layer.scroll * 900, 460 - height / 2, 190, height, layer.color, 0.7)
          .setScrollFactor(layer.scroll)
          .setDepth(-30 + Math.round(layer.scroll * 10));
      }
    }
    this.add
      .particles(0, 0, 'snowflake', {
        x: { min: 0, max: 960 },
        y: -8,
        speedX: { min: -14, max: 14 },
        speedY: { min: 35, max: 90 },
        lifespan: 6500,
        frequency: 85,
        quantity: 1,
        alpha: { start: 0.75, end: 0 },
      })
      .setScrollFactor(0)
      .setDepth(30);
  }

  private createPlatforms(): void {
    this.platforms = this.physics.add.staticGroup();
    for (const platform of this.level.platforms) {
      const sprite = this.platforms.create(
        platform.x + platform.w / 2,
        platform.y + platform.h / 2,
        platform.kind === 'ice' ? 'tile-ice' : 'tile-snow',
      ) as Phaser.Physics.Arcade.Sprite;
      sprite.setDisplaySize(platform.w, platform.h);
      sprite.setData('ice', platform.kind === 'ice');
      sprite.refreshBody();
      sprite.setDepth(-1);
    }
  }

  private createPickups(): void {
    this.crystals = this.physics.add.group({ allowGravity: false, immovable: true });
    this.supplies = this.physics.add.group({ allowGravity: false, immovable: true });

    this.level.crystals.forEach((point, index) => {
      const crystal = this.crystals.create(point.x, point.y, 'crystal') as Phaser.Physics.Arcade.Sprite;
      crystal.setDepth(5);
      this.tweens.add({
        targets: crystal,
        y: point.y - 6,
        duration: 700 + (index % 4) * 90,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });
    this.level.supplies.forEach((point, index) => {
      const supply = this.supplies.create(point.x, point.y, 'supply') as Phaser.Physics.Arcade.Sprite;
      supply.setDepth(5);
      this.tweens.add({
        targets: supply,
        angle: index % 2 === 0 ? 5 : -5,
        duration: 900,
        yoyo: true,
        repeat: -1,
      });
    });
  }

  private createCheckpoints(): void {
    this.checkpoints = this.physics.add.staticGroup();
    this.level.checkpoints.forEach((point, index) => {
      const flag = this.checkpoints.create(point.x, point.y, 'checkpoint-cold') as Phaser.Physics.Arcade.Sprite;
      flag.setData('index', index);
      flag.setDepth(4);
    });
  }

  private createHazards(): void {
    this.icicles = this.physics.add.group({ allowGravity: false, immovable: true });
    for (const icicle of this.level.icicles) {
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
    for (const snowball of this.level.snowballs) {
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
    this.goal = this.physics.add
      .sprite(this.level.goal.x, this.level.goal.y, this.level.goalTexture ?? 'snowfox')
      .setDepth(8);
    const body = this.goal.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    this.tweens.add({
      targets: this.goal,
      y: this.level.goal.y - 5,
      duration: 900,
      yoyo: true,
      repeat: -1,
    });
  }

  private createPlayer(): void {
    this.player = this.physics.add.sprite(this.level.spawn.x, this.level.spawn.y, 'guardian').setDepth(10);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(26, 44);
    body.setOffset(3, 4);
    body.setMaxVelocity(260, 700);
    body.setDragX(1600);
  }

  private createOverlaps(): void {
    this.physics.add.collider(this.player, this.platforms, (_player, platform) => {
      const sprite = platform as Phaser.Physics.Arcade.Sprite;
      this.onIce = sprite.getData('ice') === true;
    });

    this.physics.add.overlap(this.player, this.crystals, (_player, item) => {
      const sprite = item as Phaser.Physics.Arcade.Sprite;
      sprite.disableBody(true, true);
      this.crystalsCollected += 1;
      this.emitHud();
    });

    this.physics.add.overlap(this.player, this.supplies, (_player, item) => {
      const sprite = item as Phaser.Physics.Arcade.Sprite;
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
      const flagBody = sprite.body as Phaser.Physics.Arcade.StaticBody;
      flagBody.updateFromGameObject();
      const point = this.level.checkpoints[index];
      this.lastCheckpoint.set(point.x, point.y + 12);
      this.cameras.main.flash(180, 139, 224, 200);
      this.emitHud();
    });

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
    this.player.setPosition(this.level.goal.x, this.level.goal.y - 10);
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
        this.time.delayedCall(300, () => {
          body.setImmovable(false);
          body.setAllowGravity(true);
        });
      }
      if (icicle.y > this.level.world.height + 40) {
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
    this.cameras.main.fadeOut(180, 4, 10, 20);
    this.time.delayedCall(190, () => {
      this.player.setPosition(this.lastCheckpoint.x, this.lastCheckpoint.y);
      (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      this.cameras.main.fadeIn(240);
      this.respawning = false;
    });
  }

  private completeGoal(): void {
    if (this.finished) return;
    this.finished = true;
    this.input.enabled = false;
    this.player.setVelocity(0, 0);
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    this.tweens.killTweensOf(this.goal);
    this.tweens.add({
      targets: this.goal,
      y: this.level.goal.y - 28,
      duration: 240,
      yoyo: true,
      repeat: 2,
    });
    const hearts = this.add
      .text(
        this.goal.x,
        this.goal.y - 48,
        this.level.goalMessage ?? '♥',
        { fontFamily: 'DM Sans, sans-serif', fontSize: '32px', color: '#f2a66a' },
      )
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({
      targets: hearts,
      y: hearts.y - 28,
      alpha: 0,
      duration: 1200,
      onComplete: () => hearts.destroy(),
    });
    this.time.delayedCall(1500, () => this.emitFinished(true));
  }

  private emitFinished(completed: boolean): void {
    const elapsedMs = this.startedAt === 0 ? 0 : Math.round(performance.now() - this.startedAt);
    EventBus.emit('run-finished', {
      completed,
      crystalsCollected: this.crystalsCollected,
      suppliesCollected: this.suppliesCollected,
      checkpointsReached: this.checkpointFlags.size,
      clientTimeMs: elapsedMs,
    } satisfies import('../types').RunStats);
  }

  private emitHud(): void {
    const state: HudState = {
      crystals: this.crystalsCollected,
      supplies: this.suppliesCollected,
      checkpoints: this.checkpointFlags.size,
      elapsedMs: this.startedAt === 0 ? 0 : Math.round(performance.now() - this.startedAt),
    };
    this.registry.set('hud', state);
    EventBus.emit('hud-update', state);
  }
}
