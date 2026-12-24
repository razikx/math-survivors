import { SHIPS } from '../game/config';
import type { CallsignId, ShipId } from '../storage/storage';

interface Props {
  callsignId: CallsignId;
  callsignLabel: string;
  selectedShip: ShipId;
  gradeLabel: string;
  onCycleCallsign: () => void;
  onSelectShip: (shipId: ShipId) => void;
  onOpenParents: () => void;
  onLaunch: () => void;
}

const CALLSIGN_ICON: Record<CallsignId, string> = {
  comet: '🚀',
  nova: '🌟',
  bolt: '⚡',
};

function ShipPreviewSvg({ shipId }: { shipId: ShipId }) {
  if (shipId === 'cruiser') {
    return (
      <svg className="ship-card-svg" viewBox="0 0 80 80" aria-hidden="true">
        <rect x="14" y="34" width="52" height="26" rx="6" fill="#5B21B6" />
        <polygon points="40,10 68,54 12,54" fill="#A78BFA" stroke="#FACC15" strokeWidth="2.5" />
        <circle cx="40" cy="36" r="8" fill="#0F172A" stroke="#22D3EE" strokeWidth="2" />
        <rect x="24" y="60" width="10" height="10" rx="2" fill="#22D3EE" />
        <rect x="46" y="60" width="10" height="10" rx="2" fill="#22D3EE" />
      </svg>
    );
  }
  return (
    <svg className="ship-card-svg" viewBox="0 0 80 80" aria-hidden="true">
      <polygon points="40,12 72,58 8,58" fill="#0E7490" />
      <polygon points="40,8 56,56 24,56" fill="#22D3EE" stroke="#F8FAFC" strokeWidth="2" />
      <circle cx="40" cy="34" r="7" fill="#0F172A" stroke="#A78BFA" strokeWidth="2" />
      <polygon points="33,58 47,58 40,72" fill="#FACC15" />
    </svg>
  );
}

export function TitleScreen({
  callsignId,
  callsignLabel,
  selectedShip,
  gradeLabel,
  onCycleCallsign,
  onSelectShip,
  onOpenParents,
  onLaunch,
}: Props) {
  const shipList: ShipId[] = ['interceptor', 'cruiser'];

  return (
    <div className="title-overlay">
      <div className="title-topbar">
        <button
          type="button"
          className="callsign-pill"
          onClick={onCycleCallsign}
          aria-label="Switch pilot callsign"
        >
          <span>{CALLSIGN_ICON[callsignId]}</span>
          <span>{callsignLabel}</span>
          <span className="callsign-grade">Gr. {gradeLabel}</span>
        </button>

        <button
          type="button"
          className="parents-btn"
          onClick={onOpenParents}
          aria-label="Parent settings and mastery"
        >
          🔒 Parents
        </button>
      </div>

      <div className="title-center">
        <h1 className="title-wordmark">MATH SURVIVORS</h1>
        <p className="title-tagline">Solve Math · Unleash Cosmic Overdrive!</p>

        <div className="ship-grid">
          {shipList.map((id) => {
            const cfg = SHIPS[id];
            const active = selectedShip === id;
            return (
              <button
                key={id}
                type="button"
                className={active ? 'ship-card ship-card-selected' : 'ship-card'}
                onClick={() => onSelectShip(id)}
                aria-pressed={active}
              >
                <ShipPreviewSvg shipId={id} />
                <span className="ship-card-name">{cfg.name}</span>
                <span className="ship-card-chips">
                  <span>{cfg.badgeText}</span>
                  <span>🛡️ ×{cfg.maxShields}</span>
                </span>
              </button>
            );
          })}
        </div>

        <button type="button" className="launch-cta" onClick={onLaunch}>
          ▶ LAUNCH GALAXY 1
        </button>
      </div>
    </div>
  );
}
