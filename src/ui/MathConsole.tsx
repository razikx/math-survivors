import { useEffect, useRef, useState } from 'react';
import { formatSpokenPrompt, speakMathPrompt, stopSpeaking } from '../game/audio';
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
  onToggleVoice: () => void;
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
  onToggleVoice,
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

  const spokenText = problem.spokenPrompt || formatSpokenPrompt(problem.prompt);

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

  // Speak on new problem when TTS is active; cancel immediately on pause or mute
  useEffect(() => {
    if (voiceReadAloud && !disabled) {
      speakMathPrompt(spokenText, true);
    } else {
      stopSpeaking();
    }
  }, [problem.id, spokenText, voiceReadAloud, disabled]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const triggerWrong = (pickedValue: number | null) => {
    if (resolvedRef.current) return;
    stopSpeaking();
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

    stopSpeaking();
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
    if (numpadEntry.length < 4) {
      setNumpadEntry(numpadEntry + digit);
    }
  };

  const handleNumpadSubmit = () => {
    if (disabled || revealing || locked || numpadEntry.length === 0) return;
    const parsed = Number.parseInt(numpadEntry, 10);
    if (Number.isInteger(parsed)) {
      submitAnswer(parsed);
    }
  };

  const handleSpeakerTap = () => {
    if (voiceReadAloud) {
      speakMathPrompt(spokenText, true);
    } else {
      onToggleVoice();
      speakMathPrompt(spokenText, true);
    }
  };

  const shouldDisplayHint =
    showHint || revealing || problem.grade === 'K' || problem.hint.kind === 'count';

  // Render inline glowing slot for Number Pad mode
  const renderPromptEquation = () => {
    if (revealing) {
      return <span>{problem.solvedDisplay}</span>;
    }
    if (inputMode === 'numpad' && problem.prompt.indexOf('?') !== -1) {
      const idx = problem.prompt.indexOf('?');
      const before = problem.prompt.slice(0, idx);
      const after = problem.prompt.slice(idx + 1);
      return (
        <>
          <span>{before}</span>
          <span className="numpad-slot" aria-live="polite">
            {numpadEntry || '?'}
          </span>
          <span>{after}</span>
        </>
      );
    }
    return <span>{problem.prompt}</span>;
  };

  return (
    <section className="math-console" aria-label="Math command console">
      <div className="console-inner">
        <div className={revealing ? 'math-prompt-bar math-prompt-reveal' : 'math-prompt-bar'}>
          <button
            type="button"
            className={voiceReadAloud ? 'tts-btn tts-btn-active' : 'tts-btn'}
            onClick={handleSpeakerTap}
            aria-label={voiceReadAloud ? 'Replay math prompt aloud' : 'Turn on voice read-aloud'}
            title={voiceReadAloud ? 'Replay aloud' : 'Read aloud'}
          >
            {voiceReadAloud ? '🔊' : '🔇'}
          </button>

          <div className="prompt-content">
            <div className="prompt-equation" aria-live="polite">
              {renderPromptEquation()}
            </div>
            {shouldDisplayHint && <TenFrameHint hint={problem.hint} revealMissing={revealing} />}
          </div>

          {timerSec !== null && (
            <div className="timer-track" aria-hidden="true">
              <div className="timer-fill" style={{ width: timerPct + '%' }} />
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
              aria-label="Backspace"
            >
              ⌫
            </button>
            <button
              type="button"
              className="num-key num-key-zero"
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
