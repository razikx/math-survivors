import type { ShipId } from '../storage/storage';

export type UpgradeId = 'plasma' | 'missiles' | 'drones' | 'lightning' | 'nova' | 'support';
export type EnemyKind = 'drone' | 'asteroid' | 'shooter' | 'boss';

export interface ShipConfig {
  id: ShipId;
  name: string;
  tagline: string;
  badgeText: string;
  maxShields: number;
  speedMultiplier: number;
  auraMultiplier: number;
  starterWeapon: UpgradeId;
  primaryColor: number;
  accentColor: number;
}

export const SHIPS: Record<ShipId, ShipConfig> = {
  interceptor: {
    id: 'interceptor',
    name: 'Starter Interceptor',
    tagline: 'Fast Lasers',
    badgeText: '⚡ Fast Lasers',
    maxShields: 4,
    speedMultiplier: 1.15,
    auraMultiplier: 1.0,
    starterWeapon: 'plasma',
    primaryColor: 0x22d3ee,
    accentColor: 0xfacc15,
  },
  cruiser: {
    id: 'cruiser',
    name: 'Tank Cruiser',
    tagline: 'Wide Aura',
    badgeText: '🌀 Wide Aura',
    maxShields: 5,
    speedMultiplier: 0.96,
    auraMultiplier: 1.3,
    starterWeapon: 'drones',
    primaryColor: 0xa78bfa,
    accentColor: 0xfacc15,
  },
};

export const PACING = {
  MAX_WAVES: 10,
  WAVE_DURATION_SEC: 18,
  OVERDRIVE_DURATION_MS: 10000,
  OVERDRIVE_FLASH_MS: 500,
  LOCKOUT_MS: 800,
  REVEAL_MS: 1500,
  BASE_SOLVE_XP: 30,
  FAST_BONUS_MULTIPLIER: 2,
  BASE_XP_TO_LEVEL: 95,
  XP_LEVEL_GROWTH: 35,
  CALM_SPAWN_SCALE: 0.45,
  OVERDRIVE_FIRE_SCALE: 2.4,
  BASE_MAGNET_RADIUS: 115,
  OVERDRIVE_MAGNET_SPEED: 420,
} as const;

export const POOL_CAPS = {
  PLAYER_BOLTS: 120,
  ENEMY_BOLTS: 80,
  ENEMIES: 90,
  XP_GEMS: 120,
  PARTICLES: 100,
} as const;
