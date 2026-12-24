import type { DifficultyTier, GradeBand, MathProblem, OpMode, VisualHintModel } from './types';

function randInt(min: number, max: number, rng: () => number): number {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  return low + Math.floor(rng() * (high - low + 1));
}

function pick<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

export function isFastResponse(grade: GradeBand, elapsedMs: number): boolean {
  const threshold = grade === 'K' || grade === '1' ? 4000 : 3500;
  return elapsedMs >= 0 && elapsedMs <= threshold;
}

function buildDistractors(
  answer: number,
  grade: GradeBand,
  rng: () => number,
  extraCandidates: number[] = [],
): [number, number, number, number] {
  const seen = new Set<number>([answer]);
  const pool: number[] = [];

  for (let i = 0; i < extraCandidates.length; i += 1) {
    const v = extraCandidates[i];
    if (Number.isInteger(v) && v >= 0 && !seen.has(v)) {
      seen.add(v);
      pool.push(v);
    }
  }

  const deltas =
    grade === '2'
      ? [1, -1, 2, -2, 10, -10, 5, -5, 3, -3]
      : grade === '3'
        ? [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 10]
        : [1, -1, 2, -2, 3, -3, 4, -4, 5];

  const shuffledDeltas = shuffle(deltas.slice(), rng);
  for (let i = 0; i < shuffledDeltas.length && pool.length < 3; i += 1) {
    const candidate = answer + shuffledDeltas[i];
    if (candidate >= 0 && !seen.has(candidate)) {
      seen.add(candidate);
      pool.push(candidate);
    }
  }

  let fallback = answer + 1;
  while (pool.length < 3) {
    if (!seen.has(fallback)) {
      seen.add(fallback);
      pool.push(fallback);
    }
    fallback += 1;
  }

  const all = shuffle([answer, pool[0], pool[1], pool[2]], rng);
  return [all[0], all[1], all[2], all[3]];
}

let idCounter = 0;

function makeProblem(params: {
  factKey: string;
  prompt: string;
  spokenPrompt: string;
  solvedDisplay: string;
  answer: number;
  grade: GradeBand;
  tier: DifficultyTier;
  hint: VisualHintModel;
  rng: () => number;
  extraDistractors?: number[];
}): MathProblem {
  idCounter += 1;
  return {
    id: 'p-' + idCounter + '-' + Math.floor(params.rng() * 100000),
    factKey: params.factKey,
    prompt: params.prompt,
    spokenPrompt: params.spokenPrompt,
    solvedDisplay: params.solvedDisplay,
    answer: params.answer,
    choices: buildDistractors(params.answer, params.grade, params.rng, params.extraDistractors),
    grade: params.grade,
    tier: params.tier,
    hint: params.hint,
  };
}

function generateKindergarten(tier: DifficultyTier, opMode: OpMode, rng: () => number): MathProblem {
  if (opMode === 'mult') {
    const groups = randInt(2, tier === 1 ? 3 : 5, rng);
    const perGroup = tier === 3 ? 2 : 2;
    const answer = groups * perGroup;
    return makeProblem({
      factKey: 'mult:' + groups + 'x' + perGroup,
      prompt: groups + ' groups of ' + perGroup + ' = ?',
      spokenPrompt: 'How many is ' + groups + ' groups of ' + perGroup + '?',
      solvedDisplay: groups + ' × ' + perGroup + ' = ' + answer,
      answer,
      grade: 'K',
      tier,
      hint: { kind: 'groups', groups, perGroup },
      rng,
      extraDistractors: [groups + perGroup, answer + 2, Math.max(0, answer - 2)],
    });
  }

  if (tier === 1) {
    if (opMode === 'sub') {
      const total = randInt(2, 5, rng);
      const take = randInt(1, total, rng);
      const answer = total - take;
      return makeProblem({
        factKey: 'sub:' + total + '-' + take,
        prompt: total + ' − ' + take + ' = ?',
        spokenPrompt: 'What is ' + total + ' minus ' + take + '?',
        solvedDisplay: total + ' − ' + take + ' = ' + answer,
        answer,
        grade: 'K',
        tier,
        hint: { kind: 'sub', total, take },
        rng,
      });
    }
    if (opMode === 'mixed' && rng() < 0.45) {
      const count = randInt(2, 10, rng);
      return makeProblem({
        factKey: 'count:' + count,
        prompt: 'Count the stars!',
        spokenPrompt: 'How many stars do you see?',
        solvedDisplay: count + ' stars',
        answer: count,
        grade: 'K',
        tier,
        hint: { kind: 'count', count },
        rng,
      });
    }
    const a = randInt(1, 3, rng);
    const b = randInt(1, 5 - a, rng);
    const answer = a + b;
    return makeProblem({
      factKey: 'add:' + a + '+' + b,
      prompt: a + ' + ' + b + ' = ?',
      spokenPrompt: 'What is ' + a + ' plus ' + b + '?',
      solvedDisplay: a + ' + ' + b + ' = ' + answer,
      answer,
      grade: 'K',
      tier,
      hint: { kind: 'add', a, b },
      rng,
    });
  }

  if (tier === 3 && opMode !== 'sub') {
    const known = randInt(1, 9, rng);
    const missing = 10 - known;
    return makeProblem({
      factKey: 'bond:' + known + '+?=10',
      prompt: '? + ' + known + ' = 10',
      spokenPrompt: 'What number plus ' + known + ' makes 10?',
      solvedDisplay: missing + ' + ' + known + ' = 10',
      answer: missing,
      grade: 'K',
      tier,
      hint: { kind: 'bond', known, missing, total: 10 },
      rng,
    });
  }

  const doSub = opMode === 'sub' || (opMode === 'mixed' && rng() < 0.45);
  if (doSub) {
    const total = randInt(4, 10, rng);
    const take = randInt(1, total - 1, rng);
    const answer = total - take;
    return makeProblem({
      factKey: 'sub:' + total + '-' + take,
      prompt: total + ' − ' + take + ' = ?',
      spokenPrompt: 'What is ' + total + ' minus ' + take + '?',
      solvedDisplay: total + ' − ' + take + ' = ' + answer,
      answer,
      grade: 'K',
      tier,
      hint: { kind: 'sub', total, take },
      rng,
    });
  }

  const a = randInt(1, 6, rng);
  const b = randInt(1, 10 - a, rng);
  const answer = a + b;
  return makeProblem({
    factKey: 'add:' + a + '+' + b,
    prompt: a + ' + ' + b + ' = ?',
    spokenPrompt: 'What is ' + a + ' plus ' + b + '?',
    solvedDisplay: a + ' + ' + b + ' = ' + answer,
    answer,
    grade: 'K',
    tier,
    hint: { kind: 'add', a, b },
    rng,
  });
}

function generateGrade1(tier: DifficultyTier, opMode: OpMode, rng: () => number): MathProblem {
  if (opMode === 'mult') {
    const perGroup = tier === 1 ? 2 : pick([2, 5], rng);
    const groups = randInt(2, 5, rng);
    const answer = groups * perGroup;
    return makeProblem({
      factKey: 'mult:' + groups + 'x' + perGroup,
      prompt: groups + ' × ' + perGroup + ' = ?',
      spokenPrompt: 'What is ' + groups + ' groups of ' + perGroup + '?',
      solvedDisplay: groups + ' × ' + perGroup + ' = ' + answer,
      answer,
      grade: '1',
      tier,
      hint: { kind: 'groups', groups, perGroup },
      rng,
      extraDistractors: [groups + perGroup, answer + perGroup, Math.max(0, answer - perGroup)],
    });
  }

  if (tier === 3 && opMode !== 'sub') {
    const total = randInt(10, 20, rng);
    const a = randInt(3, total - 2, rng);
    const missing = total - a;
    return makeProblem({
      factKey: 'bond:' + a + '+?=' + total,
      prompt: a + ' + ? = ' + total,
      spokenPrompt: a + ' plus what number equals ' + total + '?',
      solvedDisplay: a + ' + ' + missing + ' = ' + total,
      answer: missing,
      grade: '1',
      tier,
      hint: { kind: 'bond', known: a, missing, total },
      rng,
    });
  }

  const doSub = opMode === 'sub' || (opMode === 'mixed' && rng() < 0.45);
  if (doSub) {
    const maxTotal = tier === 1 ? 12 : 20;
    const total = randInt(tier === 1 ? 5 : 10, maxTotal, rng);
    const take = randInt(2, total - 1, rng);
    const answer = total - take;
    return makeProblem({
      factKey: 'sub:' + total + '-' + take,
      prompt: total + ' − ' + take + ' = ?',
      spokenPrompt: 'What is ' + total + ' minus ' + take + '?',
      solvedDisplay: total + ' − ' + take + ' = ' + answer,
      answer,
      grade: '1',
      tier,
      hint: { kind: 'sub', total, take },
      rng,
    });
  }

  if (tier === 1 && rng() < 0.4) {
    const d = randInt(2, 6, rng);
    const answer = d + d;
    return makeProblem({
      factKey: 'add:' + d + '+' + d,
      prompt: d + ' + ' + d + ' = ?',
      spokenPrompt: 'What is ' + d + ' plus ' + d + '?',
      solvedDisplay: d + ' + ' + d + ' = ' + answer,
      answer,
      grade: '1',
      tier,
      hint: { kind: 'add', a: d, b: d },
      rng,
    });
  }

  const maxSum = tier === 1 ? 12 : 20;
  const a = randInt(tier === 1 ? 2 : 5, maxSum - 2, rng);
  const b = randInt(2, maxSum - a, rng);
  const answer = a + b;
  return makeProblem({
    factKey: 'add:' + a + '+' + b,
    prompt: a + ' + ' + b + ' = ?',
    spokenPrompt: 'What is ' + a + ' plus ' + b + '?',
    solvedDisplay: a + ' + ' + b + ' = ' + answer,
    answer,
    grade: '1',
    tier,
    hint: { kind: 'add', a, b },
    rng,
  });
}

function generateGrade2(tier: DifficultyTier, opMode: OpMode, rng: () => number): MathProblem {
  if (opMode === 'mult' || (opMode === 'mixed' && tier === 3 && rng() < 0.45)) {
    const rows = randInt(2, tier === 1 ? 4 : 5, rng);
    const cols = tier === 1 ? pick([2, 5, 10], rng) : randInt(2, 5, rng);
    const answer = rows * cols;
    return makeProblem({
      factKey: 'mult:' + rows + 'x' + cols,
      prompt: rows + ' × ' + cols + ' = ?',
      spokenPrompt: 'What is ' + rows + ' times ' + cols + '?',
      solvedDisplay: rows + ' × ' + cols + ' = ' + answer,
      answer,
      grade: '2',
      tier,
      hint: { kind: 'array', rows, cols },
      rng,
      extraDistractors: [rows * (cols + 1), Math.max(0, rows * (cols - 1)), rows + cols],
    });
  }

  const doSub = opMode === 'sub' || (opMode === 'mixed' && rng() < 0.45);
  if (doSub) {
    if (tier === 1) {
      // No-regroup subtraction within 50
      const aTens = randInt(2, 4, rng);
      const bTens = randInt(1, aTens, rng);
      const aOnes = randInt(2, 9, rng);
      const bOnes = randInt(1, aOnes, rng);
      const total = aTens * 10 + aOnes;
      const take = bTens * 10 + bOnes;
      const answer = total - take;
      return makeProblem({
        factKey: 'sub:' + total + '-' + take,
        prompt: total + ' − ' + take + ' = ?',
        spokenPrompt: 'What is ' + total + ' minus ' + take + '?',
        solvedDisplay: total + ' − ' + take + ' = ' + answer,
        answer,
        grade: '2',
        tier,
        hint: { kind: 'sub', total: Math.min(20, total), take: Math.min(10, take) },
        rng,
        extraDistractors: [answer + 10, Math.max(0, answer - 10)],
      });
    }
    const total = randInt(tier === 2 ? 30 : 45, 99, rng);
    const take = randInt(11, total - 5, rng);
    const answer = total - take;
    return makeProblem({
      factKey: 'sub:' + total + '-' + take,
      prompt: total + ' − ' + take + ' = ?',
      spokenPrompt: 'What is ' + total + ' minus ' + take + '?',
      solvedDisplay: total + ' − ' + take + ' = ' + answer,
      answer,
      grade: '2',
      tier,
      hint: { kind: 'sub', total: Math.min(20, aUnitsFallback(total)), take: Math.min(10, take % 10 || 5) },
      rng,
      extraDistractors: [answer + 10, Math.max(0, answer - 10)],
    });
  }

  if (tier === 1) {
    // No-regroup addition within 50
    const aTens = randInt(1, 3, rng);
    const bTens = randInt(1, 4 - aTens, rng);
    const aOnes = randInt(1, 5, rng);
    const bOnes = randInt(1, 9 - aOnes, rng);
    const a = aTens * 10 + aOnes;
    const b = bTens * 10 + bOnes;
    const answer = a + b;
    return makeProblem({
      factKey: 'add:' + a + '+' + b,
      prompt: a + ' + ' + b + ' = ?',
      spokenPrompt: 'What is ' + a + ' plus ' + b + '?',
      solvedDisplay: a + ' + ' + b + ' = ' + answer,
      answer,
      grade: '2',
      tier,
      hint: { kind: 'add', a: aOnes, b: bOnes },
      rng,
      extraDistractors: [answer + 10, Math.max(0, answer - 10)],
    });
  }

  const a = randInt(15, 65, rng);
  const b = randInt(12, 99 - a, rng);
  const answer = a + b;
  return makeProblem({
    factKey: 'add:' + a + '+' + b,
    prompt: a + ' + ' + b + ' = ?',
    spokenPrompt: 'What is ' + a + ' plus ' + b + '?',
    solvedDisplay: a + ' + ' + b + ' = ' + answer,
    answer,
    grade: '2',
    tier,
    hint: { kind: 'add', a: Math.min(10, a % 10 || 10), b: Math.min(10, b % 10 || 10) },
    rng,
    extraDistractors: [answer + 10, Math.max(0, answer - 10)],
  });
}

function aUnitsFallback(n: number): number {
  const ones = n % 10;
  return ones === 0 ? 10 : ones + 10;
}

function generateGrade3(tier: DifficultyTier, opMode: OpMode, rng: () => number): MathProblem {
  if (opMode === 'add') {
    const a = randInt(24, 75, rng);
    const b = randInt(16, 120 - a, rng);
    const answer = a + b;
    return makeProblem({
      factKey: 'add:' + a + '+' + b,
      prompt: a + ' + ' + b + ' = ?',
      spokenPrompt: 'What is ' + a + ' plus ' + b + '?',
      solvedDisplay: a + ' + ' + b + ' = ' + answer,
      answer,
      grade: '3',
      tier,
      hint: { kind: 'add', a: Math.min(10, a % 10 || 10), b: Math.min(10, b % 10 || 10) },
      rng,
      extraDistractors: [answer + 10, Math.max(0, answer - 10)],
    });
  }

  if (opMode === 'sub') {
    const total = randInt(40, 120, rng);
    const take = randInt(14, total - 10, rng);
    const answer = total - take;
    return makeProblem({
      factKey: 'sub:' + total + '-' + take,
      prompt: total + ' − ' + take + ' = ?',
      spokenPrompt: 'What is ' + total + ' minus ' + take + '?',
      solvedDisplay: total + ' − ' + take + ' = ' + answer,
      answer,
      grade: '3',
      tier,
      hint: { kind: 'sub', total: 10, take: Math.min(9, take % 10 || 4) },
      rng,
      extraDistractors: [answer + 10, Math.max(0, answer - 10)],
    });
  }

  const tierFactors =
    tier === 1 ? [0, 1, 2, 5, 10] : tier === 2 ? [3, 4, 6, 7] : [8, 9, 11, 12];
  const a = pick(tierFactors, rng);
  const b = randInt(2, 12, rng);

  const doDiv = opMode === 'mixed' && a > 0 && rng() < 0.35;
  if (doDiv) {
    const product = a * b;
    return makeProblem({
      factKey: 'div:' + product + '/' + a,
      prompt: product + ' ÷ ' + a + ' = ?',
      spokenPrompt: 'What is ' + product + ' divided by ' + a + '?',
      solvedDisplay: product + ' ÷ ' + a + ' = ' + b,
      answer: b,
      grade: '3',
      tier,
      hint: { kind: 'groups', groups: Math.min(6, a), perGroup: Math.min(6, b) },
      rng,
      extraDistractors: [b + 1, Math.max(0, b - 1), a],
    });
  }

  const answer = a * b;
  return makeProblem({
    factKey: 'mult:' + a + 'x' + b,
    prompt: a + ' × ' + b + ' = ?',
    spokenPrompt: 'What is ' + a + ' times ' + b + '?',
    solvedDisplay: a + ' × ' + b + ' = ' + answer,
    answer,
    grade: '3',
    tier,
    hint: { kind: 'array', rows: Math.min(6, Math.max(1, a)), cols: Math.min(6, Math.max(1, b)) },
    rng,
    extraDistractors: [a * (b + 1), Math.max(0, a * (b - 1)), a + b],
  });
}

export function generateProblem(
  grade: GradeBand,
  opMode: OpMode,
  tier: DifficultyTier,
  rng: () => number = Math.random,
): MathProblem {
  switch (grade) {
    case 'K':
      return generateKindergarten(tier, opMode, rng);
    case '1':
      return generateGrade1(tier, opMode, rng);
    case '2':
      return generateGrade2(tier, opMode, rng);
    case '3':
      return generateGrade3(tier, opMode, rng);
  }
}
