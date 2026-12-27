import type { ShipId } from '../storage/storage';
import { PACING, SHIPS, type UpgradeId } from './config';
import { getMissionConfig, type GalaxyId, type MissionId } from './galaxies';
import { createInitialLoadout, type UpgradeOption, type WeaponLoadout } from './upgrades';

export type GamePhase = 'TITLE' | 'PLAYING' | 'UPGRADE_PICK' | 'VICTORY' | 'DEFEAT';

export interface ArenaSnapshot {
  phase: GamePhase;
  shipId: ShipId;
  galaxyId: GalaxyId;
  missionId: MissionId;
  missionName: string;
  bossName: string;
  bossIntroBanner: { name: string; subtitle: string; nonce: number } | null;
  wave: number;
  maxWaves: number;
  shields: number;
  maxShields: number;
  overdriveActive: boolean;
  overdriveRemainingSec: number;
  overdriveFlashNonce: number;
  lastBonusWasFast: boolean;
  xp: number;
  xpToNextLevel: number;
  level: number;
  streak: number;
  bossHpRatio: number | null;
  pendingUpgradeChoices: UpgradeOption[] | null;
  evolutionBanner: { name: string; nonce: number } | null;
  starShardsEarned: number;
  enemiesDefeated: number;
  weapons: WeaponLoadout;
  paused: boolean;
}

export interface SceneCommandHandlers {
  startRun(shipId: ShipId, missionId: MissionId, screenShake: boolean): void;
  onMathCorrect(isFastBonus: boolean): void;
  onMathWrong(): void;
  applyUpgrade(upgradeId: UpgradeId): void;
  setPaused(paused: boolean): void;
  setScreenShake(enabled: boolean): void;
  returnToTitle(): void;
}

type SnapshotListener = (snapshot: ArenaSnapshot) => void;

export function createInitialSnapshot(
  shipId: ShipId = 'interceptor',
  missionId: MissionId = 'ab_1',
): ArenaSnapshot {
  const ship = SHIPS[shipId];
  const mission = getMissionConfig(missionId);
  return {
    phase: 'TITLE',
    shipId,
    galaxyId: mission.galaxyId,
    missionId: mission.id,
    missionName: mission.name,
    bossName: mission.boss.name,
    bossIntroBanner: null,
    wave: 1,
    maxWaves: mission.waves,
    shields: ship.maxShields,
    maxShields: ship.maxShields,
    overdriveActive: false,
    overdriveRemainingSec: 0,
    overdriveFlashNonce: 0,
    lastBonusWasFast: false,
    xp: 0,
    xpToNextLevel: PACING.BASE_XP_TO_LEVEL,
    level: 1,
    streak: 0,
    bossHpRatio: null,
    pendingUpgradeChoices: null,
    evolutionBanner: null,
    starShardsEarned: 0,
    enemiesDefeated: 0,
    weapons: createInitialLoadout(shipId),
    paused: false,
  };
}

export class ArenaBridge {
  private snapshot: ArenaSnapshot = createInitialSnapshot('interceptor', 'ab_1');
  private readonly listeners = new Set<SnapshotListener>();
  private sceneHandlers: SceneCommandHandlers | null = null;
  private pendingStart: { shipId: ShipId; missionId: MissionId; screenShake: boolean } | null = null;

  getSnapshot(): ArenaSnapshot {
    return this.snapshot;
  }

  subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emitSnapshot(next: ArenaSnapshot): void {
    this.snapshot = next;
    this.listeners.forEach((fn) => fn(next));
  }

  bindScene(handlers: SceneCommandHandlers): void {
    this.sceneHandlers = handlers;
    if (this.pendingStart) {
      const pending = this.pendingStart;
      this.pendingStart = null;
      handlers.startRun(pending.shipId, pending.missionId, pending.screenShake);
    }
  }

  unbindScene(): void {
    this.sceneHandlers = null;
  }

  startRun(shipId: ShipId, missionId: MissionId = 'ab_1', screenShake = true): void {
    if (this.sceneHandlers) {
      this.sceneHandlers.startRun(shipId, missionId, screenShake);
    } else {
      this.pendingStart = { shipId, missionId, screenShake };
    }
  }

  onMathCorrect(isFastBonus: boolean): void {
    if (this.sceneHandlers) this.sceneHandlers.onMathCorrect(isFastBonus);
  }

  onMathWrong(): void {
    if (this.sceneHandlers) this.sceneHandlers.onMathWrong();
  }

  applyUpgrade(upgradeId: UpgradeId): void {
    if (this.sceneHandlers) this.sceneHandlers.applyUpgrade(upgradeId);
  }

  setPaused(paused: boolean): void {
    if (this.sceneHandlers) this.sceneHandlers.setPaused(paused);
  }

  setScreenShake(enabled: boolean): void {
    if (this.sceneHandlers) this.sceneHandlers.setScreenShake(enabled);
  }

  returnToTitle(): void {
    if (this.sceneHandlers) {
      this.sceneHandlers.returnToTitle();
    } else {
      this.emitSnapshot(createInitialSnapshot(this.snapshot.shipId, this.snapshot.missionId));
    }
  }
}
