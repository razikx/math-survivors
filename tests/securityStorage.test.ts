import { describe, expect, it } from 'vitest';
import { generateParentalChallenge } from '../src/math/parentalGate';
import { parseClassroomParams } from '../src/math/urlParams';
import { computeMasterySnapshot } from '../src/storage/mastery';
import {
  createDefaultSave,
  MAX_FACT_STATS,
  recordFactAttempt,
  sanitizeSaveData,
} from '../src/storage/storage';

describe('Classroom URL Param Sanitization', () => {
  it('accepts strictly whitelisted grade, timer, and mode values', () => {
    expect(parseClassroomParams('?grade=k&timer=off&mode=addition')).toEqual({
      grade: 'K',
      timerSec: null,
      opMode: 'add',
    });
    expect(parseClassroomParams('?grade=3&timer=10&mode=mult')).toEqual({
      grade: '3',
      timerSec: 10,
      opMode: 'mult',
    });
  });

  it('silently drops invalid, XSS, and prototype-pollution payloads', () => {
    const malicious =
      '?grade=<script>alert(1)</script>&timer=999&mode=__proto__&constructor=bad';
    expect(parseClassroomParams(malicious)).toEqual({});
  });
});

describe('Adult Parental Gate', () => {
  it('generates [12..19] x [3..7] challenges and never leaks expected answer as a property', () => {
    const challenge = generateParentalChallenge(() => 0.5);
    expect(challenge.prompt).toMatch(/^(1[2-9])\s×\s[3-7]\s=\s\?$/);
    expect(challenge.holdMs).toBe(1500);

    // Ensure expected answer is not leaked in enumerable properties
    const serialized = JSON.stringify(challenge);
    expect(serialized).not.toContain('expected');
    expect(serialized).not.toContain('answer');

    const match = challenge.prompt.match(/(\d+)\s×\s(\d+)/);
    expect(match).not.toBeNull();
    const expected = Number(match![1]) * Number(match![2]);
    expect(challenge.verify(expected)).toBe(true);
    expect(challenge.verify(String(expected))).toBe(true);
    expect(challenge.verify(expected + 1)).toBe(false);
    expect(challenge.verify('')).toBe(false);
  });
});

describe('Zero-PII Storage Sanitization & Mastery Snapshot', () => {
  it('sanitizes corrupt save data, strips prototype keys, and enforces preset callsigns', () => {
    const raw = JSON.parse(
      JSON.stringify({
        version: 99,
        activeProfileId: 'hacked',
        settings: {
          grade: '99',
          timerSec: 42,
          opMode: 'eval',
          inputMode: 'keyboard',
          sfxMuted: 'yes',
          voiceReadAloud: true,
          screenShake: false,
        },
        profiles: {
          comet: {
            callsign: 'Real Child Name',
            selectedShip: 'cruiser',
            starShards: -50,
            bestWave: 999,
            factStats: {
              'add:3+4': { attempts: 4, correct: 10, totalTimeMs: 8000, streak: 2 },
              'bad<script>': { attempts: 5, correct: 5, totalTimeMs: 1000, streak: 5 },
            },
          },
        },
      }),
    );

    const clean = sanitizeSaveData(raw);
    expect(clean.activeProfileId).toBe('comet');
    expect(clean.settings.grade).toBe('1');
    expect(clean.settings.timerSec).toBeNull();
    expect(clean.settings.opMode).toBe('mixed');
    expect(clean.settings.inputMode).toBe('tiles');
    expect(clean.settings.voiceReadAloud).toBe(true);
    expect(clean.settings.screenShake).toBe(false);

    // Preset callsign enforced, values clamped, invalid fact key stripped
    expect(clean.profiles.comet.callsign).toBe('Comet');
    expect(clean.profiles.comet.selectedShip).toBe('cruiser');
    expect(clean.profiles.comet.starShards).toBe(0);
    expect(clean.profiles.comet.bestWave).toBe(10);
    expect(clean.profiles.comet.factStats['add:3+4']?.correct).toBe(4);
    expect(clean.profiles.comet.factStats['bad<script>']).toBeUndefined();
  });

  it('caps factStats at MAX_FACT_STATS and computes Mastery Snapshot accurately', () => {
    let save = createDefaultSave();
    for (let i = 1; i <= MAX_FACT_STATS + 15; i += 1) {
      save = recordFactAttempt(save, 'add:' + i + '+1', i % 2 === 0, 2000);
    }
    expect(Object.keys(save.profiles.comet.factStats).length).toBeLessThanOrEqual(MAX_FACT_STATS);

    const stats = {
      'add:6+4': { attempts: 4, correct: 4, totalTimeMs: 8000, streak: 4 },
      'add:7+8': { attempts: 4, correct: 1, totalTimeMs: 16000, streak: 0 },
      'mult:3x4': { attempts: 2, correct: 2, totalTimeMs: 4000, streak: 2 },
    };
    const snap = computeMasterySnapshot(stats);
    expect(snap.totalAttempts).toBe(10);
    expect(snap.overallAccuracyPct).toBe(70);
    expect(snap.avgResponseMs).toBe(2800);
    expect(snap.topMastered[0]?.factKey).toBe('add:6+4');
    expect(snap.topMastered[0]?.label).toBe('6 + 4 = 10');
    expect(snap.needsPractice[0]?.factKey).toBe('add:7+8');
    expect(snap.needsPractice[0]?.label).toBe('7 + 8 = 15');
  });
it('persists all 6 factKey formats through recordFactAttempt and sanitizeSaveData', () => {
    const keys = ['add:3+4', 'sub:10-4', 'mult:6x7', 'div:24/6', 'count:5', 'bond:7+?=10'];
    let save = createDefaultSave();
    for (const k of keys) save = recordFactAttempt(save, k, true, 1500);
    const reloaded = sanitizeSaveData(JSON.parse(JSON.stringify(save)));
    for (const k of keys) {
      expect(save.profiles.comet.factStats[k]?.attempts).toBe(1);
      expect(reloaded.profiles.comet.factStats[k]?.attempts).toBe(1);
    }
  });

  it('rejects prototype keys in rosterIds and keeps only whitelisted preset callsigns', () => {
    const clean = sanitizeSaveData({
      version: 1,
      activeProfileId: 'comet',
      rosterIds: ['__proto__', 'constructor', 'toString', 'comet'],
      profiles: {},
    });
    expect(clean.rosterIds).toEqual(['comet']);
  });
});
