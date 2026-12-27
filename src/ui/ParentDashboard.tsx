import { useState } from 'react';
import type { GradeBand, InputMode, OpMode, TimerSetting } from '../math/types';
import { computeMasterySnapshot } from '../storage/mastery';
import type { GameSettings, ProfileSave } from '../storage/storage';

interface Props {
  settings: GameSettings;
  profile: ProfileSave;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

type TabId = 'settings' | 'mastery' | 'privacy';

const TIMER_OPTIONS: Array<{ label: string; value: TimerSetting }> = [
  { label: 'Untimed', value: null },
  { label: '15s', value: 15 },
  { label: '10s', value: 10 },
  { label: '7s', value: 7 },
  { label: '5s', value: 5 },
];

const GRADE_OPTIONS: Array<{ label: string; value: GradeBand }> = [
  { label: 'K', value: 'K' },
  { label: '1st', value: '1' },
  { label: '2nd', value: '2' },
  { label: '3rd', value: '3' },
];

const OP_OPTIONS: Array<{ label: string; value: OpMode }> = [
  { label: 'Add (+)', value: 'add' },
  { label: 'Sub (−)', value: 'sub' },
  { label: 'Mult (×)', value: 'mult' },
  { label: 'Mixed', value: 'mixed' },
];

const INPUT_OPTIONS: Array<{ label: string; value: InputMode }> = [
  { label: '4-Tile', value: 'tiles' },
  { label: 'Numpad', value: 'numpad' },
];

export function ParentDashboard({
  settings,
  profile,
  onUpdateSettings,
  onResetProgress,
  onClose,
}: Props) {
  const [tab, setTab] = useState<TabId>('settings');
  const [confirmReset, setConfirmReset] = useState(false);

  const mastery = computeMasterySnapshot(profile.factStats);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Parent Dashboard">
      <div className="parent-modal">
        <div className="parent-header">
          <h2>Parent Hub · {profile.callsign}</h2>
          <button type="button" className="parent-close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="parent-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'settings'}
            className={tab === 'settings' ? 'parent-tab parent-tab-active' : 'parent-tab'}
            onClick={() => setTab('settings')}
          >
            ⚙️ Settings
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'mastery'}
            className={tab === 'mastery' ? 'parent-tab parent-tab-active' : 'parent-tab'}
            onClick={() => setTab('mastery')}
          >
            📊 Mastery
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'privacy'}
            className={tab === 'privacy' ? 'parent-tab parent-tab-active' : 'parent-tab'}
            onClick={() => setTab('privacy')}
          >
            🛡️ Privacy
          </button>
        </div>

        <div className="parent-scroll-body">
          {tab === 'settings' && (
            <div className="settings-stack">
              <div className="setting-group">
                <span className="setting-label">Question Timer</span>
                <div className="pill-row">
                  {TIMER_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      className={settings.timerSec === opt.value ? 'pill-btn pill-btn-active' : 'pill-btn'}
                      onClick={() => onUpdateSettings({ timerSec: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-group">
                <span className="setting-label">Grade Band</span>
                <div className="pill-row">
                  {GRADE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={settings.grade === opt.value ? 'pill-btn pill-btn-active' : 'pill-btn'}
                      onClick={() => onUpdateSettings({ grade: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-group">
                <span className="setting-label">Operation Focus</span>
                <div className="pill-row">
                  {OP_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={settings.opMode === opt.value ? 'pill-btn pill-btn-active' : 'pill-btn'}
                      onClick={() => onUpdateSettings({ opMode: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-group">
                <span className="setting-label">Input Mode</span>
                <div className="pill-row">
                  {INPUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={settings.inputMode === opt.value ? 'pill-btn pill-btn-active' : 'pill-btn'}
                      onClick={() => onUpdateSettings({ inputMode: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-group">
                <span className="setting-label">Audio &amp; Comfort</span>
                <div className="toggle-row">
                  <button
                    type="button"
                    className={!settings.sfxMuted ? 'pill-btn pill-btn-active' : 'pill-btn'}
                    onClick={() => onUpdateSettings({ sfxMuted: !settings.sfxMuted })}
                  >
                    SFX: {settings.sfxMuted ? 'Off' : 'On'}
                  </button>
                  <button
                    type="button"
                    className={settings.voiceReadAloud ? 'pill-btn pill-btn-active' : 'pill-btn'}
                    onClick={() => onUpdateSettings({ voiceReadAloud: !settings.voiceReadAloud })}
                  >
                    Voice Read-Aloud: {settings.voiceReadAloud ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    className={settings.screenShake ? 'pill-btn pill-btn-active' : 'pill-btn'}
                    onClick={() => onUpdateSettings({ screenShake: !settings.screenShake })}
                  >
                    Screen Shake: {settings.screenShake ? 'On' : 'Off'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'mastery' && (
            <div className="mastery-stack">
              <div className="mastery-metrics">
                <div className="metric-card">
                  <span className="metric-label">Overall Accuracy</span>
                  <span className="metric-value">{mastery.overallAccuracyPct}%</span>
                  <span className="metric-sub">{mastery.totalAttempts} problems solved</span>
                </div>
                <div className="metric-card">
                  <span className="metric-label">Avg Response Speed</span>
                  <span className="metric-value">
                    {mastery.totalAttempts > 0 ? (mastery.avgResponseMs / 1000).toFixed(1) + 's' : '—'}
                  </span>
                  <span className="metric-sub">Best Wave: {profile.bestWave} / 10</span>
                </div>
              </div>

              <div className="fact-section">
                <h3>🌟 Top 5 Mastered Facts</h3>
                {mastery.topMastered.length === 0 ? (
                  <p className="empty-note">Complete a few problems to see mastered facts here.</p>
                ) : (
                  <div className="chip-row">
                    {mastery.topMastered.map((item) => (
                      <span key={item.factKey} className="fact-chip fact-chip-mastered">
                        {item.label} ({item.accuracyPct}%)
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="fact-section">
                <h3>🎯 Top 5 Needs Practice</h3>
                {mastery.needsPractice.length === 0 ? (
                  <p className="empty-note">No trouble facts yet — great flying!</p>
                ) : (
                  <div className="chip-row">
                    {mastery.needsPractice.map((item) => (
                      <span key={item.factKey} className="fact-chip fact-chip-practice">
                        {item.label} ({item.accuracyPct}%)
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="reset-row">
                {!confirmReset ? (
                  <button
                    type="button"
                    className="reset-btn"
                    onClick={() => setConfirmReset(true)}
                  >
                    Reset Local Progress ({profile.callsign})
                  </button>
                ) : (
                  <div className="reset-confirm">
                    <span>Clear {profile.callsign}&apos;s on-device stats?</span>
                    <button
                      type="button"
                      className="reset-btn reset-btn-danger"
                      onClick={() => {
                        onResetProgress();
                        setConfirmReset(false);
                      }}
                    >
                      Yes, Reset
                    </button>
                    <button
                      type="button"
                      className="pill-btn"
                      onClick={() => setConfirmReset(false)}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'privacy' && (
            <div className="privacy-card">
              <h3>🛡️ Zero-PII &amp; COPPA Clean Promise</h3>
              <p>
                Zero personal data collected. Zero ads. Zero third-party trackers. Zero external
                analytics, accounts, or logins.
              </p>
              <p>
                All math progress, mastery stats, preset callsigns (Comet, Nova, Bolt, Spark, Orbit, Blaze), and parent
                settings stay 100% offline in local storage on this device.
              </p>
              <p className="privacy-meta">
                Built for COPPA &amp; Apple Kids Category Guideline 1.3 compliance.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
