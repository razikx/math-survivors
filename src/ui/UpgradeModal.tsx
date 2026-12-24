import type { UpgradeId } from '../game/config';
import type { UpgradeOption } from '../game/upgrades';

interface Props {
  options: UpgradeOption[];
  onSelect: (id: UpgradeId) => void;
}

function UpgradeIcon({ id, accent }: { id: UpgradeId; accent: string }) {
  switch (id) {
    case 'plasma':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <rect x="17" y="10" width="9" height="44" rx="4.5" fill={accent} />
          <rect x="38" y="10" width="9" height="44" rx="4.5" fill={accent} />
          <rect x="20" y="14" width="3" height="36" rx="1.5" fill="#F8FAFC" />
          <rect x="41" y="14" width="3" height="36" rx="1.5" fill="#F8FAFC" />
        </svg>
      );
    case 'missiles':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <polygon points="32,8 46,34 32,28 18,34" fill={accent} />
          <polygon points="32,30 40,52 32,46 24,52" fill="#FACC15" />
          <circle cx="32" cy="24" r="4" fill="#0F172A" />
        </svg>
      );
    case 'drones':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="20" fill="none" stroke={accent} strokeWidth="3" strokeDasharray="6 5" />
          <circle cx="32" cy="12" r="7" fill={accent} />
          <circle cx="50" cy="42" r="7" fill={accent} />
          <circle cx="14" cy="42" r="7" fill={accent} />
          <circle cx="32" cy="32" r="6" fill="#FACC15" />
        </svg>
      );
    case 'lightning':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <polygon points="36,6 14,36 30,36 24,58 50,26 34,26" fill={accent} stroke="#F8FAFC" strokeWidth="2" />
        </svg>
      );
    case 'nova':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="23" fill="none" stroke={accent} strokeWidth="4" />
          <circle cx="32" cy="32" r="14" fill="none" stroke="#FACC15" strokeWidth="3" />
          <circle cx="32" cy="32" r="6" fill="#F8FAFC" />
        </svg>
      );
    case 'support':
      return (
        <svg className="upgrade-icon" viewBox="0 0 64 64" aria-hidden="true">
          <path
            d="M32 8 L52 18 V34 C52 46 42 54 32 58 C22 54 12 46 12 34 V18 Z"
            fill="none"
            stroke={accent}
            strokeWidth="4.5"
          />
          <rect x="29" y="21" width="6" height="22" rx="2" fill="#FACC15" />
          <rect x="21" y="29" width="22" height="6" rx="2" fill="#FACC15" />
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
              {opt.isEvolution && <span className="evolve-pill">✨ EVOLVE!</span>}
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
