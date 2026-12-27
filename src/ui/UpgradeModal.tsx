import type { UpgradeId } from '../game/config';
import type { UpgradeOption } from '../game/upgrades';

interface Props {
  options: UpgradeOption[];
  onSelect: (upgradeId: UpgradeId) => void;
}

function UpgradeIcon({ id, accent }: { id: UpgradeId; accent: string }) {
  switch (id) {
    case 'plasma':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <rect x="17" y="10" width="9" height="44" rx="4" fill={accent} />
          <rect x="38" y="10" width="9" height="44" rx="4" fill={accent} />
          <rect x="20" y="14" width="3" height="36" fill="#F8FAFC" />
          <rect x="41" y="14" width="3" height="36" fill="#F8FAFC" />
        </svg>
      );
    case 'missiles':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <polygon points="32,6 45,38 19,38" fill={accent} />
          <polygon points="19,36 12,48 25,44" fill="#FACC15" />
          <polygon points="45,36 52,48 39,44" fill="#FACC15" />
          <circle cx="32" cy="48" r="7" fill="#FEF08A" />
        </svg>
      );
    case 'drones':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="20" fill="none" stroke={accent} strokeWidth="3" strokeDasharray="6 4" />
          <circle cx="32" cy="12" r="7" fill={accent} />
          <circle cx="50" cy="42" r="7" fill={accent} />
          <circle cx="14" cy="42" r="7" fill={accent} />
          <circle cx="32" cy="32" r="5" fill="#F8FAFC" />
        </svg>
      );
    case 'lightning':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <polygon points="36,6 14,35 30,35 24,58 50,27 34,27" fill={accent} stroke="#F8FAFC" strokeWidth="2" />
        </svg>
      );
    case 'nova':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="24" fill="none" stroke={accent} strokeWidth="4" />
          <circle cx="32" cy="32" r="14" fill="none" stroke="#FACC15" strokeWidth="3" />
          <circle cx="32" cy="32" r="6" fill="#F8FAFC" />
        </svg>
      );
    case 'frost':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <line x1="32" y1="8" x2="32" y2="56" stroke={accent} strokeWidth="4" strokeLinecap="round" />
          <line x1="11" y1="20" x2="53" y2="44" stroke={accent} strokeWidth="4" strokeLinecap="round" />
          <line x1="53" y1="20" x2="11" y2="44" stroke={accent} strokeWidth="4" strokeLinecap="round" />
          <polygon points="32,20 42,32 32,44 22,32" fill="#E0F2FE" stroke={accent} strokeWidth="2" />
        </svg>
      );
    case 'magnet':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <path
            d="M16 14 V34 A16 16 0 0 0 48 34 V14"
            fill="none"
            stroke={accent}
            strokeWidth="9"
            strokeLinecap="round"
          />
          <rect x="11" y="10" width="10" height="10" rx="2" fill="#F8FAFC" />
          <rect x="43" y="10" width="10" height="10" rx="2" fill="#F8FAFC" />
        </svg>
      );
    case 'shield':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <path
            d="M32 8 L52 16 V32 C52 44 43 52 32 56 C21 52 12 44 12 32 V16 Z"
            fill={accent}
            fillOpacity="0.25"
            stroke={accent}
            strokeWidth="3.5"
          />
          <rect x="29" y="21" width="6" height="20" rx="2" fill="#F8FAFC" />
          <rect x="22" y="28" width="20" height="6" rx="2" fill="#F8FAFC" />
        </svg>
      );
    case 'boss_beam':
    default:
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <polygon points="32,6 42,54 22,54" fill={accent} />
          <polygon points="32,12 36,52 28,52" fill="#FEF08A" />
          <circle cx="32" cy="14" r="7" fill="#F8FAFC" stroke={accent} strokeWidth="2.5" />
        </svg>
      );
  }
}

export function UpgradeModal({ options, onSelect }: Props) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Pick an upgrade">
      <div className="upgrade-sheet">
        <h2 className="upgrade-title">⭐ PICK AN UPGRADE!</h2>
        <div className="upgrade-grid">
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={opt.isEvolution ? 'upgrade-card upgrade-card-evolve' : 'upgrade-card'}
              style={{ borderColor: opt.isEvolution ? '#FACC15' : opt.accentHex }}
              onClick={() => onSelect(opt.id)}
            >
              {opt.isEvolution && <span className="evolve-pill">✨ SUPER EVOLVE!</span>}
              <UpgradeIcon id={opt.id} accent={opt.isEvolution ? '#FACC15' : opt.accentHex} />
              <span className="upgrade-label">{opt.label}</span>
              <span className="upgrade-stars" aria-label={'Level ' + opt.nextLevel + ' of ' + opt.maxLevel}>
                {Array.from({ length: opt.maxLevel }).map((_, i) => {
                  const starIdx = i + 1;
                  const filled = starIdx <= opt.currentLevel;
                  const nextStar = starIdx === opt.nextLevel && opt.nextLevel > opt.currentLevel;
                  return (
                    <span
                      key={starIdx}
                      className={
                        nextStar
                          ? 'star-pip star-pip-next'
                          : filled
                            ? 'star-pip star-pip-filled'
                            : 'star-pip'
                      }
                    >
                      {filled || nextStar ? '★' : '☆'}
                    </span>
                  );
                })}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
