import type { GradeBand, InputMode, OpMode, TimerSetting } from '../math/types';

export type CallsignId = 'comet' | 'nova' | 'bolt';
export type ShipId = 'interceptor' | 'cruiser';

export interface FactStat {
  attempts: number;
  correct: number;
  totalTimeMs: number;
  streak: number;
}

export interface ProfileSave {
  id: CallsignId;
  callsign: 'Comet' | 'Nova' | 'Bolt';
  selectedShip: ShipId;
  starShards: number;
  runsCompleted: number;
  bestWave: number;
  factStats: Record<string, FactStat>;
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

export interface SaveData {
  version: 1;
  activeProfileId: CallsignId;
  settings: GameSettings;
  profiles: Record<CallsignId, ProfileSave>;
}

export const STORAGE_KEY = 'math-survivors:v1:save';
export const MAX_FACT_STATS = 200;

export const CALLSIGN_LABELS: Record<CallsignId, 'Comet' | 'Nova' | 'Bolt'> = {
  comet: 'Comet',
  nova: 'Nova',
  bolt: 'Bolt',
};

export const CALLSIGN_ORDER: readonly CallsignId[] = ['comet', 'nova', 'bolt'];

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

function defaultProfile(id: CallsignId): ProfileSave {
  return {
    id,
    callsign: CALLSIGN_LABELS[id],
    selectedShip: 'interceptor',
    starShards: 0,
    runsCompleted: 0,
    bestWave: 0,
    factStats: {},
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    activeProfileId: 'comet',
    settings: {
      grade: '1',
      timerSec: null,
      opMode: 'mixed',
      inputMode: 'tiles',
      sfxMuted: false,
      voiceReadAloud: false,
      screenShake: true,
    },
    profiles: {
      comet: defaultProfile('comet'),
      nova: defaultProfile('nova'),
      bolt: defaultProfile('bolt'),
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
      return value;
    default:
      return 'comet';
  }
}

function sanitizeShipId(value: unknown): ShipId {
  return value === 'cruiser' ? 'cruiser' : 'interceptor';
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

function sanitizeProfile(id: CallsignId, raw: unknown): ProfileSave {
  const base = defaultProfile(id);
  if (!isRecord(raw)) return base;
  return {
    id,
    callsign: CALLSIGN_LABELS[id],
    selectedShip: sanitizeShipId(raw.selectedShip),
    starShards: clampInt(raw.starShards, 0, 9999999, 0),
    runsCompleted: clampInt(raw.runsCompleted, 0, 999999, 0),
    bestWave: clampInt(raw.bestWave, 0, 10, 0),
    factStats: sanitizeFactStats(raw.factStats),
  };
}

export function sanitizeSaveData(raw: unknown): SaveData {
  const defaults = createDefaultSave();
  if (!isRecord(raw)) return defaults;

  const rawSettings = isRecord(raw.settings) ? raw.settings : {};
  const rawProfiles = isRecord(raw.profiles) ? raw.profiles : {};

  return {
    version: 1,
    activeProfileId: sanitizeCallsignId(raw.activeProfileId),
    settings: {
      grade: sanitizeGrade(rawSettings.grade),
      timerSec: sanitizeTimer(rawSettings.timerSec),
      opMode: sanitizeOpMode(rawSettings.opMode),
      inputMode: sanitizeInputMode(rawSettings.inputMode),
      sfxMuted: rawSettings.sfxMuted === true,
      voiceReadAloud: rawSettings.voiceReadAloud === true,
      screenShake: rawSettings.screenShake !== false,
    },
    profiles: {
      comet: sanitizeProfile('comet', rawProfiles.comet),
      nova: sanitizeProfile('nova', rawProfiles.nova),
      bolt: sanitizeProfile('bolt', rawProfiles.bolt),
    },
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
  return {
    ...data,
    profiles: {
      ...data.profiles,
      [profileId]: defaultProfile(profileId),
    },
  };
}
