import { generateProblem } from './generator';
import type { DifficultyTier, GradeBand, MathProblem, OpMode, ReviewItem } from './types';

export interface AdaptiveDeckState {
  tier: DifficultyTier;
  fastStreak: number;
  missStreak: number;
  showVisualHint: boolean;
  reviewQueue: ReviewItem[];
}

const MAX_REVIEW_QUEUE = 20;

export function createAdaptiveDeck(initialTier: DifficultyTier = 1): AdaptiveDeckState {
  return {
    tier: initialTier,
    fastStreak: 0,
    missStreak: 0,
    showVisualHint: false,
    reviewQueue: [],
  };
}

export function nextProblem(
  state: AdaptiveDeckState,
  grade: GradeBand,
  opMode: OpMode,
  rng: () => number = Math.random,
): { problem: MathProblem; state: AdaptiveDeckState; fromReview: boolean } {
  const updatedQueue: ReviewItem[] = [];
  let dueIndex = -1;

  for (let i = 0; i < state.reviewQueue.length; i += 1) {
    const item = state.reviewQueue[i];
    const nextDue = item.dueIn - 1;
    const nextItem: ReviewItem = {
      problem: item.problem,
      dueIn: nextDue,
      cleanStreak: item.cleanStreak,
    };
    updatedQueue.push(nextItem);
    if (dueIndex === -1 && nextDue <= 0) {
      dueIndex = i;
    }
  }

  if (dueIndex !== -1) {
    const chosen = updatedQueue[dueIndex];
    // Hold item at dueIn=99 while active so it is not picked twice before recordAnswer resolves it.
    updatedQueue[dueIndex] = {
      problem: chosen.problem,
      dueIn: 99,
      cleanStreak: chosen.cleanStreak,
    };
    return {
      problem: chosen.problem,
      state: {
        ...state,
        reviewQueue: updatedQueue,
      },
      fromReview: true,
    };
  }

  const problem = generateProblem(grade, opMode, state.tier, rng);
  return {
    problem,
    state: {
      ...state,
      reviewQueue: updatedQueue,
    },
    fromReview: false,
  };
}

export function recordAnswer(
  state: AdaptiveDeckState,
  problem: MathProblem,
  correct: boolean,
  isFast: boolean,
  rng: () => number = Math.random,
): AdaptiveDeckState {
  let tier: DifficultyTier = state.tier;
  let fastStreak = state.fastStreak;
  let missStreak = state.missStreak;
  let showVisualHint = state.showVisualHint;
  const reviewQueue = state.reviewQueue.slice();

  const existingIdx = reviewQueue.findIndex((item) => item.problem.factKey === problem.factKey);

  if (correct) {
    missStreak = 0;
    showVisualHint = false;
    if (isFast) {
      fastStreak += 1;
      if (fastStreak >= 3) {
        tier = tier < 3 ? ((tier + 1) as DifficultyTier) : 3;
        fastStreak = 0;
      }
    } else {
      fastStreak = 0;
    }

    if (existingIdx !== -1) {
      const nextClean = reviewQueue[existingIdx].cleanStreak + 1;
      if (nextClean >= 2) {
        reviewQueue.splice(existingIdx, 1);
      } else {
        reviewQueue[existingIdx] = {
          problem,
          dueIn: rng() < 0.5 ? 3 : 4,
          cleanStreak: nextClean,
        };
      }
    }
  } else {
    fastStreak = 0;
    missStreak += 1;
    if (missStreak >= 2) {
      tier = tier > 1 ? ((tier - 1) as DifficultyTier) : 1;
      showVisualHint = true;
      missStreak = 0;
    }

    const requeueDelay = rng() < 0.5 ? 3 : 4;
    if (existingIdx !== -1) {
      reviewQueue[existingIdx] = {
        problem,
        dueIn: requeueDelay,
        cleanStreak: 0,
      };
    } else {
      if (reviewQueue.length >= MAX_REVIEW_QUEUE) {
        reviewQueue.shift();
      }
      reviewQueue.push({
        problem,
        dueIn: requeueDelay,
        cleanStreak: 0,
      });
    }
  }

  return {
    tier,
    fastStreak,
    missStreak,
    showVisualHint,
    reviewQueue,
  };
}
