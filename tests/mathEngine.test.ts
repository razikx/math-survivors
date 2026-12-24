import { describe, expect, it } from 'vitest';
import { generateProblem, isFastResponse } from '../src/math/generator';
import { createAdaptiveDeck, nextProblem, recordAnswer } from '../src/math/spacedRepetition';
import type { DifficultyTier, GradeBand, OpMode } from '../src/math/types';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe('K-3 Math Generator', () => {
  const grades: GradeBand[] = ['K', '1', '2', '3'];
  const modes: OpMode[] = ['add', 'sub', 'mult', 'mixed'];
  const tiers: DifficultyTier[] = [1, 2, 3];

  it('produces valid non-negative answers and 4 unique choices across all grades, modes, and tiers', () => {
    const rng = makeSeededRng(42);
    for (const grade of grades) {
      for (const mode of modes) {
        for (const tier of tiers) {
          for (let i = 0; i < 12; i += 1) {
            const p = generateProblem(grade, mode, tier, rng);
            expect(Number.isInteger(p.answer)).toBe(true);
            expect(p.answer).toBeGreaterThanOrEqual(0);
            expect(p.choices).toHaveLength(4);
            expect(new Set(p.choices).size).toBe(4);
            expect(p.choices).toContain(p.answer);
            for (const c of p.choices) {
              expect(c).toBeGreaterThanOrEqual(0);
            }
          }
        }
      }
    }
  });

  it('enforces grade-appropriate fast response thresholds', () => {
    expect(isFastResponse('K', 4000)).toBe(true);
    expect(isFastResponse('K', 4001)).toBe(false);
    expect(isFastResponse('1', 3900)).toBe(true);
    expect(isFastResponse('2', 3500)).toBe(true);
    expect(isFastResponse('2', 3501)).toBe(false);
    expect(isFastResponse('3', 3200)).toBe(true);
  });
});

describe('Adaptive Spaced-Repetition Deck', () => {
  it('steps difficulty tier up after 3 consecutive fast correct answers', () => {
    const rng = makeSeededRng(101);
    let deck = createAdaptiveDeck(1);

    for (let i = 0; i < 3; i += 1) {
      const drawn = nextProblem(deck, '1', 'add', rng);
      deck = recordAnswer(drawn.state, drawn.problem, true, true, rng);
    }
    expect(deck.tier).toBe(2);

    for (let i = 0; i < 3; i += 1) {
      const drawn = nextProblem(deck, '1', 'add', rng);
      deck = recordAnswer(drawn.state, drawn.problem, true, true, rng);
    }
    expect(deck.tier).toBe(3);
  });

  it('steps difficulty tier back and enables visual hint after 2 consecutive misses', () => {
    const rng = makeSeededRng(202);
    let deck = createAdaptiveDeck(3);

    const p1 = nextProblem(deck, '2', 'mixed', rng);
    deck = recordAnswer(p1.state, p1.problem, false, false, rng);
    expect(deck.tier).toBe(3);

    const p2 = nextProblem(deck, '2', 'mixed', rng);
    deck = recordAnswer(p2.state, p2.problem, false, false, rng);
    expect(deck.tier).toBe(2);
    expect(deck.showVisualHint).toBe(true);
  });

  it('re-queues missed facts 3-4 problems later and graduates only after 2 clean hits in a row', () => {
    const rng = makeSeededRng(777);
    let deck = createAdaptiveDeck(2);

    const missedDraw = nextProblem(deck, '2', 'add', rng);
    const missedKey = missedDraw.problem.factKey;
    deck = recordAnswer(missedDraw.state, missedDraw.problem, false, false, rng);

    expect(deck.reviewQueue).toHaveLength(1);
    expect(deck.reviewQueue[0].dueIn).toBeGreaterThanOrEqual(3);
    expect(deck.reviewQueue[0].dueIn).toBeLessThanOrEqual(4);

    // Resurface 1st time after 3-4 problems -> 1st clean hit keeps it in queue with cleanStreak = 1
    let resurfacedAt = -1;
    for (let step = 1; step <= 5; step += 1) {
      const draw = nextProblem(deck, '2', 'add', rng);
      deck = draw.state;
      if (draw.fromReview && draw.problem.factKey === missedKey) {
        resurfacedAt = step;
        deck = recordAnswer(deck, draw.problem, true, false, rng);
        expect(deck.reviewQueue).toHaveLength(1);
        expect(deck.reviewQueue[0].cleanStreak).toBe(1);
        break;
      } else {
        deck = recordAnswer(deck, draw.problem, true, false, rng);
      }
    }
    expect(resurfacedAt).toBeGreaterThanOrEqual(3);
    expect(resurfacedAt).toBeLessThanOrEqual(4);

    // Resurface 2nd time -> 2nd consecutive clean hit graduates it
    let graduated = false;
    for (let step = 1; step <= 5; step += 1) {
      const draw = nextProblem(deck, '2', 'add', rng);
      deck = draw.state;
      if (draw.fromReview && draw.problem.factKey === missedKey) {
        deck = recordAnswer(deck, draw.problem, true, false, rng);
        graduated = deck.reviewQueue.length === 0;
        break;
      } else {
        deck = recordAnswer(deck, draw.problem, true, false, rng);
      }
    }
    expect(graduated).toBe(true);
  });
});
