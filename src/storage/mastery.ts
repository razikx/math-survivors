import type { FactStat } from './storage';

export interface MasteryFactItem {
  factKey: string;
  label: string;
  accuracyPct: number;
  attempts: number;
}

export interface MasterySnapshot {
  overallAccuracyPct: number;
  avgResponseMs: number;
  totalAttempts: number;
  topMastered: MasteryFactItem[];
  needsPractice: MasteryFactItem[];
}

export function formatFactLabel(factKey: string): string {
  const colonIdx = factKey.indexOf(':');
  if (colonIdx === -1) return factKey;
  const op = factKey.slice(0, colonIdx);
  const body = factKey.slice(colonIdx + 1);

  if (op === 'add') {
    const parts = body.split('+');
    if (parts.length === 2) {
      const a = Number(parts[0]);
      const b = Number(parts[1]);
      if (Number.isFinite(a) && Number.isFinite(b)) return a + ' + ' + b + ' = ' + (a + b);
    }
  } else if (op === 'sub') {
    const parts = body.split('-');
    if (parts.length === 2) {
      const a = Number(parts[0]);
      const b = Number(parts[1]);
      if (Number.isFinite(a) && Number.isFinite(b)) return a + ' − ' + b + ' = ' + (a - b);
    }
  } else if (op === 'mult') {
    const parts = body.split('x');
    if (parts.length === 2) {
      const a = Number(parts[0]);
      const b = Number(parts[1]);
      if (Number.isFinite(a) && Number.isFinite(b)) return a + ' × ' + b + ' = ' + a * b;
    }
  } else if (op === 'div') {
    const parts = body.split('/');
    if (parts.length === 2) {
      const a = Number(parts[0]);
      const b = Number(parts[1]);
      if (Number.isFinite(a) && Number.isFinite(b) && b !== 0) {
        return a + ' ÷ ' + b + ' = ' + Math.round(a / b);
      }
    }
  } else if (op === 'count') {
    return 'Count ' + body;
  } else if (op === 'bond') {
    return body.split('+').join(' + ').split('=').join(' = ');
  }

  return body;
}

export function computeMasterySnapshot(factStats: Record<string, FactStat>): MasterySnapshot {
  const entries = Object.keys(factStats).map((key) => ({
    key,
    stat: factStats[key],
  }));

  let totalAttempts = 0;
  let totalCorrect = 0;
  let totalTimeMs = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const st = entries[i].stat;
    totalAttempts += st.attempts;
    totalCorrect += st.correct;
    totalTimeMs += st.totalTimeMs;
  }

  const overallAccuracyPct = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
  const avgResponseMs = totalAttempts > 0 ? Math.round(totalTimeMs / totalAttempts) : 0;

  const masteredCandidates = entries
    .filter((e) => e.stat.attempts >= 2 && e.stat.correct / e.stat.attempts >= 0.7)
    .sort((a, b) => {
      const accDiff = b.stat.correct / b.stat.attempts - a.stat.correct / a.stat.attempts;
      if (Math.abs(accDiff) > 0.001) return accDiff;
      if (b.stat.streak !== a.stat.streak) return b.stat.streak - a.stat.streak;
      return b.stat.attempts - a.stat.attempts;
    })
    .slice(0, 5)
    .map((e) => ({
      factKey: e.key,
      label: formatFactLabel(e.key),
      accuracyPct: Math.round((e.stat.correct / e.stat.attempts) * 100),
      attempts: e.stat.attempts,
    }));

  const practiceCandidates = entries
    .filter((e) => e.stat.attempts > e.stat.correct)
    .sort((a, b) => {
      const missRateA = (a.stat.attempts - a.stat.correct) / a.stat.attempts;
      const missRateB = (b.stat.attempts - b.stat.correct) / b.stat.attempts;
      if (Math.abs(missRateB - missRateA) > 0.001) return missRateB - missRateA;
      return b.stat.attempts - a.stat.attempts;
    })
    .slice(0, 5)
    .map((e) => ({
      factKey: e.key,
      label: formatFactLabel(e.key),
      accuracyPct: Math.round((e.stat.correct / e.stat.attempts) * 100),
      attempts: e.stat.attempts,
    }));

  return {
    overallAccuracyPct,
    avgResponseMs,
    totalAttempts,
    topMastered: masteredCandidates,
    needsPractice: practiceCandidates,
  };
}
