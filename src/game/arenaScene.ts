import Phaser from 'phaser';
import type { ShipId } from '../storage/storage';
import { computeAutoPilotVelocity, type ThreatPoint, type Vec2 } from './ai';
import { soundEngine } from './audio';
import { createInitialSnapshot, type ArenaBridge, type ArenaSnapshot, type GamePhase } from './bridge';
import { PACING, POOL_CAPS, SHIPS, type EnemyKind, type UpgradeId } from './config';
import { ObjectPool, type Poolable } from './pools';
import { applyShieldDamage, calculateSolveReward, xpThresholdForLevel } from './rules';
import { generateArenaTextures } from './textures';
import {
  applyUpgradeToLoadout,
  createInitialLoadout,
  rollUpgradeOptions,
  type UpgradeOption,
  type WeaponLoadout,
} from './upgrades';

interface PlayerBolt extends Poolable {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  damage: number;
  pierce: number;
  homing: boolean;
  lifeMs: number;
}

interface EnemyBolt extends Poolable {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  lifeMs: number;
}

interface EnemyEntity extends Poolable {
  sprite: Phaser.GameObjects.Image;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  xpValue: number;
  shootCooldownMs: number;
  hitFlashMs: number;
}

interface XpGem extends Poolable {
  sprite: Phaser.GameObjects.Image;
  value: number;
  lifeMs: number;
}

interface FxParticle extends Poolable {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface BgStar {
  sprite: Phaser.GameObjects.Image;
  speed: number;
  baseAlpha: number;
}

const FIXED_DT_SEC = 1 / 60;
const MAX_FRAME_DT_MS = 50;

export class ArenaScene extends Phaser.Scene {
  private readonly bridge: ArenaBridge;
  private shipSprite!: Phaser.GameObjects.Image;
  private fxGraphics!: Phaser.GameObjects.Graphics;
  private droneSprites: Phaser.GameObjects.Image[] = [];
  private bgStars: BgStar[] = [];

  private playerBoltPool!: ObjectPool<PlayerBolt>;
  private enemyBoltPool!: ObjectPool<EnemyBolt>;
  private enemyPool!: ObjectPool<EnemyEntity>;
  private gemPool!: ObjectPool<XpGem>;
  private particlePool!: ObjectPool<FxParticle>;

  // Reusable scratch arrays for zero-GC AI steering
  private readonly threatsScratch: ThreatPoint[] = [];
  private readonly gemsScratch: Vec2[] = [];

  private phase: GamePhase = 'TITLE';
  private shipId: ShipId = 'interceptor';
  private paused = false;
  private screenShake = true;
  private reducedMotion = false;

  private wave = 1;
  private waveElapsedSec = 0;
  private bossSpawned = false;
  private bossEntity: EnemyEntity | null = null;

  private shields = 4;
  private maxShields = 4;
  private shipStallMs = 0;
  private shipInvulnMs = 0;

  private overdriveMs = 0;
  private overdriveFlashMs = 0;
  private overdriveFlashNonce = 0;
  private lastBonusWasFast = false;

  private xp = 0;
  private xpToNextLevel: number = PACING.BASE_XP_TO_LEVEL;
  private level = 1;
  private streak = 0;
  private starShardsEarned = 0;
  private enemiesDefeated = 0;
  private weapons: WeaponLoadout = createInitialLoadout('interceptor');
  private pendingUpgradeChoices: UpgradeOption[] | null = null;
  private evolutionBanner: { name: string; nonce: number } | null = null;
  private evolutionNonce = 0;

  private simTimeSec = 0;
  private accumulatorSec = 0;
  private spawnTimerMs = 0;
  private plasmaTimerMs = 0;
  private missileTimerMs = 0;
  private lightningTimerMs = 0;
  private novaTimerMs = 0;
  private droneAngle = 0;
  private snapshotTickMs = 0;

  // Visual transient effects drawn on fxGraphics
  private lightningSegments: Array<{ x1: number; y1: number; x2: number; y2: number; lifeMs: number }> = [];
  private novaRings: Array<{ x: number; y: number; radius: number; maxRadius: number; lifeMs: number; color: number }> = [];

  constructor(bridge: ArenaBridge) {
    super('ArenaScene');
    this.bridge = bridge;
  }

  create(): void {
    generateArenaTextures(this);
    this.reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const w = this.scale.width || 800;
    const h = this.scale.height || 450;

    // Background drifting starfield
    this.bgStars = [];
    for (let i = 0; i < 42; i += 1) {
      const sp = this.add.image(Math.random() * w, Math.random() * h, 'particle-dot');
      const sc = 0.25 + Math.random() * 0.55;
      sp.setScale(sc);
      sp.setTint(i % 5 === 0 ? 0x22d3ee : i % 7 === 0 ? 0xa78bfa : 0xf8fafc);
      const baseAlpha = 0.22 + Math.random() * 0.45;
      sp.setAlpha(baseAlpha);
      sp.setDepth(1);
      this.bgStars.push({ sprite: sp, speed: 18 + Math.random() * 42, baseAlpha });
    }

    this.fxGraphics = this.add.graphics();
    this.fxGraphics.setDepth(8);

    // Pre-allocate fixed-capacity pools
    this.gemPool = new ObjectPool<XpGem>(POOL_CAPS.XP_GEMS, () => {
      const sprite = this.add.image(-100, -100, 'gem-xp').setVisible(false).setDepth(4);
      return { active: false, sprite, value: 8, lifeMs: 0 };
    });

    this.enemyPool = new ObjectPool<EnemyEntity>(POOL_CAPS.ENEMIES, () => {
      const sprite = this.add.image(-100, -100, 'enemy-drone').setVisible(false).setDepth(6);
      return {
        active: false,
        sprite,
        kind: 'drone',
        hp: 10,
        maxHp: 10,
        speed: 60,
        radius: 16,
        xpValue: 10,
        shootCooldownMs: 2500,
        hitFlashMs: 0,
      };
    });

    this.playerBoltPool = new ObjectPool<PlayerBolt>(POOL_CAPS.PLAYER_BOLTS, () => {
      const sprite = this.add.image(-100, -100, 'bolt-plasma').setVisible(false).setDepth(7);
      return { active: false, sprite, vx: 0, vy: 0, damage: 10, pierce: 0, homing: false, lifeMs: 0 };
    });

    this.enemyBoltPool = new ObjectPool<EnemyBolt>(POOL_CAPS.ENEMY_BOLTS, () => {
      const sprite = this.add.image(-100, -100, 'bolt-enemy').setVisible(false).setDepth(7);
      return { active: false, sprite, vx: 0, vy: 0, lifeMs: 0 };
    });

    this.particlePool = new ObjectPool<FxParticle>(POOL_CAPS.PARTICLES, () => {
      const sprite = this.add.image(-100, -100, 'particle-dot').setVisible(false).setDepth(9);
      return { active: false, sprite, vx: 0, vy: 0, lifeMs: 0, maxLifeMs: 300 };
    });

    // Orbiting drone sprites (max 6 for Starfire Swarm)
    this.droneSprites = [];
    for (let i = 0; i < 6; i += 1) {
      const orb = this.add.image(-100, -100, 'orb-drone').setVisible(false).setDepth(9);
      this.droneSprites.push(orb);
    }

    // Player starship
    this.shipSprite = this.add
      .image(w * 0.5, h * 0.62, 'ship-interceptor')
      .setDepth(10)
      .setVisible(true);

    this.scale.on('resize', this.handleResize, this);

    this.bridge.bindScene({
      startRun: (shipId, screenShake) => this.startRun(shipId, screenShake),
      onMathCorrect: (isFast) => this.handleMathCorrect(isFast),
      onMathWrong: () => this.handleMathWrong(),
      applyUpgrade: (upgradeId) => this.handleApplyUpgrade(upgradeId),
      setPaused: (paused) => this.handleSetPaused(paused),
      setScreenShake: (enabled) => {
        this.screenShake = enabled;
      },
      returnToTitle: () => this.handleReturnToTitle(),
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
      this.bridge.unbindScene();
    });
  }

  private handleResize(): void {
    const w = this.scale.width || 800;
    const h = this.scale.height || 450;
    if (this.shipSprite) {
      this.shipSprite.x = Phaser.Math.Clamp(this.shipSprite.x, w * 0.1, w * 0.9);
      this.shipSprite.y = Phaser.Math.Clamp(this.shipSprite.y, h * 0.15, h * 0.88);
    }
  }

  private clearAllEntities(): void {
    this.playerBoltPool.releaseAll((b) => b.sprite.setVisible(false));
    this.enemyBoltPool.releaseAll((b) => b.sprite.setVisible(false));
    this.enemyPool.releaseAll((e) => e.sprite.setVisible(false));
    this.gemPool.releaseAll((g) => g.sprite.setVisible(false));
    this.particlePool.releaseAll((p) => p.sprite.setVisible(false));
    for (let i = 0; i < this.droneSprites.length; i += 1) {
      this.droneSprites[i].setVisible(false);
    }
    this.lightningSegments = [];
    this.novaRings = [];
    this.bossEntity = null;
    this.bossSpawned = false;
  }

  private startRun(shipId: ShipId, screenShake: boolean): void {
    this.clearAllEntities();
    this.shipId = shipId;
    this.screenShake = screenShake;
    const shipCfg = SHIPS[shipId];
    this.phase = 'PLAYING';
    this.paused = false;
    this.wave = 1;
    this.waveElapsedSec = 0;
    this.shields = shipCfg.maxShields;
    this.maxShields = shipCfg.maxShields;
    this.shipStallMs = 0;
    this.shipInvulnMs = 0;
    this.overdriveMs = 0;
    this.overdriveFlashMs = 0;
    this.lastBonusWasFast = false;
    this.xp = 0;
    this.level = 1;
    this.xpToNextLevel = xpThresholdForLevel(1);
    this.streak = 0;
    this.starShardsEarned = 0;
    this.enemiesDefeated = 0;
    this.weapons = createInitialLoadout(shipId);
    this.pendingUpgradeChoices = null;
    this.evolutionBanner = null;
    this.spawnTimerMs = 450;
    this.plasmaTimerMs = 300;
    this.missileTimerMs = 900;
    this.lightningTimerMs = 1200;
    this.novaTimerMs = 1800;

    const w = this.scale.width || 800;
    const h = this.scale.height || 450;
    this.shipSprite
      .setTexture(shipId === 'cruiser' ? 'ship-cruiser' : 'ship-interceptor')
      .setPosition(w * 0.5, h * 0.62)
      .setAlpha(1)
      .setScale(1)
      .clearTint()
      .setVisible(true);

    this.pushSnapshot();
  }

  private handleReturnToTitle(): void {
    this.clearAllEntities();
    this.phase = 'TITLE';
    this.paused = false;
    this.pendingUpgradeChoices = null;
    this.bridge.emitSnapshot(createInitialSnapshot(this.shipId));
  }

  private handleSetPaused(paused: boolean): void {
    if (this.phase !== 'PLAYING') return;
    this.paused = paused;
    this.pushSnapshot();
  }

  private handleMathCorrect(isFastBonus: boolean): void {
    if (this.phase !== 'PLAYING') return;
    const reward = calculateSolveReward(isFastBonus);
    this.streak += 1;
    this.overdriveMs = reward.overdriveMs;
    this.overdriveFlashMs = reward.flashMs;
    this.overdriveFlashNonce += 1;
    this.lastBonusWasFast = isFastBonus;
    this.starShardsEarned += isFastBonus ? 3 : 2;
    soundEngine.playOverdrive(isFastBonus);

    this.novaRings.push({
      x: this.shipSprite.x,
      y: this.shipSprite.y,
      radius: 18,
      maxRadius: 150,
      lifeMs: 420,
      color: isFastBonus ? 0xfacc15 : 0x22d3ee,
    });
    this.spawnParticles(this.shipSprite.x, this.shipSprite.y, isFastBonus ? 0xfacc15 : 0x22d3ee, 14, true);

    this.gainXp(reward.xpGain);
    this.pushSnapshot();
  }

  private handleMathWrong(): void {
    if (this.phase !== 'PLAYING') return;
    this.streak = 0;
    this.shipStallMs = 500;
    this.shipInvulnMs = 900;
    const res = applyShieldDamage(this.shields);
    this.shields = res.nextShields;
    soundEngine.playShieldCrack();
    this.shipSprite.setTint(0xfb7185);
    this.spawnParticles(this.shipSprite.x, this.shipSprite.y, 0xfb7185, 10, false);

    if (this.screenShake && !this.reducedMotion) {
      this.cameras.main.shake(150, 0.005);
    }

    if (res.defeated) {
      this.phase = 'DEFEAT';
      soundEngine.playDefeat();
    }
    this.pushSnapshot();
  }

  private handleApplyUpgrade(upgradeId: UpgradeId): void {
    if (this.phase !== 'UPGRADE_PICK') return;
    const applied = applyUpgradeToLoadout(this.weapons, upgradeId);
    this.weapons = applied.nextLoadout;
    if (applied.restoreShield) {
      this.shields = Math.min(this.maxShields, this.shields + 1);
    }
    this.pendingUpgradeChoices = null;
    this.phase = 'PLAYING';

    if (applied.evolvedName) {
      this.evolutionNonce += 1;
      this.evolutionBanner = { name: applied.evolvedName, nonce: this.evolutionNonce };
      soundEngine.playEvolution();
      this.spawnParticles(this.shipSprite.x, this.shipSprite.y, 0xfacc15, 22, true);
      this.novaRings.push({
        x: this.shipSprite.x,
        y: this.shipSprite.y,
        radius: 20,
        maxRadius: 210,
        lifeMs: 550,
        color: 0xfacc15,
      });
    } else {
      soundEngine.playUpgrade();
      this.spawnParticles(this.shipSprite.x, this.shipSprite.y, 0x34d399, 12, true);
    }

    this.pushSnapshot();
  }

  private gainXp(amount: number): void {
    if (this.phase !== 'PLAYING') return;
    this.xp += amount;
    if (this.xp >= this.xpToNextLevel) {
      this.xp -= this.xpToNextLevel;
      this.level += 1;
      this.xpToNextLevel = xpThresholdForLevel(this.level);
      this.pendingUpgradeChoices = rollUpgradeOptions(this.weapons, this.shields, this.maxShields);
      this.phase = 'UPGRADE_PICK';
    }
  }

  private pushSnapshot(): void {
    const bossRatio =
      this.bossEntity && this.bossEntity.active
        ? Math.max(0, Math.min(1, this.bossEntity.hp / Math.max(1, this.bossEntity.maxHp)))
        : null;

    const snap: ArenaSnapshot = {
      phase: this.phase,
      shipId: this.shipId,
      wave: this.wave,
      maxWaves: PACING.MAX_WAVES,
      shields: this.shields,
      maxShields: this.maxShields,
      overdriveActive: this.overdriveMs > 0,
      overdriveRemainingSec: Math.ceil(this.overdriveMs / 500) * 0.5,
      overdriveFlashNonce: this.overdriveFlashNonce,
      lastBonusWasFast: this.lastBonusWasFast,
      xp: Math.floor(this.xp),
      xpToNextLevel: this.xpToNextLevel,
      level: this.level,
      streak: this.streak,
      bossHpRatio: bossRatio,
      pendingUpgradeChoices: this.pendingUpgradeChoices,
      evolutionBanner: this.evolutionBanner,
      starShardsEarned: this.starShardsEarned,
      enemiesDefeated: this.enemiesDefeated,
      weapons: { ...this.weapons },
      paused: this.paused,
    };
    this.bridge.emitSnapshot(snap);
  }

  update(_time: number, delta: number): void {
    const clampedMs = Math.min(MAX_FRAME_DT_MS, Math.max(0, delta));
    const dtSec = clampedMs / 1000;

    // Drift starfield gently on title screen and during play
    this.updateStarfield(dtSec);

    if (this.phase !== 'PLAYING' || this.paused) {
      if (this.phase === 'TITLE' && this.shipSprite) {
        const w = this.scale.width || 800;
        const h = this.scale.height || 450;
        this.simTimeSec += dtSec;
        this.shipSprite.setPosition(
          w * 0.5 + Math.cos(this.simTimeSec * 0.8) * 38,
          h * 0.56 + Math.sin(this.simTimeSec * 1.4) * 14,
        );
      }
      return;
    }

    this.accumulatorSec += dtSec;
    while (this.accumulatorSec >= FIXED_DT_SEC) {
      this.stepSimulation(FIXED_DT_SEC);
      this.accumulatorSec -= FIXED_DT_SEC;
      if (this.phase !== 'PLAYING') break;
    }

    this.renderEffects();
  }

  private updateStarfield(dtSec: number): void {
    const w = this.scale.width || 800;
    const h = this.scale.height || 450;
    const overdrive = this.phase === 'PLAYING' && this.overdriveMs > 0;
    const mult = overdrive ? 2.1 : 0.5;
    for (let i = 0; i < this.bgStars.length; i += 1) {
      const s = this.bgStars[i];
      s.sprite.y += s.speed * mult * dtSec;
      if (s.sprite.y > h + 8) {
        s.sprite.y = -8;
        s.sprite.x = Math.random() * w;
      }
      s.sprite.setAlpha(overdrive ? Math.min(1, s.baseAlpha * 1.4) : s.baseAlpha * 0.75);
    }
  }

  private stepSimulation(dtSec: number): void {
    const dtMs = dtSec * 1000;
    this.simTimeSec += dtSec;
    const w = this.scale.width || 800;
    const h = this.scale.height || 450;
    const shipCfg = SHIPS[this.shipId];
    const overdrive = this.overdriveMs > 0;

    if (this.overdriveMs > 0) {
      this.overdriveMs = Math.max(0, this.overdriveMs - dtMs);
      if (this.overdriveMs === 0) {
        this.pushSnapshot();
      }
    }
    if (this.overdriveFlashMs > 0) {
      this.overdriveFlashMs = Math.max(0, this.overdriveFlashMs - dtMs);
    }
    if (this.shipStallMs > 0) {
      this.shipStallMs = Math.max(0, this.shipStallMs - dtMs);
      if (this.shipStallMs === 0) this.shipSprite.clearTint();
    }
    if (this.shipInvulnMs > 0) {
      this.shipInvulnMs = Math.max(0, this.shipInvulnMs - dtMs);
    }

    // Wave escalation (Waves 1..9 -> Wave 10 Boss)
    if (this.wave < PACING.MAX_WAVES) {
      this.waveElapsedSec += dtSec;
      if (this.waveElapsedSec >= PACING.WAVE_DURATION_SEC) {
        this.waveElapsedSec = 0;
        this.wave += 1;
        if (this.wave === PACING.MAX_WAVES && !this.bossSpawned) {
          this.spawnBoss(w);
        }
        this.pushSnapshot();
      }
    } else if (!this.bossSpawned) {
      this.spawnBoss(w);
    }

    // Enemy spawning (calm cadence during math question, energetic during Overdrive)
    this.spawnTimerMs -= dtMs;
    if (this.spawnTimerMs <= 0) {
      this.spawnWaveEnemy(w);
      const baseInterval = Math.max(520, 1500 - this.wave * 95);
      const cadenceScale = overdrive ? 0.72 : 1 / PACING.CALM_SPAWN_SCALE;
      this.spawnTimerMs = baseInterval * cadenceScale;
    }

    // Gather threats and gems for auto-pilot AI
    this.threatsScratch.length = 0;
    this.gemsScratch.length = 0;
    this.enemyPool.forEachActive((e) => {
      this.threatsScratch.push({ x: e.sprite.x, y: e.sprite.y, weight: e.kind === 'boss' ? 2.2 : 1.3 });
    });
    this.enemyBoltPool.forEachActive((b) => {
      this.threatsScratch.push({ x: b.sprite.x, y: b.sprite.y, vx: b.vx, vy: b.vy, weight: 2.0 });
    });
    this.gemPool.forEachActive((g) => {
      this.gemsScratch.push({ x: g.sprite.x, y: g.sprite.y });
    });

    // Move ship via pure steering solver
    const baseSpeed = 190 * shipCfg.speedMultiplier * (overdrive ? 1.25 : 0.85);
    const vel =
      this.shipStallMs > 0
        ? { x: 0, y: 0 }
        : computeAutoPilotVelocity(
            { x: this.shipSprite.x, y: this.shipSprite.y },
            this.threatsScratch,
            this.gemsScratch,
            { width: w, height: h },
            overdrive,
            baseSpeed,
            this.simTimeSec,
          );
    this.shipSprite.x = Phaser.Math.Clamp(this.shipSprite.x + vel.x * dtSec, 28, w - 28);
    this.shipSprite.y = Phaser.Math.Clamp(this.shipSprite.y + vel.y * dtSec, 44, h - 28);
    this.shipSprite.setRotation(Phaser.Math.Clamp(vel.x * 0.0014, -0.28, 0.28));

    // Fire unlocked weapons
    this.updateWeapons(dtMs, dtSec, overdrive, shipCfg.auraMultiplier);

    // Update entities
    this.updatePlayerBolts(dtMs, dtSec, w, h);
    this.updateEnemyBolts(dtMs, dtSec, w, h);
    this.updateEnemies(dtMs, dtSec, w, h);
    this.updateGems(dtMs, dtSec, overdrive, shipCfg.auraMultiplier);
    this.updateParticles(dtMs, dtSec);
    this.updateTransientFx(dtMs);

    // Periodic 0.5s snapshot tick while Overdrive or Boss is active
    this.snapshotTickMs += dtMs;
    if (this.snapshotTickMs >= 500) {
      this.snapshotTickMs = 0;
      if (overdrive || (this.bossEntity && this.bossEntity.active)) {
        this.pushSnapshot();
      }
    }
  }

  private spawnWaveEnemy(w: number): void {
    const enemy = this.enemyPool.acquire();
    if (!enemy) return;

    let kind: EnemyKind = 'drone';
    const r = Math.random();
    if (this.wave >= 3 && r < 0.28) {
      kind = 'shooter';
    } else if (this.wave >= 2 && r < 0.56) {
      kind = 'asteroid';
    }

    const hpScale = 1 + (this.wave - 1) * 0.2;
    enemy.kind = kind;
    enemy.hitFlashMs = 0;

    if (kind === 'asteroid') {
      enemy.sprite.setTexture('enemy-asteroid');
      enemy.maxHp = Math.round(32 * hpScale);
      enemy.speed = 38 + this.wave * 2;
      enemy.radius = 20;
      enemy.xpValue = 16;
      enemy.shootCooldownMs = 99999;
    } else if (kind === 'shooter') {
      enemy.sprite.setTexture('enemy-shooter');
      enemy.maxHp = Math.round(22 * hpScale);
      enemy.speed = 55 + this.wave * 3;
      enemy.radius = 18;
      enemy.xpValue = 14;
      enemy.shootCooldownMs = 1900;
    } else {
      enemy.sprite.setTexture('enemy-drone');
      enemy.maxHp = Math.round(14 * hpScale);
      enemy.speed = 74 + this.wave * 4;
      enemy.radius = 15;
      enemy.xpValue = 10;
      enemy.shootCooldownMs = 99999;
    }

    enemy.hp = enemy.maxHp;
    const spawnX = 34 + Math.random() * Math.max(40, w - 68);
    enemy.sprite.setPosition(spawnX, -24).clearTint().setAlpha(1).setVisible(true);
  }

  private spawnBoss(w: number): void {
    const boss = this.enemyPool.acquire();
    if (!boss) return;
    this.bossSpawned = true;
    this.bossEntity = boss;
    boss.kind = 'boss';
    boss.maxHp = 480;
    boss.hp = boss.maxHp;
    boss.speed = 46;
    boss.radius = 44;
    boss.xpValue = 120;
    boss.shootCooldownMs = 1800;
    boss.hitFlashMs = 0;
    boss.sprite.setTexture('enemy-boss').setPosition(w * 0.5, -54).clearTint().setVisible(true);
    soundEngine.playBossAlert();
    this.pushSnapshot();
  }

  private findNearestEnemy(x: number, y: number, maxRange: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDistSq = maxRange * maxRange;
    this.enemyPool.forEachActive((e) => {
      const dx = e.sprite.x - x;
      const dy = e.sprite.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = e;
      }
    });
    return best;
  }

  private updateWeapons(dtMs: number, dtSec: number, overdrive: boolean, auraMult: number): void {
    const fireScale = overdrive ? PACING.OVERDRIVE_FIRE_SCALE : 1;

    // 1. Twin Plasma Blasters -> Lv3 Hyperion Beam
    if (this.weapons.plasma > 0) {
      this.plasmaTimerMs -= dtMs * fireScale;
      if (this.plasmaTimerMs <= 0) {
        const lvl = this.weapons.plasma;
        this.plasmaTimerMs = lvl >= 3 ? 340 : 470 - lvl * 55;
        const target = this.findNearestEnemy(this.shipSprite.x, this.shipSprite.y, 650);
        const angle = target
          ? Math.atan2(target.sprite.y - this.shipSprite.y, target.sprite.x - this.shipSprite.x)
          : -Math.PI / 2;

        if (lvl >= 3) {
          this.firePlayerBolt(angle, 560, 26, 3, false, 'bolt-hyperion', 0);
          this.firePlayerBolt(angle - 0.12, 520, 14, 1, false, 'bolt-plasma', -10);
          this.firePlayerBolt(angle + 0.12, 520, 14, 1, false, 'bolt-plasma', 10);
        } else {
          this.firePlayerBolt(angle, 480, 12 + lvl * 4, 0, false, 'bolt-plasma', -9);
          this.firePlayerBolt(angle, 480, 12 + lvl * 4, 0, false, 'bolt-plasma', 9);
        }
        soundEngine.playLaser(overdrive);
      }
    }

    // 2. Homing Star Missiles -> Lv3 Meteor Barrage
    if (this.weapons.missiles > 0) {
      this.missileTimerMs -= dtMs * fireScale;
      if (this.missileTimerMs <= 0) {
        const lvl = this.weapons.missiles;
        this.missileTimerMs = lvl >= 3 ? 820 : 1280 - lvl * 140;
        const count = lvl >= 3 ? 4 : lvl;
        for (let i = 0; i < count; i += 1) {
          const spread = (i - (count - 1) / 2) * 0.45 - Math.PI / 2;
          this.firePlayerBolt(spread, 340, 18 + lvl * 6, 0, true, 'bolt-missile', 0);
        }
      }
    }

    // 3. Orbiting Shield Drones -> Lv3 Starfire Swarm
    const droneLvl = this.weapons.drones;
    const orbCount = droneLvl === 0 ? 0 : droneLvl >= 3 ? 6 : droneLvl + 1;
    this.droneAngle += dtSec * (droneLvl >= 3 ? 4.4 : 2.6) * (overdrive ? 1.45 : 1);
    const orbitRadius = (droneLvl >= 3 ? 68 : 54) * auraMult;
    for (let i = 0; i < this.droneSprites.length; i += 1) {
      const orb = this.droneSprites[i];
      if (i >= orbCount) {
        orb.setVisible(false);
        continue;
      }
      const ang = this.droneAngle + (i / orbCount) * Math.PI * 2;
      const ox = this.shipSprite.x + Math.cos(ang) * orbitRadius;
      const oy = this.shipSprite.y + Math.sin(ang) * orbitRadius;
      orb.setPosition(ox, oy).setVisible(true);
      orb.setTint(droneLvl >= 3 ? 0xfacc15 : 0x38bdf8);

      // Damage touching enemies
      this.enemyPool.forEachActive((e) => {
        const dx = e.sprite.x - ox;
        const dy = e.sprite.y - oy;
        const hitR = e.radius + 11;
        if (dx * dx + dy * dy <= hitR * hitR) {
          this.damageEnemy(e, (droneLvl >= 3 ? 26 : 14) * dtSec * 3.5);
        }
      });
    }

    // 4. Chain Lightning Arc -> Lv3 Storm Conduit
    if (this.weapons.lightning > 0) {
      this.lightningTimerMs -= dtMs * fireScale;
      if (this.lightningTimerMs <= 0) {
        const lvl = this.weapons.lightning;
        this.lightningTimerMs = lvl >= 3 ? 950 : 1550 - lvl * 180;
        this.castChainLightning(lvl >= 3 ? 5 : lvl + 1, 18 + lvl * 8);
      }
    }

    // 5. Nova Pulse -> Lv3 Supernova Ring
    if (this.weapons.nova > 0) {
      this.novaTimerMs -= dtMs * fireScale;
      if (this.novaTimerMs <= 0) {
        const lvl = this.weapons.nova;
        this.novaTimerMs = lvl >= 3 ? 1750 : 2600 - lvl * 250;
        const maxR = (115 + lvl * 35) * auraMult;
        this.novaRings.push({
          x: this.shipSprite.x,
          y: this.shipSprite.y,
          radius: 16,
          maxRadius: maxR,
          lifeMs: 420,
          color: lvl >= 3 ? 0xfacc15 : 0xf472b6,
        });
        const dmg = 22 + lvl * 12;
        this.enemyPool.forEachActive((e) => {
          const d = Math.hypot(e.sprite.x - this.shipSprite.x, e.sprite.y - this.shipSprite.y);
          if (d <= maxR + e.radius) {
            this.damageEnemy(e, dmg);
          }
        });
      }
    }
  }

  private firePlayerBolt(
    angle: number,
    speed: number,
    damage: number,
    pierce: number,
    homing: boolean,
    texture: string,
    lateralOffset: number,
  ): void {
    const bolt = this.playerBoltPool.acquire();
    if (!bolt) return;
    const perpX = -Math.sin(angle) * lateralOffset;
    const perpY = Math.cos(angle) * lateralOffset;
    bolt.vx = Math.cos(angle) * speed;
    bolt.vy = Math.sin(angle) * speed;
    bolt.damage = damage;
    bolt.pierce = pierce;
    bolt.homing = homing;
    bolt.lifeMs = 2000;
    bolt.sprite
      .setTexture(texture)
      .setPosition(this.shipSprite.x + perpX, this.shipSprite.y + perpY)
      .setRotation(angle + Math.PI / 2)
      .setAlpha(this.overdriveMs > 0 ? 1 : 0.72)
      .setVisible(true);
  }

  private castChainLightning(jumps: number, damage: number): void {
    let fromX = this.shipSprite.x;
    let fromY = this.shipSprite.y;
    const hit = new Set<EnemyEntity>();

    for (let j = 0; j < jumps; j += 1) {
      let best: EnemyEntity | null = null;
      let bestDistSq = 280 * 280;
      this.enemyPool.forEachActive((e) => {
        if (hit.has(e)) return;
        const dx = e.sprite.x - fromX;
        const dy = e.sprite.y - fromY;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = e;
        }
      });
      if (!best) break;
      const target: EnemyEntity = best;
      hit.add(target);
      this.lightningSegments.push({
        x1: fromX,
        y1: fromY,
        x2: target.sprite.x,
        y2: target.sprite.y,
        lifeMs: 220,
      });
      fromX = target.sprite.x;
      fromY = target.sprite.y;
      this.damageEnemy(target, damage);
    }
  }

  private updatePlayerBolts(dtMs: number, dtSec: number, w: number, h: number): void {
    this.playerBoltPool.forEachActive((b) => {
      b.lifeMs -= dtMs;
      if (b.homing) {
        const target = this.findNearestEnemy(b.sprite.x, b.sprite.y, 420);
        if (target) {
          const desired = Math.atan2(target.sprite.y - b.sprite.y, target.sprite.x - b.sprite.x);
          const speed = Math.hypot(b.vx, b.vy) || 340;
          b.vx = Phaser.Math.Linear(b.vx, Math.cos(desired) * speed, 0.12);
          b.vy = Phaser.Math.Linear(b.vy, Math.sin(desired) * speed, 0.12);
          b.sprite.setRotation(Math.atan2(b.vy, b.vx) + Math.PI / 2);
        }
      }

      b.sprite.x += b.vx * dtSec;
      b.sprite.y += b.vy * dtSec;

      if (
        b.lifeMs <= 0 ||
        b.sprite.x < -30 ||
        b.sprite.x > w + 30 ||
        b.sprite.y < -30 ||
        b.sprite.y > h + 30
      ) {
        b.sprite.setVisible(false);
        this.playerBoltPool.release(b);
        return;
      }

      let consumed = false;
      this.enemyPool.forEachActive((e) => {
        if (consumed) return;
        const dx = e.sprite.x - b.sprite.x;
        const dy = e.sprite.y - b.sprite.y;
        const hitR = e.radius + 9;
        if (dx * dx + dy * dy <= hitR * hitR) {
          this.damageEnemy(e, b.damage);
          if (b.pierce > 0) {
            b.pierce -= 1;
          } else {
            consumed = true;
          }
        }
      });

      if (consumed) {
        b.sprite.setVisible(false);
        this.playerBoltPool.release(b);
      }
    });
  }

  private updateEnemyBolts(dtMs: number, dtSec: number, w: number, h: number): void {
    this.enemyBoltPool.forEachActive((b) => {
      b.lifeMs -= dtMs;
      b.sprite.x += b.vx * dtSec;
      b.sprite.y += b.vy * dtSec;

      if (
        b.lifeMs <= 0 ||
        b.sprite.x < -20 ||
        b.sprite.x > w + 20 ||
        b.sprite.y < -20 ||
        b.sprite.y > h + 20
      ) {
        b.sprite.setVisible(false);
        this.enemyBoltPool.release(b);
        return;
      }

      // Auto-pilot dodges projectiles; if one brushes ship, harmless grazing spark (shields are governed by math answers!)
      const dx = this.shipSprite.x - b.sprite.x;
      const dy = this.shipSprite.y - b.sprite.y;
      if (dx * dx + dy * dy < 16 * 16) {
        this.spawnParticles(b.sprite.x, b.sprite.y, 0x22d3ee, 4, false);
        b.sprite.setVisible(false);
        this.enemyBoltPool.release(b);
      }
    });
  }

  private updateEnemies(dtMs: number, dtSec: number, w: number, h: number): void {
    const overdrive = this.overdriveMs > 0;
    this.enemyPool.forEachActive((e) => {
      if (e.hitFlashMs > 0) {
        e.hitFlashMs = Math.max(0, e.hitFlashMs - dtMs);
        if (e.hitFlashMs === 0) e.sprite.clearTint();
      }

      const speedScale = overdrive ? 1.0 : 0.72;
      if (e.kind === 'boss') {
        const targetY = Math.min(h * 0.25, 115);
        if (e.sprite.y < targetY) {
          e.sprite.y += e.speed * dtSec;
        } else {
          e.sprite.x = w * 0.5 + Math.sin(this.simTimeSec * 0.9) * (w * 0.3);
        }
        e.shootCooldownMs -= dtMs;
        if (e.shootCooldownMs <= 0) {
          e.shootCooldownMs = overdrive ? 1700 : 2400;
          const bolts = 7;
          for (let i = 0; i < bolts; i += 1) {
            const ang = (Math.PI * 0.2) + (i / (bolts - 1)) * (Math.PI * 0.6);
            this.spawnEnemyBolt(e.sprite.x, e.sprite.y + 30, Math.cos(ang) * 145, Math.sin(ang) * 145);
          }
        }
      } else if (e.kind === 'asteroid') {
        e.sprite.y += e.speed * speedScale * dtSec;
        e.sprite.rotation += dtSec * 0.9;
        if (e.sprite.y > h + 32) {
          e.sprite.setVisible(false);
          this.enemyPool.release(e);
        }
      } else if (e.kind === 'shooter') {
        const dx = this.shipSprite.x - e.sprite.x;
        const dy = this.shipSprite.y - e.sprite.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const desiredY = Math.min(h * 0.35, 145);
        if (e.sprite.y < desiredY) {
          e.sprite.y += e.speed * speedScale * dtSec;
        } else {
          e.sprite.x += Math.cos(this.simTimeSec * 1.3 + e.radius) * 45 * dtSec;
        }
        e.shootCooldownMs -= dtMs;
        if (e.shootCooldownMs <= 0) {
          e.shootCooldownMs = overdrive ? 2100 : 3000;
          this.spawnEnemyBolt(e.sprite.x, e.sprite.y + 12, (dx / dist) * 140, (dy / dist) * 140);
        }
      } else {
        const dx = this.shipSprite.x - e.sprite.x;
        const dy = this.shipSprite.y - e.sprite.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        e.sprite.x += (dx / dist) * e.speed * speedScale * dtSec;
        e.sprite.y += (dy / dist) * e.speed * speedScale * dtSec;
        e.sprite.setRotation(Math.atan2(dy, dx) - Math.PI / 2);
      }
    });
  }

  private spawnEnemyBolt(x: number, y: number, vx: number, vy: number): void {
    const bolt = this.enemyBoltPool.acquire();
    if (!bolt) return;
    bolt.vx = vx;
    bolt.vy = vy;
    bolt.lifeMs = 4200;
    bolt.sprite.setPosition(x, y).setAlpha(0.88).setVisible(true);
  }

  private damageEnemy(enemy: EnemyEntity, amount: number): void {
    if (!enemy.active) return;
    enemy.hp -= amount;
    enemy.hitFlashMs = 70;
    enemy.sprite.setTint(0xffffff);

    if (enemy.hp <= 0) {
      const ex = enemy.sprite.x;
      const ey = enemy.sprite.y;
      const isBoss = enemy.kind === 'boss';
      const xpVal = enemy.xpValue;

      enemy.sprite.setVisible(false);
      this.enemyPool.release(enemy);
      this.enemiesDefeated += 1;

      this.spawnParticles(ex, ey, isBoss ? 0xfacc15 : 0x22d3ee, isBoss ? 26 : 7, this.overdriveMs > 0);
      this.spawnXpGem(ex, ey, xpVal);

      if (isBoss) {
        this.bossEntity = null;
        this.starShardsEarned += 25;
        this.phase = 'VICTORY';
        soundEngine.playVictory();
        this.pushSnapshot();
      }
    }
  }

  private spawnXpGem(x: number, y: number, value: number): void {
    const gem = this.gemPool.acquire();
    if (!gem) return;
    gem.value = value;
    gem.lifeMs = 14000;
    gem.sprite.setPosition(x, y).setScale(value >= 16 ? 1.2 : 0.95).setVisible(true);
  }

  private updateGems(dtMs: number, dtSec: number, overdrive: boolean, auraMult: number): void {
    const magnetBonus = 1 + this.weapons.support * 0.35;
    const pullRadius = PACING.BASE_MAGNET_RADIUS * auraMult * magnetBonus;

    this.gemPool.forEachActive((g) => {
      g.lifeMs -= dtMs;
      if (g.lifeMs <= 0) {
        g.sprite.setVisible(false);
        this.gemPool.release(g);
        return;
      }

      const dx = this.shipSprite.x - g.sprite.x;
      const dy = this.shipSprite.y - g.sprite.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 24) {
        g.sprite.setVisible(false);
        this.gemPool.release(g);
        this.gainXp(g.value);
        this.pushSnapshot();
        return;
      }

      if (overdrive || dist < pullRadius) {
        const pullSpeed = overdrive ? PACING.OVERDRIVE_MAGNET_SPEED : 220;
        const safeDist = Math.max(1, dist);
        g.sprite.x += (dx / safeDist) * pullSpeed * dtSec;
        g.sprite.y += (dy / safeDist) * pullSpeed * dtSec;
      }
    });
  }

  private spawnParticles(x: number, y: number, tint: number, count: number, bright: boolean): void {
    const maxAlpha = bright ? 0.92 : 0.52;
    for (let i = 0; i < count; i += 1) {
      const p = this.particlePool.acquire();
      if (!p) break;
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.maxLifeMs = 260 + Math.random() * 240;
      p.lifeMs = p.maxLifeMs;
      p.sprite
        .setPosition(x, y)
        .setTint(tint)
        .setScale(0.5 + Math.random() * 0.7)
        .setAlpha(maxAlpha)
        .setVisible(true);
    }
  }

  private updateParticles(dtMs: number, dtSec: number): void {
    const cap = this.overdriveMs > 0 ? 0.95 : 0.55;
    this.particlePool.forEachActive((p) => {
      p.lifeMs -= dtMs;
      if (p.lifeMs <= 0) {
        p.sprite.setVisible(false);
        this.particlePool.release(p);
        return;
      }
      p.sprite.x += p.vx * dtSec;
      p.sprite.y += p.vy * dtSec;
      p.sprite.setAlpha(Math.min(cap, p.lifeMs / p.maxLifeMs));
    });
  }

  private updateTransientFx(dtMs: number): void {
    for (let i = this.lightningSegments.length - 1; i >= 0; i -= 1) {
      this.lightningSegments[i].lifeMs -= dtMs;
      if (this.lightningSegments[i].lifeMs <= 0) this.lightningSegments.splice(i, 1);
    }
    for (let i = this.novaRings.length - 1; i >= 0; i -= 1) {
      const ring = this.novaRings[i];
      ring.lifeMs -= dtMs;
      ring.radius += ((ring.maxRadius - ring.radius) * Math.min(1, dtMs / 110));
      if (ring.lifeMs <= 0) this.novaRings.splice(i, 1);
    }
  }

  private renderEffects(): void {
    this.fxGraphics.clear();

    // Subtle Overdrive thruster halo around ship
    if (this.overdriveMs > 0) {
      this.fxGraphics.lineStyle(2, 0x22d3ee, 0.55);
      this.fxGraphics.strokeCircle(this.shipSprite.x, this.shipSprite.y, 28);
    }

    for (let i = 0; i < this.lightningSegments.length; i += 1) {
      const seg = this.lightningSegments[i];
      this.fxGraphics.lineStyle(3, 0xa78bfa, Math.min(1, seg.lifeMs / 160));
      this.fxGraphics.beginPath();
      this.fxGraphics.moveTo(seg.x1, seg.y1);
      this.fxGraphics.lineTo((seg.x1 + seg.x2) * 0.5 + 8, (seg.y1 + seg.y2) * 0.5 - 6);
      this.fxGraphics.lineTo(seg.x2, seg.y2);
      this.fxGraphics.strokePath();
    }

    for (let i = 0; i < this.novaRings.length; i += 1) {
      const ring = this.novaRings[i];
      this.fxGraphics.lineStyle(4, ring.color, Math.min(0.85, ring.lifeMs / 360));
      this.fxGraphics.strokeCircle(ring.x, ring.y, ring.radius);
    }
  }
}

export function createArenaGame(parent: HTMLElement, bridge: ArenaBridge): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    transparent: true,
    antialias: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: parent.clientWidth || 800,
      height: parent.clientHeight || 450,
    },
    scene: [new ArenaScene(bridge)],
    audio: {
      noAudio: true,
    },
  });
}
