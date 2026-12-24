export type GradeBand = 'K' | '1' | '2' | '3';
export type OpMode = 'add' | 'sub' | 'mult' | 'mixed';
export type TimerSetting = null | 15 | 10 | 7 | 5;
export type InputMode = 'tiles' | 'numpad';
export type DifficultyTier = 1 | 2 | 3;

export type VisualHintModel =
  | { kind: 'count'; count: number }
  | { kind: 'add'; a: number; b: number }
  | { kind: 'sub'; total: number; take: number }
  | { kind: 'bond'; known: number; missing: number; total: number }
  | { kind: 'array'; rows: number; cols: number }
  | { kind: 'groups'; groups: number; perGroup: number };

export interface MathProblem {
  id: string;
  factKey: string;
  prompt: string;
  spokenPrompt: string;
  solvedDisplay: string;
  answer: number;
  choices: [number, number, number, number];
  grade: GradeBand;
  tier: DifficultyTier;
  hint: VisualHintModel;
}

export interface ReviewItem {
  problem: MathProblem;
  dueIn: number;
  cleanStreak: number;
}
