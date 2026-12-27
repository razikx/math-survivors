import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createArenaGame } from '../game/arenaScene';
import { soundEngine, stopSpeaking } from '../game/audio';
import { ArenaBridge, type ArenaSnapshot } from '../game/bridge';
import { PACING, type UpgradeId } from '../game/config';
import {
  GALAXIES,
  getMissionConfig,
  getNextMissionId,
  type GalaxyId,
  type MissionId,
} from '../game/galaxies';
import { isFastResponse } from '../math/generator';
import { createAdaptiveDeck, nextProblem, recordAnswer, type AdaptiveDeckState } from '../math/spacedRepetition';
import type { GradeBand, MathProblem } from '../math/types';
import { parseClassroomParams } from '../math/urlParams';
import {
  addRosterProfile,
  loadSaveData,
  persistSaveData,
  recordFactAttempt,
  resetProfileProgress,
  unlockGalaxy,
  unlockShip,
  type CallsignId,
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

  const activeProfile = saveData.profiles[saveData.activeProfileId];

  // Merge active profile's saved settings with strictly whitelisted Classroom URL params
  const effectiveSettings: GameSettings = useMemo(
    () => ({
      ...activeProfile.settings,
      grade: classroomOverrides.grade ?? activeProfile.settings.grade,
      timerSec:
        classroomOverrides.timerSec !== undefined
          ? classroomOverrides.timerSec
          : activeProfile.settings.timerSec,
      opMode: classroomOverrides.opMode ?? activeProfile.settings.opMode,
      inputMode: classroomOverrides.inputMode ?? activeProfile.settings.inputMode,
    }),
    [activeProfile.settings, classroomOverrides],
  );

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
  const [bossWarning, setBossWarning] = useState<{ name: string; subtitle: string } | null>(null);
  const [flashActive, setFlashActive] = useState(false);

  // Per-run math accuracy & best streak for Mission Victory summary
  const [runStats, setRunStats] = useState({ attempts: 0, correct: 0, bestStreak: 0, curStreak: 0 });

  const deckRef = useRef<AdaptiveDeckState>(createAdaptiveDeck(1));
  const [currentProblem, setCurrentProblem] = useState<MathProblem>(() => {
    const first = nextProblem(deckRef.current, effectiveSettings.grade, effectiveSettings.opMode);
    deckRef.current = first.state;
    return first.problem;
  });

  const arenaMountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    soundEngine.setMuted(effectiveSettings.sfxMuted);
  }, [effectiveSettings.sfxMuted]);

  useEffect(() => {
    return bridge.subscribe((next) => {
      setSnapshot(next);
    });
  }, [bridge]);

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
    setEvoText('🌟 SUPER WEAPON! ' + snapshot.evolutionBanner.name.toUpperCase());
    const t = window.setTimeout(() => setEvoText(null), 1600);
    return () => window.clearTimeout(t);
  }, [snapshot.evolutionBanner]);

  // Non-blocking Boss Intro WARNING banner (2.2s)
  useEffect(() => {
    if (!snapshot.bossIntroBanner) return;
    setBossWarning({
      name: snapshot.bossIntroBanner.name,
      subtitle: snapshot.bossIntroBanner.subtitle,
    });
    const t = window.setTimeout(() => setBossWarning(null), 2200);
    return () => window.clearTimeout(t);
  }, [snapshot.bossIntroBanner]);

  // Persist run rewards, mission completion, and earned stars when mission ends
  const recordedOutcomeRef = useRef<string>('TITLE');
  useEffect(() => {
    if (
      (snapshot.phase === 'VICTORY' || snapshot.phase === 'DEFEAT') &&
      recordedOutcomeRef.current !== snapshot.phase
    ) {
      recordedOutcomeRef.current = snapshot.phase;
      stopSpeaking();
      const starsEarned: 1 | 2 | 3 =
        snapshot.shields >= snapshot.maxShields
          ? 3
          : snapshot.shields >= Math.ceil(snapshot.maxShields / 2)
            ? 2
            : 1;

      setSaveData((prev) => {
        const pid = prev.activeProfileId;
        const prof = prev.profiles[pid];
        const isWin = snapshot.phase === 'VICTORY';
        const completed =
          isWin && prof.completedMissions.indexOf(snapshot.missionId) === -1
            ? [...prof.completedMissions, snapshot.missionId]
            : prof.completedMissions;
        const prevStars = prof.missionStars[snapshot.missionId] || 0;
        const nextMissionStars = isWin
          ? {
              ...prof.missionStars,
              [snapshot.missionId]: Math.max(prevStars, starsEarned) as 1 | 2 | 3,
            }
          : prof.missionStars;

        const next: SaveData = {
          ...prev,
          profiles: {
            ...prev.profiles,
            [pid]: {
              ...prof,
              starShards: prof.starShards + snapshot.starShardsEarned,
              runsCompleted: prof.runsCompleted + (isWin ? 1 : 0),
              bestWave: Math.max(prof.bestWave, snapshot.wave),
              completedMissions: completed,
              missionStars: nextMissionStars,
            },
          },
        };
        return persistSaveData(next);
      });
    } else if (snapshot.phase === 'PLAYING') {
      recordedOutcomeRef.current = 'PLAYING';
    }
  }, [
    snapshot.phase,
    snapshot.starShardsEarned,
    snapshot.wave,
    snapshot.missionId,
    snapshot.shields,
    snapshot.maxShields,
  ]);

  const drawNextProblem = useCallback(
    (grade = effectiveSettings.grade, opMode = effectiveSettings.opMode) => {
      const drawn = nextProblem(deckRef.current, grade, opMode);
      deckRef.current = drawn.state;
      setCurrentProblem(drawn.problem);
    },
    [effectiveSettings.grade, effectiveSettings.opMode],
  );

  const launchMission = (missionId: MissionId) => {
    soundEngine.unlock();
    setRunStats({ attempts: 0, correct: 0, bestStreak: 0, curStreak: 0 });
    deckRef.current = createAdaptiveDeck(1);
    drawNextProblem();
    bridge.startRun(activeProfile.selectedShip, missionId, effectiveSettings.screenShake);
  };

  const handleLaunch = () => {
    launchMission(activeProfile.selectedMissionId);
  };

  const handleSelectProfile = (id: CallsignId) => {
    soundEngine.unlock();
    setSaveData((prev) => {
      const nextProf = prev.profiles[id];
      return persistSaveData({
        ...prev,
        activeProfileId: id,
        settings: { ...nextProf.settings },
      });
    });
  };

  const handleAddProfile = (id: CallsignId, grade: GradeBand) => {
    soundEngine.unlock();
    setSaveData((prev) => persistSaveData(addRosterProfile(prev, id, grade)));
  };

  const handleSelectMission = (missionId: MissionId) => {
    soundEngine.unlock();
    setSaveData((prev) => {
      const pid = prev.activeProfileId;
      return persistSaveData({
        ...prev,
        profiles: {
          ...prev.profiles,
          [pid]: {
            ...prev.profiles[pid],
            selectedMissionId: missionId,
          },
        },
      });
    });
  };

  const handleUnlockGalaxy = (galaxyId: GalaxyId) => {
    soundEngine.unlock();
    setSaveData((prev) => persistSaveData(unlockGalaxy(prev, galaxyId)));
  };

  const handleSelectOrUnlockShip = (shipId: ShipId) => {
    soundEngine.unlock();
    setSaveData((prev) => persistSaveData(unlockShip(prev, shipId)));
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setSaveData((prev) => {
      const pid = prev.activeProfileId;
      const prof = prev.profiles[pid];
      const nextSettings: GameSettings = { ...prof.settings, ...patch };
      if (patch.screenShake !== undefined) {
        bridge.setScreenShake(patch.screenShake);
      }
      if (patch.voiceReadAloud === false) {
        stopSpeaking();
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
        profiles: {
          ...prev.profiles,
          [pid]: {
            ...prof,
            settings: nextSettings,
          },
        },
      });
    });
  };

  const handleResetProgress = () => {
    setSaveData((prev) => persistSaveData(resetProfileProgress(prev, prev.activeProfileId)));
  };

  const handleMathResolved = (correct: boolean, elapsedMs: number) => {
    const fast = correct && isFastResponse(effectiveSettings.grade, elapsedMs);
    deckRef.current = recordAnswer(deckRef.current, currentProblem, correct, fast);

    setRunStats((prev) => {
      const nextStreak = correct ? prev.curStreak + 1 : 0;
      return {
        attempts: prev.attempts + 1,
        correct: prev.correct + (correct ? 1 : 0),
        curStreak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
      };
    });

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

  const handlePickUpgrade = (upgradeId: UpgradeId) => {
    soundEngine.unlock();
    bridge.applyUpgrade(upgradeId);
  };

  const handleOpenParents = () => {
    soundEngine.unlock();
    if (snapshot.phase === 'PLAYING') {
      bridge.setPaused(true);
      stopSpeaking();
    }
    setGateOpen(true);
  };

  const handleGatePassed = () => {
    setGateOpen(false);
    setDashboardOpen(true);
  };

  const handleCloseDashboard = () => {
    setDashboardOpen(false);
    if (snapshot.phase === 'PLAYING' && snapshot.paused) {
      bridge.setPaused(false);
    }
  };

  const handleTogglePause = () => {
    const nextPaused = !snapshot.paused;
    if (nextPaused) stopSpeaking();
    bridge.setPaused(nextPaused);
  };

  const handleReturnTitle = () => {
    stopSpeaking();
    bridge.returnToTitle();
  };

  const handleNextMission = () => {
    const nextId = getNextMissionId(snapshot.missionId);
    if (!nextId) {
      handleReturnTitle();
      return;
    }
    const nextMission = getMissionConfig(nextId);
    const isNextGalaxyLocked =
      activeProfile.unlockedGalaxies.indexOf(nextMission.galaxyId) === -1;

    if (isNextGalaxyLocked) {
      handleReturnTitle();
      return;
    }

    handleSelectMission(nextId);
    launchMission(nextId);
  };

  const xpPct = Math.min(100, Math.round((snapshot.xp / Math.max(1, snapshot.xpToNextLevel)) * 100));
  const isTitle = snapshot.phase === 'TITLE';
  const currentMission = getMissionConfig(snapshot.missionId);
  const currentGalaxy = GALAXIES[currentMission.galaxyId];
  const nextMissionId = getNextMissionId(snapshot.missionId);
  const nextMissionCfg = nextMissionId ? getMissionConfig(nextMissionId) : null;
  const nextMissionAvailable =
    nextMissionCfg !== null &&
    activeProfile.unlockedGalaxies.indexOf(nextMissionCfg.galaxyId) !== -1;

  const victoryStars =
    snapshot.shields >= snapshot.maxShields
      ? 3
      : snapshot.shields >= Math.ceil(snapshot.maxShields / 2)
        ? 2
        : 1;
  const accuracyPct =
    runStats.attempts > 0 ? Math.round((runStats.correct / runStats.attempts) * 100) : 100;

  return (
    <div className="game-shell">
      <div
        className={isTitle ? 'arena-viewport arena-viewport-full' : 'arena-viewport'}
        style={
          !isTitle
            ? { backgroundColor: '#' + currentGalaxy.bgHex.toString(16).padStart(6, '0') }
            : undefined
        }
      >
        <div ref={arenaMountRef} className="phaser-host" />

        {flashActive && <div className="overdrive-flash-layer" aria-hidden="true" />}

        {!isTitle && (
          <header className="arena-hud">
            <div className="hud-left">
              <div className="shield-row" aria-label={snapshot.shields + ' shields remaining'}>
                {Array.from({ length: snapshot.maxShields }).map((_, i) => (
                  <span
                    key={i}
                    className={i < snapshot.shields ? 'shield-pip shield-pip-full' : 'shield-pip shield-pip-cracked'}
                  >
                    🛡️
                  </span>
                ))}
              </div>
              <div className="xp-pill" aria-label={'Level ' + snapshot.level}>
                <span className="lvl-badge">LV {snapshot.level}</span>
                <div className="xp-track">
                  <div className="xp-fill" style={{ width: xpPct + '%' }} />
                </div>
              </div>
            </div>

            <div className="hud-center">
              <span className="wave-pill">
                {currentMission.code} · WAVE {snapshot.wave}/{snapshot.maxWaves}
              </span>
              {snapshot.overdriveActive && (
                <span className="overdrive-badge">
                  ⚡ OVERDRIVE {snapshot.overdriveRemainingSec.toFixed(1)}s
                </span>
              )}
              {snapshot.streak >= 2 && <span className="streak-pill">🔥 ×{snapshot.streak}</span>}
            </div>

            <div className="hud-right">
              <button
                type="button"
                className="hud-icon-btn"
                onClick={handleTogglePause}
                aria-label={snapshot.paused ? 'Resume' : 'Pause'}
              >
                {snapshot.paused ? '▶' : '⏸'}
              </button>
              <button
                type="button"
                className="hud-icon-btn"
                onClick={handleOpenParents}
                aria-label="Parents"
              >
                🔒
              </button>
            </div>
          </header>
        )}

        {!isTitle && bossWarning && (
          <div className="boss-warning-banner" role="alert">
            <span>⚠️ WARNING — {bossWarning.name.toUpperCase()}</span>
          </div>
        )}

        {!isTitle && snapshot.bossHpRatio !== null && (
          <div className="boss-bar-wrap" aria-label={snapshot.bossName + ' health'}>
            <span className="boss-label">👑 {snapshot.bossName.toUpperCase()}</span>
            <div className="boss-bar-track">
              <div
                className="boss-bar-fill"
                style={{ width: Math.round(snapshot.bossHpRatio * 100) + '%' }}
              />
            </div>
          </div>
        )}

        {calloutText && !isTitle && <div className="arena-callout">{calloutText}</div>}
        {evoText && !isTitle && <div className="evolution-banner">{evoText}</div>}

        {isTitle && (
          <TitleScreen
            saveData={saveData}
            activeProfile={activeProfile}
            effectiveGrade={effectiveSettings.grade}
            onSelectProfile={handleSelectProfile}
            onAddProfile={handleAddProfile}
            onSelectMission={handleSelectMission}
            onUnlockGalaxy={handleUnlockGalaxy}
            onSelectOrUnlockShip={handleSelectOrUnlockShip}
            onOpenParents={handleOpenParents}
            onLaunch={handleLaunch}
          />
        )}

        {snapshot.paused && snapshot.phase === 'PLAYING' && !gateOpen && !dashboardOpen && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Game paused">
            <div className="outcome-card">
              <h2>⏸ PAUSED</h2>
              <div className="outcome-actions">
                <button type="button" className="launch-cta" onClick={handleTogglePause}>
                  ▶ Resume
                </button>
                <button type="button" className="secondary-btn" onClick={handleReturnTitle}>
                  🚀 Hangar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {!isTitle && (
        <MathConsole
          problem={currentProblem}
          inputMode={effectiveSettings.inputMode}
          timerSec={effectiveSettings.timerSec}
          voiceReadAloud={effectiveSettings.voiceReadAloud}
          showHint={deckRef.current.showVisualHint}
          disabled={
            snapshot.phase !== 'PLAYING' || snapshot.paused || gateOpen || dashboardOpen
          }
          onToggleVoice={() =>
            handleUpdateSettings({ voiceReadAloud: !effectiveSettings.voiceReadAloud })
          }
          onResolved={handleMathResolved}
        />
      )}

      {snapshot.phase === 'UPGRADE_PICK' && snapshot.pendingUpgradeChoices && (
        <UpgradeModal options={snapshot.pendingUpgradeChoices} onSelect={handlePickUpgrade} />
      )}

      {snapshot.phase === 'VICTORY' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Mission complete">
          <div className="victory-modal">
            <h2 className="victory-title">🏆 MISSION COMPLETE!</h2>
            <div className="victory-mission-pill">
              {currentGalaxy.icon} {currentGalaxy.name} · {currentMission.code}
            </div>
            <div className="victory-stars" aria-label={victoryStars + ' out of 3 stars'}>
              {[1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={idx <= victoryStars ? 'victory-star victory-star-on' : 'victory-star'}
                >
                  ★
                </span>
              ))}
            </div>
            <div className="victory-shards-pill">
              💎 +{snapshot.starShardsEarned} STAR SHARDS
            </div>
            <div className="victory-metrics">
              <div className="victory-metric">
                <span>🎯 {accuracyPct}% Accuracy</span>
              </div>
              <div className="victory-metric">
                <span>🔥 {runStats.bestStreak} Best Streak</span>
              </div>
            </div>
            <div className="outcome-actions">
              {nextMissionAvailable ? (
                <button type="button" className="launch-cta" onClick={handleNextMission}>
                  {currentMission.index === 3 ? '🌌 NEXT GALAXY' : '▶ NEXT MISSION'}
                </button>
              ) : (
                <button type="button" className="launch-cta" onClick={handleLaunch}>
                  ▶ PLAY AGAIN
                </button>
              )}
              <button type="button" className="secondary-btn" onClick={handleReturnTitle}>
                🚀 HANGAR
              </button>
            </div>
          </div>
        </div>
      )}

      {snapshot.phase === 'DEFEAT' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Mission ended">
          <div className="outcome-card">
            <h2>🛡️ SHIELDS DEPLETED</h2>
            <p className="outcome-sub">
              {currentMission.code} · Wave {snapshot.wave}/{snapshot.maxWaves} · 💎 +
              {snapshot.starShardsEarned} Star Shards
            </p>
            <div className="outcome-actions">
              <button type="button" className="launch-cta" onClick={handleLaunch}>
                ▶ Try Again
              </button>
              <button type="button" className="secondary-btn" onClick={handleReturnTitle}>
                🚀 Hangar
              </button>
            </div>
          </div>
        </div>
      )}

      {gateOpen && (
        <ParentalGateModal
          onPass={handleGatePassed}
          onCancel={() => {
            setGateOpen(false);
            if (snapshot.phase === 'PLAYING' && snapshot.paused) {
              bridge.setPaused(false);
            }
          }}
        />
      )}

      {dashboardOpen && (
        <ParentDashboard
          settings={activeProfile.settings}
          profile={activeProfile}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={handleCloseDashboard}
        />
      )}
    </div>
  );
}
