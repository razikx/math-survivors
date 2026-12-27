import { useState } from 'react';
import { SHIP_ORDER, SHIPS } from '../game/config';
import {
  GALAXIES,
  GALAXY_ORDER,
  getMissionConfig,
  isMissionUnlocked,
  type GalaxyId,
  type MissionId,
} from '../game/galaxies';
import type { GradeBand } from '../math/types';
import {
  CALLSIGN_ORDER,
  MAX_LOCAL_PROFILES,
  PRESET_CALLSIGNS,
  type CallsignId,
  type ProfileSave,
  type SaveData,
  type ShipId,
} from '../storage/storage';

interface Props {
  saveData: SaveData;
  activeProfile: ProfileSave;
  effectiveGrade: GradeBand;
  onSelectProfile: (id: CallsignId) => void;
  onAddProfile: (id: CallsignId, grade: GradeBand) => void;
  onSelectMission: (missionId: MissionId) => void;
  onUnlockGalaxy: (galaxyId: GalaxyId) => void;
  onSelectOrUnlockShip: (shipId: ShipId) => void;
  onOpenParents: () => void;
  onLaunch: () => void;
}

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
  if (shipId === 'comet') {
    return (
      <svg className="ship-card-svg" viewBox="0 0 80 80" aria-hidden="true">
        <polygon points="40,8 70,62 10,62" fill="#C2410C" />
        <polygon points="40,6 56,54 24,54" fill="#FB923C" stroke="#FEF08A" strokeWidth="2.2" />
        <circle cx="40" cy="32" r="6" fill="#0F172A" stroke="#FEF08A" strokeWidth="2" />
        <polygon points="31,60 49,60 40,75" fill="#FEF08A" />
      </svg>
    );
  }
  if (shipId === 'carrier') {
    return (
      <svg className="ship-card-svg" viewBox="0 0 80 80" aria-hidden="true">
        <rect x="10" y="24" width="18" height="36" rx="4" fill="#065F46" />
        <rect x="52" y="24" width="18" height="36" rx="4" fill="#065F46" />
        <polygon points="40,10 64,56 16,56" fill="#34D399" stroke="#38BDF8" strokeWidth="2.2" />
        <circle cx="40" cy="36" r="8" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
        <circle cx="19" cy="38" r="4" fill="#38BDF8" />
        <circle cx="61" cy="38" r="4" fill="#38BDF8" />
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

const GRADES: readonly GradeBand[] = ['K', '1', '2', '3'];

export function TitleScreen({
  saveData,
  activeProfile,
  effectiveGrade,
  onSelectProfile,
  onAddProfile,
  onSelectMission,
  onUnlockGalaxy,
  onSelectOrUnlockShip,
  onOpenParents,
  onLaunch,
}: Props) {
  const [activeTab, setActiveTab] = useState<'galaxies' | 'hangar'>('galaxies');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [newPilotId, setNewPilotId] = useState<CallsignId>('bolt');
  const [newPilotGrade, setNewPilotGrade] = useState<GradeBand>('1');

  const availablePresets = CALLSIGN_ORDER.filter(
    (id) => saveData.rosterIds.indexOf(id) === -1,
  );
  const canAddPilot =
    saveData.rosterIds.length < MAX_LOCAL_PROFILES && availablePresets.length > 0;

  const selectedMission = getMissionConfig(activeProfile.selectedMissionId);
  const selectedGalaxy = GALAXIES[selectedMission.galaxyId];

  const openPilotPicker = () => {
    if (availablePresets.length > 0) {
      setNewPilotId(availablePresets[0]);
    }
    setNewPilotGrade('1');
    setPickerOpen(true);
  };

  const confirmAddPilot = () => {
    onAddProfile(newPilotId, newPilotGrade);
    setPickerOpen(false);
  };

  return (
    <div className="title-overlay">
      <div className="title-topbar">
        <div className="profile-strip" role="group" aria-label="Switch pilot profile">
          {saveData.rosterIds.map((pid) => {
            const prof = saveData.profiles[pid];
            const isActive = pid === saveData.activeProfileId;
            const gradeBadge = isActive ? effectiveGrade : prof.settings.grade;
            return (
              <button
                key={pid}
                type="button"
                className={isActive ? 'profile-chip profile-chip-active' : 'profile-chip'}
                onClick={() => onSelectProfile(pid)}
                aria-pressed={isActive}
              >
                <span aria-hidden="true">{prof.avatarIcon}</span>
                <span className="profile-chip-name">{prof.callsign}</span>
                <span className="callsign-grade">Gr. {gradeBadge}</span>
              </button>
            );
          })}
          {canAddPilot && (
            <button
              type="button"
              className="profile-chip profile-chip-add"
              onClick={openPilotPicker}
              aria-label="Add sibling pilot"
            >
              + Pilot
            </button>
          )}
        </div>

        <div className="title-topbar-right">
          <div className="shards-pill" aria-label={activeProfile.starShards + ' Star Shards'}>
            <span>💎</span>
            <span className="shards-value">{activeProfile.starShards}</span>
          </div>
          <button
            type="button"
            className="parents-btn"
            onClick={onOpenParents}
            aria-label="Parent settings and mastery"
          >
            🔒 Parents
          </button>
        </div>
      </div>

      <div className="title-center">
        <h1 className="title-wordmark">MATH SURVIVORS</h1>

        <div className="hangar-tabs" role="tablist" aria-label="Mission and hangar selector">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'galaxies'}
            className={activeTab === 'galaxies' ? 'hangar-tab hangar-tab-active' : 'hangar-tab'}
            onClick={() => setActiveTab('galaxies')}
          >
            🌌 Galaxies
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'hangar'}
            className={activeTab === 'hangar' ? 'hangar-tab hangar-tab-active' : 'hangar-tab'}
            onClick={() => setActiveTab('hangar')}
          >
            🚀 Ship Hangar
          </button>
        </div>

        {activeTab === 'galaxies' ? (
          <div className="galaxy-grid">
            {GALAXY_ORDER.map((gid) => {
              const galaxy = GALAXIES[gid];
              const unlocked = activeProfile.unlockedGalaxies.indexOf(gid) !== -1;
              const canAfford = activeProfile.starShards >= galaxy.unlockCost;
              const isSelectedGalaxy = selectedMission.galaxyId === gid;

              return (
                <div
                  key={gid}
                  className={isSelectedGalaxy ? 'galaxy-card galaxy-card-active' : 'galaxy-card'}
                  style={{ borderColor: isSelectedGalaxy ? galaxy.accentHex : undefined }}
                >
                  <div className="galaxy-card-head">
                    <span className="galaxy-card-icon" aria-hidden="true">
                      {galaxy.icon}
                    </span>
                    <span className="galaxy-card-name">{galaxy.name}</span>
                  </div>

                  {unlocked ? (
                    <div className="mission-row">
                      {galaxy.missions.map((m) => {
                        const mUnlocked = isMissionUnlocked(
                          m.id,
                          activeProfile.unlockedGalaxies,
                          activeProfile.completedMissions,
                        );
                        const isSelected = activeProfile.selectedMissionId === m.id;
                        const stars = activeProfile.missionStars[m.id] || 0;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            disabled={!mUnlocked}
                            className={
                              isSelected
                                ? 'mission-btn mission-btn-active'
                                : mUnlocked
                                  ? 'mission-btn'
                                  : 'mission-btn mission-btn-locked'
                            }
                            onClick={() => onSelectMission(m.id)}
                            aria-pressed={isSelected}
                          >
                            <span className="mission-code">
                              {m.code}
                              {m.index === 3 ? ' 👑' : ''}
                            </span>
                            <span className="mission-status">
                              {!mUnlocked ? '🔒' : stars > 0 ? '★'.repeat(stars) : 'Play'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      className={
                        canAfford ? 'unlock-btn unlock-btn-ready' : 'unlock-btn unlock-btn-muted'
                      }
                      onClick={() => onUnlockGalaxy(gid)}
                    >
                      💎 Unlock · {galaxy.unlockCost}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="ship-grid ship-grid-four">
            {SHIP_ORDER.map((id) => {
              const cfg = SHIPS[id];
              const unlocked = activeProfile.unlockedShips.indexOf(id) !== -1;
              const equipped = activeProfile.selectedShip === id;
              const canAfford = activeProfile.starShards >= cfg.unlockCost;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={!unlocked && !canAfford}
                  className={
                    equipped
                      ? 'ship-card ship-card-selected'
                      : unlocked
                        ? 'ship-card'
                        : canAfford
                          ? 'ship-card ship-card-unlockable'
                          : 'ship-card ship-card-locked'
                  }
                  onClick={() => onSelectOrUnlockShip(id)}
                  aria-pressed={equipped}
                >
                  <ShipPreviewSvg shipId={id} />
                  <span className="ship-card-name">{cfg.name}</span>
                  <span className="ship-card-chips">
                    <span>{cfg.badgeText}</span>
                    <span>🛡️ ×{cfg.maxShields}</span>
                  </span>
                  <span
                    className={
                      equipped
                        ? 'ship-status ship-status-equipped'
                        : unlocked
                          ? 'ship-status'
                          : canAfford
                            ? 'ship-status ship-status-ready'
                            : 'ship-status ship-status-locked'
                    }
                  >
                    {equipped
                      ? '✓ Equipped'
                      : unlocked
                        ? 'Select'
                        : '💎 Unlock · ' + cfg.unlockCost}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <button type="button" className="launch-cta" onClick={onLaunch}>
          ▶ LAUNCH {selectedGalaxy.name.toUpperCase()} · {selectedMission.code}
        </button>
      </div>

      {pickerOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Add pilot">
          <div className="pilot-picker-card">
            <h2 className="pilot-picker-title">🚀 Pick a Preset Pilot</h2>
            <div className="preset-grid">
              {availablePresets.map((pid) => {
                const preset = PRESET_CALLSIGNS[pid];
                const chosen = newPilotId === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    className={chosen ? 'preset-btn preset-btn-active' : 'preset-btn'}
                    onClick={() => setNewPilotId(pid)}
                    aria-pressed={chosen}
                  >
                    <span>{preset.icon}</span>
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="preset-grade-row">
              {GRADES.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={newPilotGrade === g ? 'pill-btn pill-btn-active' : 'pill-btn'}
                  onClick={() => setNewPilotGrade(g)}
                >
                  Gr. {g}
                </button>
              ))}
            </div>
            <div className="pilot-picker-actions">
              <button type="button" className="launch-cta" onClick={confirmAddPilot}>
                Add Pilot
              </button>
              <button type="button" className="secondary-btn" onClick={() => setPickerOpen(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
