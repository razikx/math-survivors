import { describe, expect, it } from 'vitest';
import { formatSpokenPrompt } from '../src/game/audio';
import { SHIPS } from '../src/game/config';
import {
  GALAXIES,
  GALAXY_ORDER,
  getNextMissionId,
  isMissionUnlocked,
  MISSION_ORDER,
  MISSIONS,
} from '../src/game/galaxies';
import {
  applyUpgradeToLoadout,
  createInitialLoadout,
  UPGRADE_CATALOG,
  UPGRADE_IDS,
} from '../src/game/upgrades';
import { parseClassroomParams } from '../src/math/urlParams';
import {
  addRosterProfile,
  CALLSIGN_ORDER,
  createDefaultSave,
  MAX_LOCAL_PROFILES,
  PRESET_CALLSIGNS,
  sanitizeSaveData,
  unlockGalaxy,
  unlockShip,
} from '../src/storage/storage';

describe('Phase 2 Galaxies, 9 Missions & 3 Bosses', () => {
  it('defines 3 galaxies, 9 missions, and 3 unique boss patterns', () => {
    expect(GALAXY_ORDER).toEqual(['asteroid_belt', 'neon_nebula', 'crystal_moons']);
    expect(MISSION_ORDER).toHaveLength(9);

    expect(GALAXIES.asteroid_belt.unlockCost).toBe(0);
    expect(GALAXIES.neon_nebula.unlockCost).toBe(80);
    expect(GALAXIES.crystal_moons.unlockCost).toBe(180);

    expect(MISSIONS.ab_1.boss.name).toBe('Asteroid Dreadnought');
    expect(MISSIONS.ab_1.boss.pattern).toBe('radial_burst');
    expect(MISSIONS.nn_1.boss.name).toBe('Nebula Leviathan');
    expect(MISSIONS.nn_1.boss.pattern).toBe('spiral_sweep');
    expect(MISSIONS.cm_1.boss.name).toBe('Prism Overlord');
    expect(MISSIONS.cm_1.boss.pattern).toBe('prism_beams');

    for (let i = 0; i < MISSION_ORDER.length; i += 1) {
      const m = MISSIONS[MISSION_ORDER[i]];
      expect(m.waves).toBeGreaterThanOrEqual(6);
      expect(m.shardReward).toBeGreaterThan(0);
      expect(m.boss.hp).toBeGreaterThan(0);
    }

    expect(getNextMissionId('ab_1')).toBe('ab_2');
    expect(getNextMissionId('ab_3')).toBe('nn_1');
    expect(getNextMissionId('cm_3')).toBeNull();
  });

  it('enforces sequential mission unlock progression within unlocked galaxies', () => {
    expect(isMissionUnlocked('ab_1', ['asteroid_belt'], [])).toBe(true);
    expect(isMissionUnlocked('ab_2', ['asteroid_belt'], [])).toBe(false);
    expect(isMissionUnlocked('ab_2', ['asteroid_belt'], ['ab_1'])).toBe(true);
    expect(isMissionUnlocked('nn_1', ['asteroid_belt'], ['ab_1', 'ab_2', 'ab_3'])).toBe(false);
    expect(isMissionUnlocked('nn_1', ['asteroid_belt', 'neon_nebula'], [])).toBe(true);
  });
});

describe('Phase 2 Nine Upgrades & Lv3 Evolutions', () => {
  it('evolves all 8 non-repeatable upgrades cleanly at Level 3', () => {
    expect(UPGRADE_IDS).toHaveLength(9);
    const expectedEvolutions: Record<string, string> = {
      plasma: 'Hyperion Beam',
      missiles: 'Meteor Barrage',
      drones: 'Starfire Swarm',
      lightning: 'Storm Conduit',
      nova: 'Supernova Ring',
      frost: 'Absolute Zero',
      magnet: 'Gravity Well',
      boss_beam: 'Solar Annihilator',
    };

    const keys = Object.keys(expectedEvolutions);
    for (let i = 0; i < keys.length; i += 1) {
      const id = keys[i] as keyof typeof UPGRADE_CATALOG;
      const loadout = createInitialLoadout('interceptor');
      loadout[id] = 2;
      const res = applyUpgradeToLoadout(loadout, id);
      expect(res.nextLoadout[id]).toBe(3);
      expect(res.evolvedName).toBe(expectedEvolutions[id]);
    }
  });
});

describe('Phase 2 Star Shard Unlocks, 3 Local Child Profiles & v1->v2 Migration', () => {
  it('deducts Star Shards atomically when unlocking ships and galaxies', () => {
    let save = createDefaultSave();
    save.profiles.comet.starShards = 50;

    // Insufficient shards -> unchanged
    const blockedShip = unlockShip(save, 'cruiser');
    expect(blockedShip.profiles.comet.unlockedShips).toEqual(['interceptor']);
    expect(blockedShip.profiles.comet.starShards).toBe(50);

    // Sufficient shards -> unlocks Tank Cruiser (60) and Neon Nebula (80)
    save.profiles.comet.starShards = 200;
    save = unlockShip(save, 'cruiser');
    expect(save.profiles.comet.unlockedShips).toContain('cruiser');
    expect(save.profiles.comet.selectedShip).toBe('cruiser');
    expect(save.profiles.comet.starShards).toBe(200 - SHIPS.cruiser.unlockCost);

    save = unlockGalaxy(save, 'neon_nebula');
    expect(save.profiles.comet.unlockedGalaxies).toContain('neon_nebula');
    expect(save.profiles.comet.selectedMissionId).toBe('nn_1');
    expect(save.profiles.comet.starShards).toBe(
      200 - SHIPS.cruiser.unlockCost - GALAXIES.neon_nebula.unlockCost,
    );
  });

  it('supports up to 3 local child profiles from 6 zero-PII presets', () => {
    expect(CALLSIGN_ORDER).toEqual(['comet', 'nova', 'bolt', 'spark', 'orbit', 'blaze']);
    expect(Object.keys(PRESET_CALLSIGNS)).toHaveLength(6);

    let save = createDefaultSave();
    expect(save.rosterIds).toEqual(['comet', 'nova']);

    save = addRosterProfile(save, 'blaze', '3');
    expect(save.rosterIds).toEqual(['comet', 'nova', 'blaze']);
    expect(save.activeProfileId).toBe('blaze');
    expect(save.profiles.blaze.settings.grade).toBe('3');

    // Cannot exceed MAX_LOCAL_PROFILES (3)
    const capped = addRosterProfile(save, 'spark', '2');
    expect(capped.rosterIds).toHaveLength(MAX_LOCAL_PROFILES);
    expect(capped.rosterIds).not.toContain('spark');
  });

  it('migrates Phase 1 saves in-place while preserving cruiser, shards, factStats, and settings', () => {
    const phase1Raw = {
      version: 1,
      activeProfileId: 'comet',
      settings: {
        grade: '2',
        timerSec: 10,
        opMode: 'mult',
        inputMode: 'numpad',
        sfxMuted: false,
        voiceReadAloud: true,
        screenShake: false,
      },
      profiles: {
        comet: {
          id: 'comet',
          callsign: 'Comet',
          selectedShip: 'cruiser',
          starShards: 145,
          runsCompleted: 3,
          bestWave: 10,
          factStats: {
            'mult:6x7': { attempts: 5, correct: 4, totalTimeMs: 12000, streak: 2 },
            'sub:10-4': { attempts: 3, correct: 3, totalTimeMs: 5000, streak: 3 },
          },
        },
      },
    };

    const migrated = sanitizeSaveData(phase1Raw);
    expect(migrated.version).toBe(1);
    expect(migrated.profiles.comet.selectedShip).toBe('cruiser');
    expect(migrated.profiles.comet.unlockedShips).toEqual(['interceptor', 'cruiser']);
    expect(migrated.profiles.comet.unlockedGalaxies).toEqual(['asteroid_belt']);
    expect(migrated.profiles.comet.starShards).toBe(145);
    expect(migrated.profiles.comet.settings.grade).toBe('2');
    expect(migrated.profiles.comet.settings.inputMode).toBe('numpad');
    expect(migrated.profiles.comet.settings.voiceReadAloud).toBe(true);
    expect(migrated.profiles.comet.factStats['mult:6x7']?.correct).toBe(4);
    expect(migrated.profiles.comet.factStats['sub:10-4']?.correct).toBe(3);
  });
});

describe('Phase 2 Classroom URL Input Param & Web Speech Prompt Formatting', () => {
  it('strictly whitelists ?input=numpad|tiles and rejects invalid or XSS values', () => {
    expect(parseClassroomParams('?input=numpad')).toEqual({ inputMode: 'numpad' });
    expect(parseClassroomParams('?input=TILES')).toEqual({ inputMode: 'tiles' });
    expect(parseClassroomParams('?grade=2&input=numpad&timer=10')).toEqual({
      grade: '2',
      inputMode: 'numpad',
      timerSec: 10,
    });
    expect(parseClassroomParams('?input=<script>alert(1)</script>')).toEqual({});
    expect(parseClassroomParams('?input=__proto__')).toEqual({});
  });

  it('formats symbolic math prompts into clear spoken English', () => {
    expect(formatSpokenPrompt('4 + 3 = ?')).toBe('What is 4 plus 3?');
    expect(formatSpokenPrompt('12 − 5 = ?')).toBe('What is 12 minus 5?');
    expect(formatSpokenPrompt('6 × 7 = ?')).toBe('What is 6 times 7?');
    expect(formatSpokenPrompt('24 ÷ 6 = ?')).toBe('What is 24 divided by 6?');
    expect(formatSpokenPrompt('4 + ? = 10')).toBe('4 plus what number equals 10?');
  });
});
