import { useEffect, useRef, useState } from 'react';
import { generateParentalChallenge, type ParentalChallenge } from '../math/parentalGate';

interface Props {
  onPass: () => void;
  onCancel: () => void;
}

export function ParentalGateModal({ onPass, onCancel }: Props) {
  const [challenge, setChallenge] = useState<ParentalChallenge>(() => generateParentalChallenge());
  const [step, setStep] = useState<'hold' | 'solve'>('hold');
  const [holdProgress, setHoldProgress] = useState(0);
  const [entry, setEntry] = useState('');
  const [errorText, setErrorText] = useState('');
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearInterval(holdTimerRef.current);
      }
    };
  }, []);

  const stopHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(0);
  };

  const startHold = () => {
    stopHold();
    holdStartRef.current = Date.now();
    holdTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const pct = Math.min(100, Math.round((elapsed / challenge.holdMs) * 100));
      setHoldProgress(pct);
      if (pct >= 100) {
        stopHold();
        setStep('solve');
      }
    }, 40);
  };

  const handleDigit = (d: string) => {
    setErrorText('');
    if (entry.length < 4) setEntry(entry + d);
  };

  const handleSubmit = () => {
    if (challenge.verify(entry)) {
      onPass();
      return;
    }
    setErrorText('Not quite — try a fresh problem.');
    setEntry('');
    setChallenge(generateParentalChallenge());
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Grown-Ups Only">
      <div className="parent-gate-card">
        <h2 className="parent-gate-title">🔒 Grown-Ups Only</h2>
        {step === 'hold' ? (
          <div className="parent-gate-body">
            <p className="parent-gate-sub">Press and hold for 1.5 seconds to continue.</p>
            <button
              type="button"
              className="hold-btn"
              onPointerDown={startHold}
              onPointerUp={stopHold}
              onPointerLeave={stopHold}
              onPointerCancel={stopHold}
            >
              <span className="hold-btn-fill" style={{ width: holdProgress + '%' }} />
              <span className="hold-btn-label">Hold to Unlock</span>
            </button>
          </div>
        ) : (
          <div className="parent-gate-body">
            <p className="parent-gate-prompt">{challenge.prompt}</p>
            <div className="parent-gate-input">{entry || '—'}</div>
            {errorText && <p className="parent-gate-error">{errorText}</p>}
            <div className="gate-numpad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button key={d} type="button" className="gate-key" onClick={() => handleDigit(d)}>
                  {d}
                </button>
              ))}
              <button
                type="button"
                className="gate-key gate-key-alt"
                onClick={() => setEntry(entry.slice(0, -1))}
              >
                ⌫
              </button>
              <button type="button" className="gate-key" onClick={() => handleDigit('0')}>
                0
              </button>
              <button type="button" className="gate-key gate-key-go" onClick={handleSubmit}>
                GO
              </button>
            </div>
          </div>
        )}
        <button type="button" className="gate-cancel-btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
