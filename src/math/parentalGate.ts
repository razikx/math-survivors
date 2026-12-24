export interface ParentalChallenge {
  readonly prompt: string;
  readonly holdMs: number;
  verify(candidate: string | number): boolean;
}

export function generateParentalChallenge(rng: () => number = Math.random): ParentalChallenge {
  const a = 12 + Math.floor(rng() * 8); // 12..19
  const b = 3 + Math.floor(rng() * 5); // 3..7
  const expected = a * b;

  return {
    prompt: a + ' × ' + b + ' = ?',
    holdMs: 1500,
    verify(candidate: string | number): boolean {
      const parsed = typeof candidate === 'number' ? candidate : Number(String(candidate).trim());
      return Number.isInteger(parsed) && parsed === expected;
    },
  };
}
