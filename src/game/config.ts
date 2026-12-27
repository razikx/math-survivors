import type { ShipId } from '../storage/storage';

export type UpgradeId =
  | 'plasma'
  | 'missiles'
  | 'drones'
  | 'lightning'
  | 'nova'
  | 'frost'
  | 'magnet'
  | 'shield'
  | 'boss_beam';

export type EnemyKind = 'drone' | 'asteroid' | 'shooter' | 'boss';

export interface ShipConfig {
  id: ShipId;
  name: string;
  tagline: string;
  badgeText: string;
  unlockCost: number;
  maxShields: number;
  speedMultiplier: number;
  fireRateMultiplier: number;
  auraMultiplier: number;
  beamWidthMultiplier: number;
  starterWeapon: UpgradeId;
  bonusStarterWeapon?: UpgradeId;
  primaryColor: number;
  accentColor: number;
  textureKey: string;
}

export const SHIPS: Record<ShipId, ShipConfig> = {
  interceptor: {
    id: 'interceptor',
    name: 'Starter Interceptor',
    tagline: 'Fast Lasers',
    badgeText: '⚡ Fast Lasers',
    unlockCost: 0,
    maxShields: 4,
    speedMultiplier: 1.15,
    fireRateMultiplier: 1.0,
    auraMultiplier: 1.0,
    beamWidthMultiplier: 1.0,
    starterWeapon: 'plasma',
    primaryColor: 0x22d3ee,
    accentColor: 0xfacc15,
    textureKey: 'ship-interceptor',
  },
  cruiser: {
    id: 'cruiser',
    name: 'Tank Cruiser',
    tagline: 'Wide Aura',
    badgeText: '🌀 Wide Aura',
    unlockCost: 60,
    maxShields: 5,
    speedMultiplier: 0.96,
    fireRateMultiplier: 1.0,
    auraMultiplier: 1.3,
    beamWidthMultiplier: 1.35,
    starterWeapon: 'plasma',
    primaryColor: 0xa78bfa,
    accentColor: 0xfacc15,
    textureKey: 'ship-cruiser',
  },
  comet: {
    id: 'comet',
    name: 'Speed Comet',
    tagline: 'Rapid Missiles',
    badgeText: '🎯 Rapid Missiles',
    unlockCost: 120,
    maxShields: 4,
    speedMultiplier: 1.32,
    fireRateMultiplier: 1.15,
    auraMultiplier: 1.0,
    beamWidthMultiplier: 1.0,
    starterWeapon: 'missiles',
    primaryColor: 0xfb923c,
    accentColor: 0xfef08a,
    textureKey: 'ship-comet',
  },
  carrier: {
    id: 'carrier',
    name: 'Mech Carrier',
    tagline: 'Drone Swarm',
    badgeText: '🤖 +1 Drone',
    unlockCost: 200,
    maxShields: 5,
    speedMultiplier: 0.95,
    fireRateMultiplier: 1.0,
    auraMultiplier: 1.1,
    beamWidthMultiplier: 1.0,
    starterWeapon: 'plasma',
    bonusStarterWeapon: 'drones',
    primaryColor: 0x34d399,
    accentColor: 0x38bdf8,
    textureKey: 'ship-carrier',
  },
};

export const SHIP_ORDER: readonly ShipId[] = ['interceptor', 'cruiser', 'comet', 'carrier'];

export const PACING = {
  MAX_WAVES: 10,
  WAVE_DURATION_SEC: 18,
  OVERDRIVE_DURATION_MS: 10000,
  OVERDRIVE_FLASH_MS: 500,
  LOCKOUT_MS: 800,
  REVEAL_MS: 1500,
  BASE_SOLVE_XP: 30,
  FAST_BONUS_MULTIPLIER: 2,
  BASE_XP_TO_LEVEL: 190,
  XP_LEVEL_GROWTH: 70,
  CALM_SPAWN_SCALE: 0.45,
  OVERDRIVE_FIRE_SCALE: 2.4,
  BASE_MAGNET_RADIUS: 115,
  OVERDRIVE_MAGNET_SPEED: 420,
} as const;

export const POOL_CAPS = {
  PLAYER_BOLTS: 120,
  ENEMY_BOLTS: 90,
  ENEMIES: 90,
  XP_GEMS: 120,
  PARTICLES: 120,
} as const;
