import { describe, expect, it } from 'vitest';
import { computeAutoPilotVelocity } from '../src/game/ai';
import { PACING, SHIP_ORDER, SHIPS } from '../src/game/config';
import { ObjectPool, type Poolable } from '../src/game/pools';
import {
  applyShieldDamage,
  calculateSolveReward,
  canAcceptMathInput,
  createAntiMashState,
  triggerWrongFeedback,
  xpThresholdForLevel,
} from '../src/game/rules';
import {
  applyUpgradeToLoadout,
  createInitialLoadout,
  rollUpgradeOptions,
  UPGRADE_IDS,
} from '../src/game/upgrades';

describe('Anti-Mash Lockout, Shields, Overdrive & Phase 2 XP Pacing', () => {
  it('enforces 800ms anti-mash lockout and 1500ms visual reveal on wrong answers', () => {
    const initial = createAntiMashState();
    expect(canAcceptMathInput(initial, 1000)).toBe(true);

    const locked = triggerWrongFeedback(1000);
    expect(locked.lockedUntilMs).toBe(1000 + PACING.LOCKOUT_MS);
    expect(locked.revealUntilMs).toBe(1000 + PACING.REVEAL_MS);
    expect(canAcceptMathInput(locked, 1500)).toBe(false);
    expect(canAcceptMathInput(locked, 1800)).toBe(false);
    expect(canAcceptMathInput(locked, 2499)).toBe(false);
    expect(canAcceptMathInput(locked, 2500)).toBe(true);
  });

  it('decrements shields cleanly and flags defeat only at 0', () => {
    const s1 = applyShieldDamage(3);
    expect(s1).toEqual({ nextShields: 2, defeated: false });

    const s2 = applyShieldDamage(1);
    expect(s2).toEqual({ nextShields: 0, defeated: true });

    const s3 = applyShieldDamage(0);
    expect(s3).toEqual({ nextShields: 0, defeated: true });
  });

  it('awards 10s Overdrive, 0.5s flash, and 2x Speed Bonus XP for fast solves', () => {
    const normal = calculateSolveReward(false);
    expect(normal.overdriveMs).toBe(10000);
    expect(normal.flashMs).toBe(500);
    expect(normal.xpGain).toBe(PACING.BASE_SOLVE_XP);
    expect(normal.speedBonus).toBe(false);

    const fast = calculateSolveReward(true);
    expect(fast.overdriveMs).toBe(10000);
    expect(fast.xpGain).toBe(PACING.BASE_SOLVE_XP * 2);
    expect(fast.speedBonus).toBe(true);
  });

  it('uses Phase 2 doubled XP thresholds (190 / 260 / 330) for 4-6 answer upgrade pacing', () => {
    expect(PACING.BASE_XP_TO_LEVEL).toBe(190);
    expect(PACING.XP_LEVEL_GROWTH).toBe(70);
    expect(xpThresholdForLevel(1)).toBe(190);
    expect(xpThresholdForLevel(2)).toBe(260);
    expect(xpThresholdForLevel(3)).toBe(330);
  });
});

describe('Upgrades, Lv3 Super Weapon Evolutions, 4 Ships, Pools & AI', () => {
  it('supports all 9 upgrades and triggers Lv3 Super Weapon Evolution', () => {
    expect(UPGRADE_IDS).toHaveLength(9);

    let loadout = createInitialLoadout('interceptor');
    expect(loadout.plasma).toBe(1);

    const step2 = applyUpgradeToLoadout(loadout, 'plasma');
    loadout = step2.nextLoadout;
    expect(loadout.plasma).toBe(2);
    expect(step2.evolvedName).toBeNull();

    const options = rollUpgradeOptions(loadout, 4, 4, () => 0.5);
    const plasmaOpt = options.find((o) => o.id === 'plasma');
    expect(plasmaOpt).toBeDefined();
    expect(plasmaOpt?.isEvolution).toBe(true);
    expect(plasmaOpt?.label).toBe('Hyperion Beam');

    const step3 = applyUpgradeToLoadout(loadout, 'plasma');
    expect(step3.nextLoadout.plasma).toBe(3);
    expect(step3.evolvedName).toBe('Hyperion Beam');

    // Shield Recharge is repeatable and restores a shield
    const shieldApplied = applyUpgradeToLoadout(loadout, 'shield');
    expect(shieldApplied.restoreShield).toBe(true);
    expect(shieldApplied.evolvedName).toBeNull();
  });

  it('initializes all 4 ships with expected starter weapons (including Mech Carrier drone)', () => {
    expect(SHIP_ORDER).toEqual(['interceptor', 'cruiser', 'comet', 'carrier']);
    expect(SHIPS.interceptor.unlockCost).toBe(0);
    expect(SHIPS.cruiser.unlockCost).toBe(60);
    expect(SHIPS.comet.unlockCost).toBe(120);
    expect(SHIPS.carrier.unlockCost).toBe(200);

    const cometLoadout = createInitialLoadout('comet');
    expect(cometLoadout.missiles).toBe(1);

    const carrierLoadout = createInitialLoadout('carrier');
    expect(carrierLoadout.plasma).toBe(1);
    expect(carrierLoadout.drones).toBe(1);
  });

  it('enforces fixed-capacity object pools with zero overflow', () => {
    interface Dummy extends Poolable {
      id: number;
    }
    let counter = 0;
    const pool = new ObjectPool<Dummy>(3, () => ({ active: false, id: (counter += 1) }));
    const a = pool.acquire();
    const b = pool.acquire();
    const c = pool.acquire();
    const d = pool.acquire();

    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(c).not.toBeNull();
    expect(d).toBeNull();
    expect(pool.activeCount).toBe(3);

    if (b) pool.release(b);
    expect(pool.activeCount).toBe(2);
    expect(pool.acquire()).toBe(b);
  });

  it('steers auto-pilot away from imminent threats', () => {
    const vel = computeAutoPilotVelocity(
      { x: 400, y: 250 },
      [{ x: 400, y: 210, vx: 0, vy: 150, weight: 2 }],
      [],
      { width: 800, height: 500 },
      false,
      200,
      1,
    );
    expect(vel.y).toBeGreaterThan(0);
    expect(Math.hypot(vel.x, vel.y)).toBeLessThanOrEqual(200.1);
  });
});
