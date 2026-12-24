import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createArenaGame } from '../game/arenaScene';
import { soundEngine } from '../game/audio';
import { ArenaBridge, type ArenaSnapshot } from '../game/bridge';
import { PACING, type UpgradeId } from '../game/config';
import { isFastResponse } from '../math/generator';
import { createAdaptiveDeck, nextProblem, recordAnswer, type AdaptiveDeckState } from '../math/spacedRepetition';
import type { MathProblem } from '../math/types';
import { parseClassroomParams } from '../math/urlParams';
import {
  CALLSIGN_ORDER,
  loadSaveData,
  persistSaveData,
  recordFactAttempt,
  resetProfileProgress,
  type GameSettings,
  type SaveData,
  type ShipId,
} from '../storage/storage';
import { MathConsole } from './MathConsole';
import { ParentalGateModal } from './ParentalGateModal';
import { ParentDashboard } from './ParentDashboard';
import { TitleScreen } from './TitleScreen';
import { UpgradeModal } from './UpgradeModal';

export function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const classroomOverrides = useMemo(
    () => (typeof window !== 'undefined' ? parseClassroomParams(window.location.search) : {}),
    [],
  );

  // Active session settings merge saved parent defaults with whitelisted Classroom URL params
  const effectiveSettings: GameSettings = useMemo(
    () => ({
      ...saveData.settings,
      grade: classroomOverrides.grade ?? saveData.settings.grade,
      timerSec:
        classroomOverrides.timerSec !== undefined
          ? classroomOverrides.timerSec
          : saveData.settings.timerSec,
      opMode: classroomOverrides.opMode ?? saveData.settings.opMode,
    }),
    [saveData.settings, classroomOverrides],
  );

  const activeProfile = saveData.profiles[saveData.activeProfileId];

  const bridgeRef = useRef<ArenaBridge | null>(null);
  if (!bridgeRef.current) {
    bridgeRef.current = new ArenaBridge();
  }
  const bridge = bridgeRef.current;

  const [snapshot, setSnapshot] = useState<ArenaSnapshot>(() => bridge.getSnapshot());
  const [gateOpen, setGateOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [calloutText, setCalloutText] = useState<string | null>(null);
  const [evoText, setEvoText] = useState<string | null>(null);
  const [flashActive, setFlashActive] = useState(false);

  const deckRef = useRef<AdaptiveDeckState>(createAdaptiveDeck(1));
  const [currentProblem, setCurrentProblem] = useState<MathProblem>(() => {
    const first = nextProblem(deckRef.current, effectiveSettings.grade, effectiveSettings.opMode);
    deckRef.current = first.state;
    return first.problem;
  });

  const arenaMountRef = useRef<HTMLDivElement | null>(null);

  // Sync audio mute state
  useEffect(() => {
    soundEngine.setMuted(effectiveSettings.sfxMuted);
  }, [effectiveSettings.sfxMuted]);

  // Subscribe to discrete ArenaBridge snapshots (zero 60fps re-renders)
  useEffect(() => {
    return bridge.subscribe((next) => {
      setSnapshot(next);
    });
  }, [bridge]);

  // Mount Phaser 4 arena once
  useEffect(() => {
    const container = arenaMountRef.current;
    if (!container) return;
    const game = createArenaGame(container, bridge);
    return () => {
      game.destroy(true);
    };
  }, [bridge]);

  // Overdrive 0.5s flash & callout badge
  useEffect(() => {
    if (snapshot.overdriveFlashNonce === 0) return;
    setFlashActive(true);
    setCalloutText(snapshot.lastBonusWasFast ? '⚡ 2× SPEED BONUS!' : '⚡ OVERDRIVE!');
    const flashT = window.setTimeout(() => setFlashActive(false), PACING.OVERDRIVE_FLASH_MS);
    const badgeT = window.setTimeout(() => setCalloutText(null), 1300);
    return () => {
      window.clearTimeout(flashT);
      window.clearTimeout(badgeT);
    };
  }, [snapshot.overdriveFlashNonce, snapshot.lastBonusWasFast]);

  // Lv3 Super Weapon Evolution celebration banner (1.6s non-blocking)
  useEffect(() => {
    if (!snapshot.evolutionBanner) return;
    setEvoText('🌟 SUPER WEAPON UNLOCKED! — ' + snapshot.evolutionBanner.name.toUpperCase());
    const t = window.setTimeout(() => setEvoText(null), 1600);
    return () => window.clearTimeout(t);
  }, [snapshot.evolutionBanner]);

  // Persist run rewards when mission ends
  const recordedOutcomeRef = useRef<string>('TITLE');
  useEffect(() => {
    if (
      (snapshot.phase === 'VICTORY' || snapshot.phase === 'DEFEAT') &&
      recordedOutcomeRef.current !== snapshot.phase
    ) {
      recordedOutcomeRef.current = snapshot.phase;
      setSaveData((prev) => {
        const pid = prev.activeProfileId;
        const prof = prev.profiles[pid];
        const next: SaveData = {
          ...prev,
          profiles: {
            ...prev.profiles,
            [pid]: {
              ...prof,
              starShards: prof.starShards + snapshot.starShardsEarned,
              runsCompleted: prof.runsCompleted + (snapshot.phase === 'VICTORY' ? 1 : 0),
              bestWave: Math.max(prof.bestWave, snapshot.wave),
            },
          },
        };
        return persistSaveData(next);
      });
    } else if (snapshot.phase === 'PLAYING') {
      recordedOutcomeRef.current = 'PLAYING';
    }
  }, [snapshot.phase, snapshot.starShardsEarned, snapshot.wave]);

  const drawNextProblem = useCallback(
    (grade = effectiveSettings.grade, opMode = effectiveSettings.opMode) => {
      const drawn = nextProblem(deckRef.current, grade, opMode);
      deckRef.current = drawn.state;
      setCurrentProblem(drawn.problem);
    },
    [effectiveSettings.grade, effectiveSettings.opMode],
  );

  const handleLaunch = () => {
    soundEngine.unlock();
    deckRef.current = createAdaptiveDeck(1);
    drawNextProblem();
    bridge.startRun(activeProfile.selectedShip, effectiveSettings.screenShake);
  };

  const handleCycleCallsign = () => {
    soundEngine.unlock();
    setSaveData((prev) => {
      const idx = CALLSIGN_ORDER.indexOf(prev.activeProfileId);
      const nextId = CALLSIGN_ORDER[(idx + 1) % CALLSIGN_ORDER.length];
      return persistSaveData({ ...prev, activeProfileId: nextId });
    });
  };

  const handleSelectShip = (shipId: ShipId) => {
    soundEngine.unlock();
    setSaveData((prev) => {
      const pid = prev.activeProfileId;
      return persistSaveData({
        ...prev,
        profiles: {
          ...prev.profiles,
          [pid]: {
            ...prev.profiles[pid],
            selectedShip: shipId,
          },
        },
      });
    });
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setSaveData((prev) => {
      const nextSettings: GameSettings = { ...prev.settings, ...patch };
      if (patch.screenShake !== undefined) {
        bridge.setScreenShake(patch.screenShake);
      }
      if (patch.grade !== undefined || patch.opMode !== undefined) {
        deckRef.current = createAdaptiveDeck(1);
        const drawn = nextProblem(deckRef.current, nextSettings.grade, nextSettings.opMode);
        deckRef.current = drawn.state;
        setCurrentProblem(drawn.problem);
      }
      return persistSaveData({
        ...prev,
        settings: nextSettings,
      });
    });
  };

  const handleResetProgress = () => {
    setSaveData((prev) => persistSaveData(resetProfileProgress(prev, prev.activeProfileId)));
  };

  const handleMathResolved = (correct: boolean, elapsedMs: number) => {
    soundEngine.unlock();
    const fast = correct && isFastResponse(effectiveSettings.grade, elapsedMs);
    deckRef.current = recordAnswer(deckRef.current, currentProblem, correct, fast);

    setSaveData((prev) =>
      persistSaveData(recordFactAttempt(prev, currentProblem.factKey, correct, elapsedMs)),
    );

    if (correct) {
      bridge.onMathCorrect(fast);
    } else {
      bridge.onMathWrong();
    }
    drawNextProblem();
  };

  const handleUpgradeSelect = (id: UpgradeId) => {
    soundEngine.unlock();
    bridge.applyUpgrade(id);
  };

  const toggleMute = () => {
    soundEngine.unlock();
    handleUpdateSettings({ sfxMuted: !saveData.settings.sfxMuted });
  };

  const togglePause = () => {
    soundEngine.unlock();
    bridge.setPaused(!snapshot.paused);
  };

  const xpPct = Math.min(100, Math.round((snapshot.xp / Math.max(1, snapshot.xpToNextLevel)) * 100));
  const overdrivePct = Math.min(
    100,
    Math.round(((snapshot.overdriveRemainingSec * 1000) / PACING.OVERDRIVE_DURATION_MS) * 100),
  );
  const inMission = snapshot.phase !== 'TITLE';

  return (
    <div className="game-shell">
      <div className={inMission ? 'arena-viewport' : 'arena-viewport arena-viewport-full'}>
        <div ref={arenaMountRef} className="phaser-host" />

        {inMission && (
          <header className="arena-hud">
            <div className="hud-left">
              <div className="shield-row" aria-label={'Shields: ' + snapshot.shields + ' of ' + snapshot.maxShields}>
                {Array.from({ length: snapshot.maxShields }).map((_, idx) => (
                  <span
                    key={idx}
                    className={idx < snapshot.shields ? 'shield-pip shield-pip-full' : 'shield-pip shield-pip-cracked'}
                  >
                    🛡️
                  </span>
                ))}
              </div>
              {snapshot.bossHpRatio !== null ? (
                <div className="boss-bar-wrap">
                  <span className="boss-label">👑 GALAXY BOSS</span>
                  <div className="boss-bar-track">
                    <div
                      className="boss-bar-fill"
                      style={{ width: Math.round(snapshot.bossHpRatio * 100) + '%' }}
                    />
                  </div>
                </div>
              ) : (
                <span className="wave-pill">
                  Wave {snapshot.wave} / {snapshot.maxWaves}
                </span>
              )}
            </div>

            <div className="hud-center">
              <span className="lvl-badge">Lv.{snapshot.level}</span>
              <div className="xp-track">
                <div className="xp-fill" style={{ width: xpPct + '%' }} />
              </div>
            </div>

            <div className="hud-right">
              {snapshot.overdriveActive && (
                <span className="overdrive-badge">⚡ {Math.ceil(snapshot.overdriveRemainingSec)}s</span>
              )}
              <button
                type="button"
                className="hud-icon-btn"
                onClick={toggleMute}
                aria-label={effectiveSettings.sfxMuted ? 'Unmute sound' : 'Mute sound'}
              >
                {effectiveSettings.sfxMuted ? '🔇' : '🔊'}
              </button>
              <button
                type="button"
                className="hud-icon-btn"
                onClick={togglePause}
                aria-label={snapshot.paused ? 'Resume game' : 'Pause game'}
              >
                {snapshot.paused ? '▶' : '⏸'}
              </button>
            </div>
          </header>
        )}

        {calloutText && <div className="arena-callout">{calloutText}</div>}
        {evoText && <div className="evolution-banner">{evoText}</div>}

        {snapshot.phase === 'TITLE' && (
          <TitleScreen
            callsignId={saveData.activeProfileId}
            callsignLabel={activeProfile.callsign}
            selectedShip={activeProfile.selectedShip}
            gradeLabel={effectiveSettings.grade}
            onCycleCallsign={handleCycleCallsign}
            onSelectShip={handleSelectShip}
            onOpenParents={() => setGateOpen(true)}
            onLaunch={handleLaunch}
          />
        )}
      </div>

      {inMission && (
        <>
          <div className={flashActive ? 'overdrive-seam overdrive-seam-flash' : 'overdrive-seam'}>
            <div
              className="overdrive-seam-fill"
              style={{ width: snapshot.overdriveActive ? overdrivePct + '%' : '0%' }}
            />
          </div>

          <MathConsole
            problem={currentProblem}
            inputMode={effectiveSettings.inputMode}
            timerSec={effectiveSettings.timerSec}
            voiceReadAloud={effectiveSettings.voiceReadAloud}
            showHint={deckRef.current.showVisualHint}
            disabled={snapshot.phase !== 'PLAYING' || snapshot.paused}
            onResolved={handleMathResolved}
          />
        </>
      )}

      {snapshot.phase === 'UPGRADE_PICK' && snapshot.pendingUpgradeChoices && (
        <UpgradeModal options={snapshot.pendingUpgradeChoices} onSelect={handleUpgradeSelect} />
      )}

      {snapshot.paused && snapshot.phase === 'PLAYING' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Game paused">
          <div className="outcome-card">
            <h2>⏸ Mission Paused</h2>
            <div className="outcome-actions">
              <button type="button" className="launch-cta" onClick={togglePause}>
                ▶ Resume
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => bridge.returnToTitle()}
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {(snapshot.phase === 'VICTORY' || snapshot.phase === 'DEFEAT') && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Mission summary">
          <div className="outcome-card">
            <h2>
              {snapshot.phase === 'VICTORY' ? '🏆 GALAXY 1 CLEARED!' : '🛡️ SHIELDS DEPLETED'}
            </h2>
            <p className="outcome-sub">
              {snapshot.phase === 'VICTORY'
                ? 'Nebula Dreadnought defeated! Amazing math flying!'
                : 'Great practice, pilot! Recharge and fly again.'}
            </p>
            <div className="outcome-stats">
              <div className="stat-chip">Wave {snapshot.wave} / {snapshot.maxWaves}</div>
              <div className="stat-chip">⭐ +{snapshot.starShardsEarned} Shards</div>
              <div className="stat-chip">🛸 {snapshot.enemiesDefeated} Cleared</div>
            </div>
            <div className="outcome-actions">
              <button type="button" className="launch-cta" onClick={handleLaunch}>
                ▶ Fly Again
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => bridge.returnToTitle()}
              >
                Ship Hangar
              </button>
            </div>
          </div>
        </div>
      )}

      {gateOpen && (
        <ParentalGateModal
          onPass={() => {
            setGateOpen(false);
            setDashboardOpen(true);
          }}
          onCancel={() => setGateOpen(false)}
        />
      )}

      {dashboardOpen && (
        <ParentDashboard
          settings={saveData.settings}
          profile={activeProfile}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => setDashboardOpen(false)}
        />
      )}
    </div>
  );
}
