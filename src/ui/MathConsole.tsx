import { useEffect, useRef, useState } from 'react';
import { speakMathPrompt, stopSpeaking } from '../game/audio';
import { PACING } from '../game/config';
import { canAcceptMathInput, createAntiMashState, triggerWrongFeedback } from '../game/rules';
import type { InputMode, MathProblem, TimerSetting } from '../math/types';
import { TenFrameHint } from './TenFrameHint';

interface Props {
  problem: MathProblem;
  inputMode: InputMode;
  timerSec: TimerSetting;
  voiceReadAloud: boolean;
  showHint: boolean;
  disabled: boolean;
  onResolved: (correct: boolean, elapsedMs: number) => void;
}

const TILE_ACCENTS = ['tile-cyan', 'tile-violet', 'tile-amber', 'tile-emerald'] as const;

export function MathConsole({
  problem,
  inputMode,
  timerSec,
  voiceReadAloud,
  showHint,
  disabled,
  onResolved,
}: Props) {
  const [numpadEntry, setNumpadEntry] = useState('');
  const [wrongTileValue, setWrongTileValue] = useState<number | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [locked, setLocked] = useState(false);
  const [timerPct, setTimerPct] = useState(100);

  const problemStartRef = useRef<number>(Date.now());
  const antiMashRef = useRef(createAntiMashState());
  const revealTimeoutRef = useRef<number | null>(null);
  const unlockTimeoutRef = useRef<number | null>(null);
  const resolvedRef = useRef(false);

  // Reset per problem only — pause/TTS toggles must not cancel an in-flight reveal
  useEffect(() => {
    problemStartRef.current = Date.now();
    resolvedRef.current = false;
    setNumpadEntry('');
    setWrongTileValue(null);
    setRevealing(false);
    setLocked(false);
    setTimerPct(100);
    antiMashRef.current = createAntiMashState();

    return () => {
      if (revealTimeoutRef.current !== null) window.clearTimeout(revealTimeoutRef.current);
      if (unlockTimeoutRef.current !== null) window.clearTimeout(unlockTimeoutRef.current);
    };
  }, [problem.id]);

  useEffect(() => {
    if (voiceReadAloud && !disabled) {
      speakMathPrompt(problem.spokenPrompt, true);
    }
  }, [problem.id, problem.spokenPrompt, voiceReadAloud, disabled]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const triggerWrong = (pickedValue: number | null) => {
    if (resolvedRef.current) return;
    const now = Date.now();
    antiMashRef.current = triggerWrongFeedback(now);
    setWrongTileValue(pickedValue);
    setLocked(true);
    setRevealing(true);
    const elapsed = now - problemStartRef.current;

    if (unlockTimeoutRef.current !== null) window.clearTimeout(unlockTimeoutRef.current);
    if (revealTimeoutRef.current !== null) window.clearTimeout(revealTimeoutRef.current);

    unlockTimeoutRef.current = window.setTimeout(() => {
      setLocked(false);
    }, PACING.LOCKOUT_MS);

    revealTimeoutRef.current = window.setTimeout(() => {
      setRevealing(false);
      if (resolvedRef.current) return;
      resolvedRef.current = true;
      onResolved(false, elapsed);
    }, PACING.REVEAL_MS);
  };

  // Optional countdown timer
  useEffect(() => {
    if (timerSec === null || disabled || revealing) return;
    const totalMs = timerSec * 1000;
    const startAt = Date.now();

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startAt;
      const remaining = Math.max(0, 1 - elapsed / totalMs);
      setTimerPct(Math.round(remaining * 100));
      if (remaining <= 0) {
        window.clearInterval(interval);
        if (canAcceptMathInput(antiMashRef.current, Date.now())) {
          triggerWrong(null);
        }
      }
    }, 80);

    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problem.id, timerSec, disabled, revealing]);

  const submitAnswer = (value: number) => {
    if (disabled || revealing || locked || resolvedRef.current) return;
    const now = Date.now();
    if (!canAcceptMathInput(antiMashRef.current, now)) return;

    const elapsed = now - problemStartRef.current;
    if (value === problem.answer) {
      resolvedRef.current = true;
      onResolved(true, elapsed);
    } else {
      triggerWrong(value);
    }
  };

  const handleNumpadDigit = (digit: string) => {
    if (disabled || revealing || locked) return;
    if (numpadEntry.length < 3) {
      setNumpadEntry(numpadEntry + digit);
    }
  };

  const handleNumpadSubmit = () => {
    if (disabled || revealing || locked || numpadEntry.length === 0) return;
    const parsed = Number(numpadEntry);
    if (Number.isInteger(parsed)) {
      submitAnswer(parsed);
    }
  };

  const shouldDisplayHint = showHint || problem.grade === 'K' || problem.hint.kind === 'count';

  return (
    <section className="math-console" aria-label="Math command console">
      <div className="console-inner">
        <div className={revealing ? 'math-prompt-bar math-prompt-reveal' : 'math-prompt-bar'}>
          {voiceReadAloud && (
            <button
              type="button"
              className="tts-btn"
              onClick={() => speakMathPrompt(problem.spokenPrompt, true)}
              aria-label="Read math problem aloud"
            >
              🔊
            </button>
          )}

          {revealing ? (
            <div className="reveal-content" role="status" aria-live="polite">
              <span className="reveal-equation">{problem.solvedDisplay}</span>
              <TenFrameHint hint={problem.hint} revealMissing={true} />
            </div>
          ) : (
            <div className="prompt-content">
              <div className="prompt-equation">
                {problem.prompt}
                {inputMode === 'numpad' && (
                  <span className="numpad-slot">{numpadEntry || '_'}</span>
                )}
              </div>
              {shouldDisplayHint && <TenFrameHint hint={problem.hint} revealMissing={false} />}
            </div>
          )}

          {timerSec !== null && !revealing && (
            <div className="timer-track" aria-label="Question timer">
              <div
                className={timerPct <= 30 ? 'timer-fill timer-fill-low' : 'timer-fill'}
                style={{ width: timerPct + '%' }}
              />
            </div>
          )}
        </div>

        {inputMode === 'tiles' ? (
          <div className="choice-grid">
            {problem.choices.map((choice, idx) => {
              const isWrong = wrongTileValue === choice && revealing;
              const isCorrectReveal = revealing && choice === problem.answer;
              const cls = [
                'choice-tile',
                TILE_ACCENTS[idx % TILE_ACCENTS.length],
                isWrong ? 'choice-tile-wrong' : '',
                isCorrectReveal ? 'choice-tile-correct' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={problem.id + '-' + choice}
                  type="button"
                  className={cls}
                  disabled={disabled || locked || revealing}
                  onClick={() => submitAnswer(choice)}
                >
                  {choice}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="console-numpad">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                className="num-key"
                disabled={disabled || locked || revealing}
                onClick={() => handleNumpadDigit(d)}
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              className="num-key num-key-back"
              disabled={disabled || locked || revealing}
              onClick={() => setNumpadEntry(numpadEntry.slice(0, -1))}
            >
              ⌫
            </button>
            <button
              type="button"
              className="num-key"
              disabled={disabled || locked || revealing}
              onClick={() => handleNumpadDigit('0')}
            >
              0
            </button>
            <button
              type="button"
              className="num-key num-key-go"
              disabled={disabled || locked || revealing || numpadEntry.length === 0}
              onClick={handleNumpadSubmit}
            >
              🚀 GO
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
