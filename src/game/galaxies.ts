export type GalaxyId = 'asteroid_belt' | 'neon_nebula' | 'crystal_moons';

export type MissionId =
  | 'ab_1' | 'ab_2' | 'ab_3'
  | 'nn_1' | 'nn_2' | 'nn_3'
  | 'cm_1' | 'cm_2' | 'cm_3';

export type BossPattern = 'radial_burst' | 'spiral_sweep' | 'prism_beams';

export interface BossConfig {
  name: string;
  subtitle: string;
  hp: number;
  pattern: BossPattern;
  primaryColor: number;
  accentColor: number;
  textureKey: string;
}

export interface MissionConfig {
  id: MissionId;
  galaxyId: GalaxyId;
  index: 1 | 2 | 3;
  code: string;
  name: string;
  waves: number;
  enemyHpScale: number;
  enemySpeedScale: number;
  spawnRateScale: number;
  shardReward: number;
  boss: BossConfig;
}

export interface GalaxyConfig {
  id: GalaxyId;
  name: string;
  icon: string;
  unlockCost: number;
  bgHex: number;
  starTint: number;
  nebulaTint: number;
  accentHex: string;
  missions: readonly MissionConfig[];
}

const ASTEROID_MISSIONS: readonly MissionConfig[] = [
  {
    id: 'ab_1',
    galaxyId: 'asteroid_belt',
    index: 1,
    code: '1-1',
    name: 'Outer Ring',
    waves: 6,
    enemyHpScale: 0.9,
    enemySpeedScale: 0.95,
    spawnRateScale: 0.95,
    shardReward: 30,
    boss: {
      name: 'Asteroid Dreadnought',
      subtitle: 'Magma Core Cruiser',
      hp: 360,
      pattern: 'radial_burst',
      primaryColor: 0xf59e0b,
      accentColor: 0xfb7185,
      textureKey: 'enemy-boss-asteroid',
    },
  },
  {
    id: 'ab_2',
    galaxyId: 'asteroid_belt',
    index: 2,
    code: '1-2',
    name: 'Cinder Drift',
    waves: 8,
    enemyHpScale: 1.0,
    enemySpeedScale: 1.0,
    spawnRateScale: 1.0,
    shardReward: 40,
    boss: {
      name: 'Asteroid Dreadnought',
      subtitle: 'Armored Rock Titan',
      hp: 440,
      pattern: 'radial_burst',
      primaryColor: 0xf59e0b,
      accentColor: 0xfb7185,
      textureKey: 'enemy-boss-asteroid',
    },
  },
  {
    id: 'ab_3',
    galaxyId: 'asteroid_belt',
    index: 3,
    code: '1-3',
    name: 'Meteor Citadel',
    waves: 10,
    enemyHpScale: 1.12,
    enemySpeedScale: 1.05,
    spawnRateScale: 1.06,
    shardReward: 55,
    boss: {
      name: 'Asteroid Dreadnought',
      subtitle: 'Belt Flagship',
      hp: 520,
      pattern: 'radial_burst',
      primaryColor: 0xf59e0b,
      accentColor: 0xfacc15,
      textureKey: 'enemy-boss-asteroid',
    },
  },
];

const NEBULA_MISSIONS: readonly MissionConfig[] = [
  {
    id: 'nn_1',
    galaxyId: 'neon_nebula',
    index: 1,
    code: '2-1',
    name: 'Violet Mist',
    waves: 8,
    enemyHpScale: 1.15,
    enemySpeedScale: 1.06,
    spawnRateScale: 1.05,
    shardReward: 45,
    boss: {
      name: 'Nebula Leviathan',
      subtitle: 'Plasma Spiral Seraph',
      hp: 540,
      pattern: 'spiral_sweep',
      primaryColor: 0xa78bfa,
      accentColor: 0x22d3ee,
      textureKey: 'enemy-boss-nebula',
    },
  },
  {
    id: 'nn_2',
    galaxyId: 'neon_nebula',
    index: 2,
    code: '2-2',
    name: 'Pulse Rift',
    waves: 9,
    enemyHpScale: 1.25,
    enemySpeedScale: 1.1,
    spawnRateScale: 1.1,
    shardReward: 55,
    boss: {
      name: 'Nebula Leviathan',
      subtitle: 'Twin Vortex Dread',
      hp: 620,
      pattern: 'spiral_sweep',
      primaryColor: 0xa78bfa,
      accentColor: 0xf472b6,
      textureKey: 'enemy-boss-nebula',
    },
  },
  {
    id: 'nn_3',
    galaxyId: 'neon_nebula',
    index: 3,
    code: '2-3',
    name: 'Starlight Spire',
    waves: 10,
    enemyHpScale: 1.35,
    enemySpeedScale: 1.14,
    spawnRateScale: 1.14,
    shardReward: 70,
    boss: {
      name: 'Nebula Leviathan',
      subtitle: 'Nebula Sovereign',
      hp: 700,
      pattern: 'spiral_sweep',
      primaryColor: 0xa78bfa,
      accentColor: 0xfacc15,
      textureKey: 'enemy-boss-nebula',
    },
  },
];

const CRYSTAL_MISSIONS: readonly MissionConfig[] = [
  {
    id: 'cm_1',
    galaxyId: 'crystal_moons',
    index: 1,
    code: '3-1',
    name: 'Frost Orbit',
    waves: 9,
    enemyHpScale: 1.35,
    enemySpeedScale: 1.12,
    spawnRateScale: 1.12,
    shardReward: 60,
    boss: {
      name: 'Prism Overlord',
      subtitle: 'Cryo Refraction Core',
      hp: 720,
      pattern: 'prism_beams',
      primaryColor: 0x22d3ee,
      accentColor: 0xc084fc,
      textureKey: 'enemy-boss-crystal',
    },
  },
  {
    id: 'cm_2',
    galaxyId: 'crystal_moons',
    index: 2,
    code: '3-2',
    name: 'Mirror Ridge',
    waves: 10,
    enemyHpScale: 1.45,
    enemySpeedScale: 1.16,
    spawnRateScale: 1.16,
    shardReward: 75,
    boss: {
      name: 'Prism Overlord',
      subtitle: 'Diamond Lattice',
      hp: 800,
      pattern: 'prism_beams',
      primaryColor: 0x22d3ee,
      accentColor: 0xf472b6,
      textureKey: 'enemy-boss-crystal',
    },
  },
  {
    id: 'cm_3',
    galaxyId: 'crystal_moons',
    index: 3,
    code: '3-3',
    name: 'Crown of Shards',
    waves: 10,
    enemyHpScale: 1.55,
    enemySpeedScale: 1.2,
    spawnRateScale: 1.2,
    shardReward: 100,
    boss: {
      name: 'Prism Overlord',
      subtitle: 'Grand Cosmic Prism',
      hp: 900,
      pattern: 'prism_beams',
      primaryColor: 0x22d3ee,
      accentColor: 0xfacc15,
      textureKey: 'enemy-boss-crystal',
    },
  },
];

export const GALAXIES: Record<GalaxyId, GalaxyConfig> = {
  asteroid_belt: {
    id: 'asteroid_belt',
    name: 'Asteroid Belt',
    icon: '☄️',
    unlockCost: 0,
    bgHex: 0x0b1120,
    starTint: 0xfef08a,
    nebulaTint: 0xf59e0b,
    accentHex: '#F59E0B',
    missions: ASTEROID_MISSIONS,
  },
  neon_nebula: {
    id: 'neon_nebula',
    name: 'Neon Nebula',
    icon: '🌌',
    unlockCost: 80,
    bgHex: 0x160d2e,
    starTint: 0x22d3ee,
    nebulaTint: 0xa78bfa,
    accentHex: '#A78BFA',
    missions: NEBULA_MISSIONS,
  },
  crystal_moons: {
    id: 'crystal_moons',
    name: 'Crystal Moons',
    icon: '💎',
    unlockCost: 180,
    bgHex: 0x0a1a2a,
    starTint: 0x67e8f9,
    nebulaTint: 0x38bdf8,
    accentHex: '#22D3EE',
    missions: CRYSTAL_MISSIONS,
  },
};

export const GALAXY_ORDER: readonly GalaxyId[] = [
  'asteroid_belt',
  'neon_nebula',
  'crystal_moons',
];

export const MISSION_ORDER: readonly MissionId[] = [
  'ab_1', 'ab_2', 'ab_3',
  'nn_1', 'nn_2', 'nn_3',
  'cm_1', 'cm_2', 'cm_3',
];

export const MISSIONS: Record<MissionId, MissionConfig> = {
  ab_1: ASTEROID_MISSIONS[0],
  ab_2: ASTEROID_MISSIONS[1],
  ab_3: ASTEROID_MISSIONS[2],
  nn_1: NEBULA_MISSIONS[0],
  nn_2: NEBULA_MISSIONS[1],
  nn_3: NEBULA_MISSIONS[2],
  cm_1: CRYSTAL_MISSIONS[0],
  cm_2: CRYSTAL_MISSIONS[1],
  cm_3: CRYSTAL_MISSIONS[2],
};

export function getMissionConfig(id: MissionId): MissionConfig {
  return MISSIONS[id] || MISSIONS.ab_1;
}

export function getGalaxyConfig(id: GalaxyId): GalaxyConfig {
  return GALAXIES[id] || GALAXIES.asteroid_belt;
}

export function getNextMissionId(id: MissionId): MissionId | null {
  const idx = MISSION_ORDER.indexOf(id);
  if (idx < 0 || idx + 1 >= MISSION_ORDER.length) return null;
  return MISSION_ORDER[idx + 1];
}

export function isMissionUnlocked(
  missionId: MissionId,
  unlockedGalaxies: readonly GalaxyId[],
  completedMissions: readonly MissionId[],
): boolean {
  const mission = MISSIONS[missionId];
  if (!mission) return false;
  if (unlockedGalaxies.indexOf(mission.galaxyId) === -1) return false;
  if (mission.index === 1) return true;
  const galaxy = GALAXIES[mission.galaxyId];
  const prevMission = galaxy.missions[mission.index - 2];
  return completedMissions.indexOf(prevMission.id) !== -1;
}
