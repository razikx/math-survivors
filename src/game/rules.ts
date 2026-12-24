import { PACING } from './config';

export interface AntiMashState {
  lockedUntilMs: number;
  revealUntilMs: number;
}

export function createAntiMashState(): AntiMashState {
  return {
    lockedUntilMs: 0,
    revealUntilMs: 0,
  };
}

export function canAcceptMathInput(state: AntiMashState, nowMs: number): boolean {
  return nowMs >= state.lockedUntilMs && nowMs >= state.revealUntilMs;
}

export function triggerWrongFeedback(nowMs: number): AntiMashState {
  return {
    lockedUntilMs: nowMs + PACING.LOCKOUT_MS,
    revealUntilMs: nowMs + PACING.REVEAL_MS,
  };
}

export interface SolveReward {
  xpGain: number;
  overdriveMs: number;
  flashMs: number;
  speedBonus: boolean;
}

export function calculateSolveReward(isFastBonus: boolean): SolveReward {
  return {
    xpGain: isFastBonus
      ? PACING.BASE_SOLVE_XP * PACING.FAST_BONUS_MULTIPLIER
      : PACING.BASE_SOLVE_XP,
    overdriveMs: PACING.OVERDRIVE_DURATION_MS,
    flashMs: PACING.OVERDRIVE_FLASH_MS,
    speedBonus: isFastBonus,
  };
}

export function applyShieldDamage(currentShields: number): {
  nextShields: number;
  defeated: boolean;
} {
  const nextShields = Math.max(0, Math.floor(currentShields) - 1);
  return {
    nextShields,
    defeated: nextShields <= 0,
  };
}

export function xpThresholdForLevel(level: number): number {
  const clamped = Math.max(1, Math.floor(level));
  return PACING.BASE_XP_TO_LEVEL + (clamped - 1) * PACING.XP_LEVEL_GROWTH;
}
