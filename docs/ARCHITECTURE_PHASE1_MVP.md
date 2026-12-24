# Math Survivors — Phase 1 Web MVP Technical Architecture Blueprint

Pragmatic, COPPA-clean, 60fps iPad Safari architecture for **Math Survivors (Phase 1 Web MVP)** (`/workspace/code/math-survivors/`), designed for instant static web playtesting today and zero-refactor Capacitor iOS packaging in Phase 3.

---

## 1. ADR-001: Engine Decision & React Overlay Bridge

### Engine Choice: **Phaser 4 (`phaser@^4.3.0`)**
- **Verified npm status:** `npm view phaser dist-tags` confirms **`4.3.0`** is the official stable `latest` release (past `4.0.0-rc.7`), shipping native ESM (`./dist/phaser.esm.js`), TypeScript definitions (`./types/phaser.d.ts`), and only `eventemitter3` as a runtime dependency.
- **Runtime configuration:** `Phaser.AUTO` (WebGL with automatic Canvas fallback), `Phaser.Scale.RESIZE`, `transparent: false`, procedural textures generated once in `Scene.create()` via `this.make.graphics({ add: false }).generateTexture(...)` — zero external image/font fetches and zero `ctx.roundRect()` usage.
- **Pragmatic Escape Hatch:** All Phaser calls are isolated behind `ArenaBridge` (`src/game/bridge.ts`). If an unexpected Safari 13–15 WebGL quirk surfaces during M1 smoke testing, swapping to `phaser@3.90.0` requires touching only `src/game/arenaScene.ts` with zero changes to `src/math/`, `src/storage/`, or `src/ui/`.
- **Runtime Dependencies:** `phaser`, `react`, `react-dom` only. Build target: Vite `['es2019', 'safari13']`, `base: process.env.CAPACITOR_BUILD === '1' ? './' : '/math-survivors/'` (GitHub Pages default at `https://razikx.github.io/math-survivors/`, instant `./` switch for Phase 3 Capacitor `webDir: 'dist'`).

### Zero-Re-Render React ↔ Phaser Bridge (`src/game/bridge.ts`)
React **never** re-renders per 60fps physics frame. Phaser runs its own loop in the top arena container; React subscribes only to discrete state transitions via `ArenaBridge`:

```ts
export interface ArenaSnapshot {
  phase: 'TITLE' | 'PLAYING' | 'UPGRADE_PICK' | 'VICTORY' | 'DEFEAT';
  shipId: ShipId;
  wave: number;                  // 1..10 (10 = Galaxy 1 Boss)
  maxWaves: 10;
  shields: number;
  maxShields: number;
  overdriveActive: boolean;
  overdriveRemainingSec: number; // Rounded to 0.5s or emitted on start/end + 1s ticks
  xp: number;
  xpToNextLevel: number;
  level: number;
  streak: number;
  bossHpRatio: number | null;    // null until Wave 10 Boss spawns
  pendingUpgradeChoices: UpgradeOption[] | null;
  starShardsEarned: number;
}
```
- **Commands (`React → Phaser`):** `startRun(shipId, settings)`, `onMathCorrect(isFastBonus: boolean)`, `onMathWrong()`, `applyUpgrade(upgradeId)`, `setPaused(paused: boolean)`, `setScreenShake(enabled: boolean)`.

### Folder Layout (`/workspace/code/math-survivors/`)
```text
public/
  boot-guard.js          # Safari 13+ fallback error surface before React mounts
  manifest.webmanifest   # Offline PWA metadata
  sw.js                  # Network-first HTML + cache-first hashed assets (math-survivors-v1)
src/
  game/
    config.ts            # Ships, waves, enemies, weapons, pacing constants
    bridge.ts            # Typed Event/Snapshot bus (Phaser <-> React)
    textures.ts          # Procedural vector-to-texture sprites (ships, enemies, gems, bolts)
    pools.ts             # Pre-allocated fixed-capacity ObjectPool (zero GC spikes)
    ai.ts                # Pure steering + projectile dodging vector solver
    upgrades.ts          # 6 MVP upgrades + Lv3 Super Weapon Evolutions
    arenaScene.ts        # Phaser 4 auto-battler scene (top 60-65% viewport)
    audio.ts             # Procedural Web Audio synth + optional Web Speech read-aloud
  math/
    types.ts             # GradeBand, OpMode, MathProblem, ReviewItem
    generator.ts         # Deterministic K-3 problem + smart distractor generator
    spacedRepetition.ts  # 3-fast-correct step-up, 2-miss step-back + 3-4 re-queue
    urlParams.ts         # Strict ?grade=&timer=&mode= Classroom URL whitelist parser
    parentalGate.ts      # Randomized adult hold + multiplication gate
  storage/
    storage.ts           # math-survivors:v1:save local-first zero-PII store + sanitizer
    mastery.ts           # On-Device Mastery Snapshot aggregator (accuracy, avg ms, top 5s)
  ui/
    App.tsx              # 100%/100vh/100dvh flex shell (top 62% arena, bottom 38% console)
    TitleScreen.tsx      # Ship selector (Interceptor / Cruiser), preset callsign, Launch
    MathConsole.tsx      # 4 big touch tiles (>=56x56px), Numpad toggle, anti-mash lockout
    TenFrameHint.tsx     # Pure SVG ten-frame / dot-group visual hint & 1.5s answer reveal
    UpgradeModal.tsx     # Pre-reader 1-of-3 cards (big icon + 2-3 word title + star pips)
    ParentalGateModal.tsx
    ParentDashboard.tsx  # Settings + On-Device Mastery Snapshot
    PrivacyModal.tsx     # Static COPPA / Apple Guideline 1.3 zero-data notice
    ErrorBoundary.tsx
tests/
  mathEngine.test.ts
  combatRules.test.ts
  securityStorage.test.ts
```

---

## 2. Auto-Battler Arena Architecture (Top 60–65%)

### Layout & Responsive Viewport
- Full-viewport column (`height: 100%; height: 100vh; height: 100dvh;`, zero CSS `inset:`), `touch-action: manipulation`, `user-select: none`.
- **Top 60–65%:** Phaser canvas. **Bottom 35–40%:** React Math Command Console so fingers never block combat. Primary layout: iPad landscape (`1024×768`), cleanly responsive on phone landscape (`844×390`) & portrait (`390×844`).

### Auto-Pilot & Projectile Dodging AI (`src/game/ai.ts`)
Pure deterministic steering function called on a fixed `1/60s` accumulator (`dt` clamped `<= 50ms`):
1. **Danger Repulsion (`radius = 110px`):** Sums perpendicular-evasion + away vectors from incoming enemy projectiles and nearby enemies.
2. **Soft Arena Bounds:** Smooth spring pull back into the safe inner box (`[12%..88%]` W/H) so the ship never corners itself.
3. **Gem Drift:** Gentle pull toward nearby XP gems when no threat is inside `110px`; during Overdrive, global Star Magnet pulls all gems at `420px/s`.

### Solve → Watch Payoff Pacing (Red Team Guardrail #1)
| Arena State | Trigger | Combat Intensity |
| :--- | :--- | :--- |
| **Calm Cruising** | Active question & `overdriveMs === 0` | `0.45×` spawn cadence, gentle auto-fire, low-contrast muzzle FX so a 6-year-old's eyes stay on the math console. |
| **Overdrive Payoff** | Correct answer | `0.5s` neon shockwave flash (`overdriveFlashMs = 500`) + **`10.0s` Overdrive** (`overdriveMs = 10000`): `2.4×` fire rate, rapid homing/drones, full-screen XP magnet, and **`2×` Speed Bonus XP** if answered fast (`<= 4.0s` K–1, `<= 3.5s` Gr. 2–3). |

### Ships, Waves, Boss & Upgrades
- **2 Starter Ships:**
  - `interceptor` (*Starter Interceptor*): `4` Energy Shields, `+15%` dodge speed, starts with Lv1 *Twin Blasters*.
  - `cruiser` (*Tank Cruiser*): `5` Energy Shields, `1.3×` magnet/nova radius, starts with Lv1 *Shield Drones*.
- **3 Enemy Types + 10 Waves + Galaxy 1 Boss (~3–4 min mission):**
  - `drone` (*Scout Drone* — nimble chaser), `asteroid` (*Drift Asteroid* — high HP, drops bonus XP), `shooter` (*Pulse Saucer* — mid-range orbiter firing dodgeable bolts).
  - Waves `1..9` escalate every `~20s`; Wave `10` spawns **Nebula Dreadnought** (telegraphed radial bolt bursts + top arena HP bar).
- **6 MVP Upgrade Cards + Lv3 Super Weapon Evolution (`src/game/upgrades.ts`):**
  - Every XP level-up (~3–5 correct answers) pauses Phaser cleanly for a **1-of-3 Upgrade Card Pick**.
  - **Pre-Reader Card Rule:** Big custom SVG/icon + **2–3 word title** + `★` level pips — zero paragraph text.
  - **6 Upgrades:**
    1. `plasma` (*Twin Blasters*) → **Lv3 Evolution: *Hyperion Beam*** (piercing neon beam)
    2. `missiles` (*Star Missiles*) → **Lv3 Evolution: *Meteor Barrage***
    3. `drones` (*Shield Drones*) → **Lv3 Evolution: *Starfire Swarm*** (6 high-speed plasma orbs)
    4. `lightning` (*Chain Arc*)
    5. `nova` (*Nova Pulse*)
    6. `support` (*Shield & Magnet*) — restores `+1` Shield (up to max) + boosts magnet range.
- **Object Pooling (`src/game/pools.ts`):** Pre-allocated pools (`120` player bolts, `80` enemy bolts, `90` enemies, `120` XP gems, `100` particles) guarantee flat 60fps and zero GC hitches on iPad Safari.

---

## 3. K–3 Adaptive Math & Spaced-Repetition Engine (`src/math/`)

Pure, DOM-free TypeScript with injectable `rng: () => number` for 100% deterministic Vitest coverage.

### Grade Band Curriculum (`generator.ts`)
| Grade | `tier 1` (Gentle) | `tier 2` (Core) | `tier 3` (Stretch) | Visual Hint Support |
| :--- | :--- | :--- | :--- | :--- |
| **`K`** | Count dots `1..10`, add within `5` | Add/sub within `10` | Number bonds to `10` (`? + 4 = 10`) | Ten-frame dots |
| **`1`** | Add/sub within `12`, doubles | Add/sub within `20`, near-doubles | Missing addends (`7 + ? = 12`) | Double ten-frame |
| **`2`** | Add/sub within `50` (no regroup), skip `2s/5s/10s` | Mental add/sub within `100` | Regrouping & intro arrays (`3 × 4` dots) | Grouped dot arrays |
| **`3`** | `0×, 1×, 2×, 5×, 10×` mult/div | `3×, 4×, 6×, 7×` mult/div | `8×, 9×, 11×, 12×` & mixed ops | Equal-group dots |

- **Operation Modes:** `add | sub | mult | mixed` (if `mult` is selected on `K`/`1`, serves age-appropriate equal-groups/skip-counting).
- **Smart Distractors:** Always 4 unique non-negative integers: includes plausible mistakes (`±1`, `±2`, `±10` for Gr. 2, `a*(b±1)` for Gr. 3), shuffled deterministically.

### Adaptive Spaced-Repetition Deck (`spacedRepetition.ts`)
- **Step-Up:** `3` consecutive fast correct answers → `tier = min(3, tier + 1)`.
- **Step-Back + Visual Hint:** `2` misses → `tier = max(1, tier - 1)` and sets `showVisualHint = true` (displays `TenFrameHint` dots automatically).
- **Missed-Fact Re-Queue:** Any missed fact (`factKey`, e.g., `add:7+8`) is pushed into `reviewQueue` with `dueIn: 3` or `4` problems and `cleanStreak: 0`. Once due, it resurfaces until answered cleanly **2 times in a row** (`cleanStreak === 2`), then graduates.

### Anti-Mash Lockout & Forgiving Shields (Red Team Guardrail #2)
- Wrong tap or timer expiry immediately:
  1. Engages a **`0.8s` (`800ms`) input lockout** disabling all tiles/numpad (eliminates 4-tile mashing).
  2. Cracks **1 Energy Shield** via `bridge.onMathWrong()`.
  3. Displays the **`1.5s` (`1500ms`) visual answer reveal** (highlighting the correct answer + `TenFrameHint` dots) before unlocking and presenting the next problem.
- **Input Modes:** 4 Big Choice Tiles (min `56×56px` touch targets, default) + optional Numpad toggle (Grades 2–3).

### Strictly Whitelisted Classroom URL Params (`urlParams.ts`)
Parses `window.location.search` with strict enum maps only (zero DOM injection, zero `innerHTML`):
- `grade`: `'K' | '1' | '2' | '3'` (case-insensitive)
- `timer`: `'off' | '15' | '10' | '7' | '5'` (`'off'` → `null` Zen mode)
- `mode`: `'add' | 'sub' | 'mult' | 'mixed'` (also maps `'addition'→'add'`, `'subtraction'→'sub'`, `'multiplication'→'mult'`)
- Unknown or invalid values are silently dropped. Applied as active session config without overwriting saved parent defaults unless saved inside Parent Settings.

---

## 4. Local-First Storage, Parental Gate, Audio & Packaging

### Storage Schema (`math-survivors:v1:save`, `src/storage/storage.ts`)
Zero PII — up to 3 local child profiles using **preset callsigns only** (`'Comet'`, `'Nova'`, `'Bolt'`):
```ts
export type CallsignId = 'comet' | 'nova' | 'bolt';

export interface FactStat {
  attempts: number;
  correct: number;
  totalTimeMs: number;
  streak: number;
}

export interface ProfileSave {
  id: CallsignId;
  callsign: 'Comet' | 'Nova' | 'Bolt';
  selectedShip: 'interceptor' | 'cruiser';
  starShards: number;
  runsCompleted: number;
  bestWave: number;
  factStats: Record<string, FactStat>; // Capped at 200 canonical keys
}

export interface SaveData {
  version: 1;
  activeProfileId: CallsignId;
  settings: {
    grade: 'K' | '1' | '2' | '3';
    timerSec: null | 15 | 10 | 7 | 5;
    opMode: 'add' | 'sub' | 'mult' | 'mixed';
    inputMode: 'tiles' | 'numpad';
    sfxMuted: boolean;
    voiceReadAloud: boolean;
    screenShake: boolean;
  };
  profiles: Record<CallsignId, ProfileSave>;
}
```
- `sanitizeSaveData(raw)` whitelists every enum, clamps finite non-negative ints, caps `factStats` at 200 entries, and falls back to an in-memory cache if `localStorage` throws.

### On-Device Mastery Snapshot (`src/storage/mastery.ts`)
Pure aggregator over `profile.factStats` returning: `overallAccuracyPct`, `avgResponseMs`, `totalAttempts`, `topMastered` (top 5 facts with `attempts >= 2` ranked by accuracy + streak), and `needsPractice` (top 5 facts ranked by miss rate + attempts).

### Adult-Level Parental Gate (`src/math/parentalGate.ts`)
- Randomized two-step adult challenge: **Hold button for `1.5s`**, then solve a fresh **`[12..19] × [3..7]`** prompt (e.g., `14 × 6 = 84`). Regenerates on every open or wrong answer.
- Guards Parent Settings, On-Device Mastery Snapshot, and the static Privacy Notice.

### Audio & Voice Read-Aloud (`src/game/audio.ts`)
- Procedural Web Audio API synth (laser pew, Overdrive surge chord, Shield crack, Upgrade fanfare, Boss alert), auto-unlocked on first tap and respecting `sfxMuted`.
- Optional `window.speechSynthesis` read-aloud (`"What is 7 plus 5?"`), feature-detected with silent no-op fallback if unsupported or toggled off.

### Compliance, Safari 13+ & Capacitor-Ready `dist/`
- **Zero third-party trackers, zero ads, zero external network calls.**
- **Strict `<meta>` CSP:** `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; object-src 'none'; form-action 'none'; base-uri 'self'` + `referrer="no-referrer"`.
- **Safari 13+ / PWA:** `es2019`/`safari13` target, `0` `ctx.roundRect()`, `0` CSS `inset:`, `./boot-guard.js` + `ErrorBoundary`, `public/sw.js` (`math-survivors-v1`).
- **GitHub Pages + Capacitor Ready:** Public repo `razikx/math-survivors` deploys via GitHub Pages (`https://razikx.github.io/math-survivors/`) with `base: '/math-survivors/'` and relative `./` manifest/SW/boot-guard paths; setting `CAPACITOR_BUILD=1` flips `base` to `'./'` with zero code changes for Phase 3 Capacitor iOS `webDir: 'dist'` wrapping.

---

## 5. Vitest Verification Plan (`tests/`)

1. **`tests/mathEngine.test.ts`:** K/1/2/3 generator bounds for `add`/`sub`/`mult`/`mixed`; 4 unique non-negative distractors containing the exact answer; 3-fast-correct step-up; 2-miss step-back + `showVisualHint`; missed fact re-queued 3–4 problems later and graduated only after 2 consecutive clean hits.
2. **`tests/combatRules.test.ts`:** Anti-mash `800ms` lockout rejects rapid taps; `1500ms` reveal + shield crack decrements shields cleanly; Overdrive `10s` duration + `2×` speed bonus XP; stacking a weapon to Lv3 triggers Super Weapon Evolution.
3. **`tests/securityStorage.test.ts`:** Classroom URL params (`?grade=&timer=&mode=`) accept valid values and silently strip invalid/XSS payloads; Parental Gate generates adult-range `[12..19] × [3..7]` prompts and validates answers; `math-survivors:v1:save` sanitizes corrupt/unknown fields and computes Mastery Snapshot accuracy, avg response time, and top-5 lists accurately.
