import { GALAXIES, MISSIONS, type GalaxyId, type MissionId } from '../game/galaxies';
import { SHIPS } from '../game/config';
import type { GradeBand, InputMode, OpMode, TimerSetting } from '../math/types';

export type CallsignId = 'comet' | 'nova' | 'bolt' | 'spark' | 'orbit' | 'blaze';
export type CallsignLabel = 'Comet' | 'Nova' | 'Bolt' | 'Spark' | 'Orbit' | 'Blaze';
export type ShipId = 'interceptor' | 'cruiser' | 'comet' | 'carrier';

export interface CallsignPreset {
  id: CallsignId;
  label: CallsignLabel;
  icon: string;
  accentHex: string;
}

export const PRESET_CALLSIGNS: Record<CallsignId, CallsignPreset> = {
  comet: { id: 'comet', label: 'Comet', icon: '🚀', accentHex: '#22D3EE' },
  nova: { id: 'nova', label: 'Nova', icon: '🌟', accentHex: '#FACC15' },
  bolt: { id: 'bolt', label: 'Bolt', icon: '⚡', accentHex: '#A78BFA' },
  spark: { id: 'spark', label: 'Spark', icon: '✨', accentHex: '#34D399' },
  orbit: { id: 'orbit', label: 'Orbit', icon: '🪐', accentHex: '#38BDF8' },
  blaze: { id: 'blaze', label: 'Blaze', icon: '🔥', accentHex: '#FB7185' },
};

export const CALLSIGN_LABELS: Record<CallsignId, CallsignLabel> = {
  comet: 'Comet',
  nova: 'Nova',
  bolt: 'Bolt',
  spark: 'Spark',
  orbit: 'Orbit',
  blaze: 'Blaze',
};

export const CALLSIGN_ORDER: readonly CallsignId[] = [
  'comet',
  'nova',
  'bolt',
  'spark',
  'orbit',
  'blaze',
];

export const MAX_LOCAL_PROFILES = 3;

export interface FactStat {
  attempts: number;
  correct: number;
  totalTimeMs: number;
  streak: number;
}

export interface GameSettings {
  grade: GradeBand;
  timerSec: TimerSetting;
  opMode: OpMode;
  inputMode: InputMode;
  sfxMuted: boolean;
  voiceReadAloud: boolean;
  screenShake: boolean;
}

export interface ProfileSave {
  id: CallsignId;
  callsign: CallsignLabel;
  avatarIcon: string;
  selectedShip: ShipId;
  selectedMissionId: MissionId;
  unlockedShips: ShipId[];
  unlockedGalaxies: GalaxyId[];
  completedMissions: MissionId[];
  missionStars: Partial<Record<MissionId, 1 | 2 | 3>>;
  starShards: number;
  runsCompleted: number;
  bestWave: number;
  settings: GameSettings;
  factStats: Record<string, FactStat>;
}

export interface SaveData {
  version: 1;
  activeProfileId: CallsignId;
  rosterIds: CallsignId[];
  settings: GameSettings;
  profiles: Record<CallsignId, ProfileSave>;
}

export const STORAGE_KEY = 'math-survivors:v1:save';
export const MAX_FACT_STATS = 200;

const FACT_KEY_RE = /^(add|sub|mult|div|count|bond):[0-9+?x/=-]{1,24}$/;

let memoryFallback: SaveData | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const rounded = Math.floor(value);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

export function createDefaultSettings(grade: GradeBand = '1'): GameSettings {
  return {
    grade,
    timerSec: null,
    opMode: 'mixed',
    inputMode: 'tiles',
    sfxMuted: false,
    voiceReadAloud: false,
    screenShake: true,
  };
}

function defaultProfile(id: CallsignId, settings?: GameSettings): ProfileSave {
  const preset = PRESET_CALLSIGNS[id];
  return {
    id,
    callsign: preset.label,
    avatarIcon: preset.icon,
    selectedShip: 'interceptor',
    selectedMissionId: 'ab_1',
    unlockedShips: ['interceptor'],
    unlockedGalaxies: ['asteroid_belt'],
    completedMissions: [],
    missionStars: {},
    starShards: 0,
    runsCompleted: 0,
    bestWave: 0,
    settings: settings ? { ...settings } : createDefaultSettings('1'),
    factStats: {},
  };
}

export function createDefaultSave(): SaveData {
  const baseSettings = createDefaultSettings('1');
  return {
    version: 1,
    activeProfileId: 'comet',
    rosterIds: ['comet', 'nova'],
    settings: { ...baseSettings },
    profiles: {
      comet: defaultProfile('comet', baseSettings),
      nova: defaultProfile('nova', createDefaultSettings('K')),
      bolt: defaultProfile('bolt', baseSettings),
      spark: defaultProfile('spark', baseSettings),
      orbit: defaultProfile('orbit', baseSettings),
      blaze: defaultProfile('blaze', baseSettings),
    },
  };
}

function sanitizeGrade(value: unknown): GradeBand {
  switch (value) {
    case 'K':
    case '1':
    case '2':
    case '3':
      return value;
    default:
      return '1';
  }
}

function sanitizeTimer(value: unknown): TimerSetting {
  switch (value) {
    case null:
    case 15:
    case 10:
    case 7:
    case 5:
      return value;
    default:
      return null;
  }
}

function sanitizeOpMode(value: unknown): OpMode {
  switch (value) {
    case 'add':
    case 'sub':
    case 'mult':
    case 'mixed':
      return value;
    default:
      return 'mixed';
  }
}

function sanitizeInputMode(value: unknown): InputMode {
  return value === 'numpad' ? 'numpad' : 'tiles';
}

function sanitizeCallsignId(value: unknown): CallsignId {
  switch (value) {
    case 'comet':
    case 'nova':
    case 'bolt':
    case 'spark':
    case 'orbit':
    case 'blaze':
      return value;
    default:
      return 'comet';
  }
}

function sanitizeShipId(value: unknown): ShipId {
  switch (value) {
    case 'interceptor':
    case 'cruiser':
    case 'comet':
    case 'carrier':
      return value;
    default:
      return 'interceptor';
  }
}

function sanitizeGalaxyId(value: unknown): GalaxyId | null {
  switch (value) {
    case 'asteroid_belt':
    case 'neon_nebula':
    case 'crystal_moons':
      return value;
    default:
      return null;
  }
}

function sanitizeMissionId(value: unknown): MissionId | null {
  switch (value) {
    case 'ab_1':
    case 'ab_2':
    case 'ab_3':
    case 'nn_1':
    case 'nn_2':
    case 'nn_3':
    case 'cm_1':
    case 'cm_2':
    case 'cm_3':
      return value;
    default:
      return null;
  }
}

function sanitizeSettings(raw: unknown, fallback: GameSettings): GameSettings {
  if (!isRecord(raw)) return { ...fallback };
  return {
    grade: raw.grade !== undefined ? sanitizeGrade(raw.grade) : fallback.grade,
    timerSec: raw.timerSec !== undefined ? sanitizeTimer(raw.timerSec) : fallback.timerSec,
    opMode: raw.opMode !== undefined ? sanitizeOpMode(raw.opMode) : fallback.opMode,
    inputMode: raw.inputMode !== undefined ? sanitizeInputMode(raw.inputMode) : fallback.inputMode,
    sfxMuted: raw.sfxMuted !== undefined ? raw.sfxMuted === true : fallback.sfxMuted,
    voiceReadAloud:
      raw.voiceReadAloud !== undefined ? raw.voiceReadAloud === true : fallback.voiceReadAloud,
    screenShake: raw.screenShake !== undefined ? raw.screenShake !== false : fallback.screenShake,
  };
}

function sanitizeFactStats(raw: unknown): Record<string, FactStat> {
  const out: Record<string, FactStat> = {};
  if (!isRecord(raw)) return out;
  const keys = Object.keys(raw);
  let count = 0;
  for (let i = 0; i < keys.length && count < MAX_FACT_STATS; i += 1) {
    const key = keys[i];
    if (!FACT_KEY_RE.test(key)) continue;
    const entry = raw[key];
    if (!isRecord(entry)) continue;
    const attempts = clampInt(entry.attempts, 0, 100000, 0);
    if (attempts <= 0) continue;
    const correct = clampInt(entry.correct, 0, attempts, 0);
    const totalTimeMs = clampInt(entry.totalTimeMs, 0, 1000000000, 0);
    const streak = clampInt(entry.streak, 0, 10000, 0);
    out[key] = { attempts, correct, totalTimeMs, streak };
    count += 1;
  }
  return out;
}

function sanitizeUnlockedShips(raw: unknown, selectedShip: ShipId): ShipId[] {
  const out: ShipId[] = ['interceptor'];
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i += 1) {
      const id = sanitizeShipId(raw[i]);
      if (out.indexOf(id) === -1) out.push(id);
    }
  } else if (selectedShip === 'cruiser') {
    // Phase 1 backward-compatible migration: preserve unlocked Tank Cruiser
    out.push('cruiser');
  }
  return out;
}

function sanitizeUnlockedGalaxies(raw: unknown): GalaxyId[] {
  const out: GalaxyId[] = ['asteroid_belt'];
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i += 1) {
      const g = sanitizeGalaxyId(raw[i]);
      if (g && out.indexOf(g) === -1) out.push(g);
    }
  }
  return out;
}

function sanitizeCompletedMissions(raw: unknown): MissionId[] {
  const out: MissionId[] = [];
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i += 1) {
      const m = sanitizeMissionId(raw[i]);
      if (m && out.indexOf(m) === -1) out.push(m);
    }
  }
  return out;
}

function sanitizeMissionStars(raw: unknown): Partial<Record<MissionId, 1 | 2 | 3>> {
  const out: Partial<Record<MissionId, 1 | 2 | 3>> = {};
  if (!isRecord(raw)) return out;
  const keys = Object.keys(raw);
  for (let i = 0; i < keys.length; i += 1) {
    const m = sanitizeMissionId(keys[i]);
    if (!m) continue;
    const stars = clampInt(raw[keys[i]], 1, 3, 0);
    if (stars >= 1 && stars <= 3) {
      out[m] = stars as 1 | 2 | 3;
    }
  }
  return out;
}

function sanitizeProfile(
  id: CallsignId,
  raw: unknown,
  fallbackSettings: GameSettings,
): ProfileSave {
  const base = defaultProfile(id, fallbackSettings);
  if (!isRecord(raw)) return base;

  const rawSelectedShip = sanitizeShipId(raw.selectedShip);
  const unlockedShips = sanitizeUnlockedShips(raw.unlockedShips, rawSelectedShip);
  const selectedShip = unlockedShips.indexOf(rawSelectedShip) !== -1 ? rawSelectedShip : 'interceptor';

  const unlockedGalaxies = sanitizeUnlockedGalaxies(raw.unlockedGalaxies);
  const completedMissions = sanitizeCompletedMissions(raw.completedMissions);
  const missionStars = sanitizeMissionStars(raw.missionStars);

  const rawMission = sanitizeMissionId(raw.selectedMissionId);
  const selectedMissionId: MissionId =
    rawMission && unlockedGalaxies.indexOf(MISSIONS[rawMission].galaxyId) !== -1
      ? rawMission
      : 'ab_1';

  const settings = isRecord(raw.settings)
    ? sanitizeSettings(raw.settings, fallbackSettings)
    : { ...fallbackSettings };

  return {
    id,
    callsign: PRESET_CALLSIGNS[id].label,
    avatarIcon: PRESET_CALLSIGNS[id].icon,
    selectedShip,
    selectedMissionId,
    unlockedShips,
    unlockedGalaxies,
    completedMissions,
    missionStars,
    starShards: clampInt(raw.starShards, 0, 9999999, 0),
    runsCompleted: clampInt(raw.runsCompleted, 0, 999999, 0),
    bestWave: clampInt(raw.bestWave, 0, 10, 0),
    settings,
    factStats: sanitizeFactStats(raw.factStats),
  };
}

function sanitizeRosterIds(raw: unknown, activeId: CallsignId): CallsignId[] {
  const out: CallsignId[] = [];
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length && out.length < MAX_LOCAL_PROFILES; i += 1) {
      const candidate = raw[i];
      if (
        typeof candidate === 'string' &&
        Object.prototype.hasOwnProperty.call(PRESET_CALLSIGNS, candidate)
      ) {
        const cid = candidate as CallsignId;
        if (out.indexOf(cid) === -1) out.push(cid);
      }
    }
  }
  if (out.length === 0) {
    out.push('comet', 'nova');
  }
  if (out.indexOf(activeId) === -1) {
    if (out.length >= MAX_LOCAL_PROFILES) {
      out[out.length - 1] = activeId;
    } else {
      out.push(activeId);
    }
  }
  return out;
}

export function sanitizeSaveData(raw: unknown): SaveData {
  const defaults = createDefaultSave();
  if (!isRecord(raw)) return defaults;

  const rootSettings = sanitizeSettings(raw.settings, defaults.settings);
  const rawProfiles = isRecord(raw.profiles) ? raw.profiles : {};
  const activeProfileId = sanitizeCallsignId(raw.activeProfileId);
  const rosterIds = sanitizeRosterIds(raw.rosterIds, activeProfileId);

  const profiles: Record<CallsignId, ProfileSave> = {
    comet: sanitizeProfile('comet', rawProfiles.comet, rootSettings),
    nova: sanitizeProfile('nova', rawProfiles.nova, rootSettings),
    bolt: sanitizeProfile('bolt', rawProfiles.bolt, rootSettings),
    spark: sanitizeProfile('spark', rawProfiles.spark, rootSettings),
    orbit: sanitizeProfile('orbit', rawProfiles.orbit, rootSettings),
    blaze: sanitizeProfile('blaze', rawProfiles.blaze, rootSettings),
  };

  return {
    version: 1,
    activeProfileId,
    rosterIds,
    settings: { ...profiles[activeProfileId].settings },
    profiles,
  };
}

export function loadSaveData(): SaveData {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = sanitizeSaveData(JSON.parse(raw));
        memoryFallback = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall back to in-memory copy when storage is unavailable or corrupt.
  }
  if (memoryFallback) return sanitizeSaveData(memoryFallback);
  const created = createDefaultSave();
  memoryFallback = created;
  return created;
}

export function persistSaveData(data: SaveData): SaveData {
  const clean = sanitizeSaveData(data);
  memoryFallback = clean;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore private browsing / quota errors; in-memory fallback remains intact.
  }
  return clean;
}

export function unlockShip(data: SaveData, shipId: ShipId): SaveData {
  const pid = data.activeProfileId;
  const profile = data.profiles[pid];
  const cfg = SHIPS[shipId];
  if (!cfg) return data;
  if (profile.unlockedShips.indexOf(shipId) !== -1) {
    return {
      ...data,
      profiles: {
        ...data.profiles,
        [pid]: { ...profile, selectedShip: shipId },
      },
    };
  }
  if (profile.starShards < cfg.unlockCost) return data;
  return {
    ...data,
    profiles: {
      ...data.profiles,
      [pid]: {
        ...profile,
        starShards: profile.starShards - cfg.unlockCost,
        unlockedShips: [...profile.unlockedShips, shipId],
        selectedShip: shipId,
      },
    },
  };
}

export function unlockGalaxy(data: SaveData, galaxyId: GalaxyId): SaveData {
  const pid = data.activeProfileId;
  const profile = data.profiles[pid];
  const cfg = GALAXIES[galaxyId];
  if (!cfg) return data;
  if (profile.unlockedGalaxies.indexOf(galaxyId) !== -1) return data;
  if (profile.starShards < cfg.unlockCost) return data;
  return {
    ...data,
    profiles: {
      ...data.profiles,
      [pid]: {
        ...profile,
        starShards: profile.starShards - cfg.unlockCost,
        unlockedGalaxies: [...profile.unlockedGalaxies, galaxyId],
        selectedMissionId: cfg.missions[0].id,
      },
    },
  };
}

export function addRosterProfile(
  data: SaveData,
  callsignId: CallsignId,
  grade: GradeBand,
): SaveData {
  if (data.rosterIds.indexOf(callsignId) !== -1) {
    return {
      ...data,
      activeProfileId: callsignId,
      settings: { ...data.profiles[callsignId].settings },
    };
  }
  if (data.rosterIds.length >= MAX_LOCAL_PROFILES) return data;
  const existing = data.profiles[callsignId];
  const updatedProfile: ProfileSave = {
    ...existing,
    settings: { ...existing.settings, grade },
  };
  return {
    ...data,
    activeProfileId: callsignId,
    rosterIds: [...data.rosterIds, callsignId],
    settings: { ...updatedProfile.settings },
    profiles: {
      ...data.profiles,
      [callsignId]: updatedProfile,
    },
  };
}

export function recordFactAttempt(
  data: SaveData,
  factKey: string,
  correct: boolean,
  elapsedMs: number,
): SaveData {
  if (!FACT_KEY_RE.test(factKey)) return data;
  const profileId = data.activeProfileId;
  const profile = data.profiles[profileId];
  const nextStats: Record<string, FactStat> = { ...profile.factStats };

  const existing = nextStats[factKey];
  const boundedMs = clampInt(elapsedMs, 0, 60000, 0);

  if (existing) {
    nextStats[factKey] = {
      attempts: existing.attempts + 1,
      correct: existing.correct + (correct ? 1 : 0),
      totalTimeMs: existing.totalTimeMs + boundedMs,
      streak: correct ? existing.streak + 1 : 0,
    };
  } else {
    const keys = Object.keys(nextStats);
    if (keys.length >= MAX_FACT_STATS) {
      delete nextStats[keys[0]];
    }
    nextStats[factKey] = {
      attempts: 1,
      correct: correct ? 1 : 0,
      totalTimeMs: boundedMs,
      streak: correct ? 1 : 0,
    };
  }

  return {
    ...data,
    profiles: {
      ...data.profiles,
      [profileId]: {
        ...profile,
        factStats: nextStats,
      },
    },
  };
}

export function resetProfileProgress(data: SaveData, profileId: CallsignId): SaveData {
  const currentSettings = data.profiles[profileId].settings;
  return {
    ...data,
    profiles: {
      ...data.profiles,
      [profileId]: defaultProfile(profileId, currentSettings),
    },
  };
}
