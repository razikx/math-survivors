# Math Survivors — Phase 2 Technical Architecture Blueprint

Concrete, implementation-ready addendum to `ARCHITECTURE_PHASE1_MVP.md` for **Math Survivors Phase 2** (`/workspace/code/math-survivors/`, building cleanly on commit `b04150e`). Preserves zero new runtime dependencies (`phaser`, `react`, `react-dom`), strict `<meta>` CSP, `es2019` / Safari 13+ compatibility, zero external assets, and 100% backward-compatible `localStorage` migration.

---

## 1. Upgrade Pacing Fix (Playtest Feedback)

- **`src/game/config.ts` (`PACING`):**
  - `BASE_XP_TO_LEVEL`: `95` → **`190`**
  - `XP_LEVEL_GROWTH`: `35` → **`70`**
- **Resulting curve:** Level 1→2 = `190 XP`, 2→3 = `260 XP`, 3→4 = `330 XP`. With `BASE_SOLVE_XP = 30` (`60` fast bonus) plus enemy gems, Upgrade Cards now fire cleanly every **~4–6 correct answers** instead of every 1–2.
- **Tests to update:** `tests/combatRules.test.ts` assertions on `xpThresholdForLevel(1..3)`.

---

## 2. Data-Driven Galaxies, Missions & Bosses (`src/game/galaxies.ts`)

Create `src/game/galaxies.ts` so waves, visual themes, boss patterns, and Star Shard unlocks are 100% data-driven:

```ts
export type GalaxyId = 'asteroid_belt' | 'neon_nebula' | 'crystal_moons';
export type MissionId =
  | 'ab_1' | 'ab_2' | 'ab_3'
  | 'nn_1' | 'nn_2' | 'nn_3'
  | 'cm_1' | 'cm_2' | 'cm_3';
export type BossPattern = 'radial_burst' | 'spiral_sweep' | 'prism_beams';

export interface BossConfig {
  name: string;
  subtitle: string;
  hp: number;
  pattern: BossPattern;
  primaryColor: number;
  accentColor: number;
}

export interface MissionConfig {
  id: MissionId;
  galaxyId: GalaxyId;
  index: 1 | 2 | 3;
  name: string;
  waves: number;
  enemyHpScale: number;
  enemySpeedScale: number;
  spawnRateScale: number;
  shardReward: number;
  boss: BossConfig;
}

export interface GalaxyConfig {
  id: GalaxyId;
  name: string;
  unlockCost: number; // Star Shards (0 for Asteroid Belt)
  bgHex: number;
  starTint: number;
  nebulaTint: number;
  accentHex: string;
  missions: readonly MissionConfig[];
}
```

| Galaxy (`GalaxyId`) | Unlock Cost | Visual Theme | Missions (Waves) | Boss & Pattern |
| :--- | :--- | :--- | :--- | :--- |
| **Asteroid Belt** (`asteroid_belt`) | `0` (Default) | Deep navy `#0B1120`, amber dust & rock drift | `ab_1` (6), `ab_2` (8), `ab_3` (10) | **Asteroid Dreadnought** — `radial_burst` (telegraphed 8-way magma rings + rock spawns) |
| **Neon Nebula** (`neon_nebula`) | `80` Shards | Indigo `#160D2E`, cyan/magenta cloud bands | `nn_1` (8), `nn_2` (9), `nn_3` (10) | **Nebula Leviathan** — `spiral_sweep` (rotating twin plasma spirals + scout sweeps) |
| **Crystal Moons** (`crystal_moons`) | `180` Shards | Arctic slate `#0A1A2A`, prism cyan/violet glints | `cm_1` (9), `cm_2` (10), `cm_3` (10) | **Prism Overlord** — `prism_beams` (telegraphed cross-lanes + crystal volleys) |

- **Bridge Update (`src/game/bridge.ts`):**
  - `startRun(shipId: ShipId, missionId: MissionId, screenShake: boolean)` (defaulting `missionId = 'ab_1'` for clean compatibility).
  - Add `galaxyId`, `missionId`, `missionName`, `bossName`, and `bossIntroBanner: { name: string; subtitle: string; nonce: number } | null` to `ArenaSnapshot`.

---

## 3. Four Unlockable Ships (`src/game/config.ts`, `src/game/textures.ts`)

Expand `ShipId` to `'interceptor' | 'cruiser' | 'comet' | 'carrier'` and add `fireRateMultiplier`, `beamWidthMultiplier`, `unlockCost`, and `bonusStarterWeapon?: UpgradeId` to `ShipConfig`:

| `ShipId` | Name | Cost | Shields | Speed | Fire Rate | Special Perk / Starter |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `interceptor` | Starter Interceptor | `0` | `4` | `1.15×` | `1.00×` | Balanced starter (`plasma` Lv1) |
| `cruiser` | Tank Cruiser | `60` | `5` (+1) | `0.96×` | `1.00×` | `1.30×` aura & `1.35×` wider beam (`plasma` Lv1) |
| `comet` | Speed Comet | `120` | `4` | `1.32×` | `1.15×` | Faster dodge & `+15%` fire rate (`missiles` Lv1) |
| `carrier` | Mech Carrier | `200` | `5` | `0.95×` | `1.00×` | Starts with **+1 Orbiting Drone** (`drones` Lv1 + `plasma` Lv1) |

- Generate 4 distinct procedural ship textures in `src/game/textures.ts` (`ship_interceptor`, `ship_cruiser`, `ship_comet`, `ship_carrier`) — zero external PNGs.

---

## 4. Nine Upgrade Cards + Lv3 Super Weapon Evolutions (`src/game/upgrades.ts`)

Expand `UpgradeId` from 6 to **9** (splitting `support` into `magnet` + `shield`, adding `frost` and `boss_beam`):

| `UpgradeId` | Card Label (2–3 words) | Lv3 Super Weapon Evolution | Combat Effect |
| :--- | :--- | :--- | :--- |
| `plasma` | Twin Plasma | **Hyperion Beam** | Rapid forward bolts → piercing wide beam |
| `missiles` | Star Missiles | **Meteor Barrage** | Homing rockets → multi-salvo explosive volley |
| `drones` | Shield Drones | **Starfire Swarm** | Orbiting orbs (`2/4` → `6` high-speed plasma orbs) |
| `lightning` | Chain Arc | **Storm Conduit** | Multi-target zap (`2/3` → `5` high-damage hops) |
| `nova` | Nova Pulse | **Supernova Ring** | Periodic radial blast → screen-clearing shockwave |
| `frost` | Frost Beam | **Absolute Zero** | Chilling beam applying `0.55×` enemy slow (`2.5s`); Lv3 shatters low-HP foes |
| `magnet` | Star Magnet | **Gravity Well** | `+45%` XP pickup radius/level; Lv3 permanent full-arena pull |
| `shield` | Shield Recharge | *(Repeatable)* | Restores `+1` Energy Shield immediately (capped at `maxShields`) |
| `boss_beam` | Mega Boss Beam | **Solar Annihilator** | Focused high-DPS beam auto-locking highest-HP enemy / Boss |

- **Pre-Reader Card Rule:** Keep `UpgradeModal.tsx` strictly to big custom SVG icon + 2–3 word title + `★★★` pips (no paragraph prose).

---

## 5. Full K–3 Curriculum, Accessibility & Multi-Profile Storage Migration

### Classroom URL Params (`src/math/urlParams.ts`)
- Extend `ClassroomOverrides` with `inputMode?: InputMode`:
  - Parse `?input=numpad|tiles` (case-insensitive strict whitelist; invalid/XSS values silently ignored).
  - Existing `?grade=&timer=&mode=` rules remain unchanged.

### Visual Hints, Number Pad & Voice Read-Aloud
- **`TenFrameHint.tsx`:** Automatically displays ten-frame / grouped dot-array visuals for K–1 on misses/step-back (and on K counting/number-bond prompts) using pure SVG (zero `ctx.roundRect()`).
- **`MathConsole.tsx`:** Supports both 4 Big Choice Tiles (`>= 56×56px`) and compact 0–9 + Clear + Submit Number Pad (Grades 2–3), both honoring the `800ms` anti-mash lockout and `1500ms` reveal.
- **Web Speech Read-Aloud (`src/game/audio.ts`):**
  - Export pure helper `formatSpokenPrompt(prompt: string): string` mapping `+` → `"plus"`, `−`/`-` → `"minus"`, `×`/`*` → `"times"`, `÷`/`/` → `"divided by"`, `?` → `"what number"` (e.g. `"4 + 3 = ?"` → `"What is 4 plus 3?"`).
  - Feature-detect `window.speechSynthesis` & `SpeechSynthesisUtterance`; cancel any prior utterance before speaking; wrap in `try/catch` for silent Safari/iOS fallback.

### Backward-Compatible `math-survivors:v1:save` Migration (`src/storage/storage.ts`)
Keep `STORAGE_KEY = 'math-survivors:v1:save'` and `version: 1` so existing Phase 1 saves load with **zero data loss**. Extend `ProfileSave` (still strictly 3 zero-PII preset profiles: `comet` / `nova` / `bolt` with preset avatar tokens):

```ts
export interface ProfileSave {
  id: CallsignId;
  callsign: 'Comet' | 'Nova' | 'Bolt';
  avatarIcon: '☄️' | '🌟' | '⚡';
  selectedShip: ShipId;
  selectedMissionId: MissionId;
  unlockedShips: ShipId[];         // Default ['interceptor']; Phase 1 'cruiser' auto-preserved!
  unlockedGalaxies: GalaxyId[];    // Default ['asteroid_belt']
  completedMissions: MissionId[];  // Default []
  starShards: number;
  runsCompleted: number;
  bestWave: number;
  settings: GameSettings;          // Per-child grade/timer/opMode/inputMode/audio; defaults from root settings on v1 migration
  factStats: Record<string, FactStat>;
}
```
- **Migration Rules in `sanitizeSaveData(raw)`:**
  - Always ensure `'interceptor'` is in `unlockedShips` and `'asteroid_belt'` is in `unlockedGalaxies`.
  - If a Phase 1 profile had `selectedShip === 'cruiser'` with no `unlockedShips` array, automatically include `'cruiser'` in `unlockedShips` so existing players never lose access.
  - If `profile.settings` is missing (Phase 1 save), seed it from sanitized root `raw.settings`; keep root `save.settings` synced with active profile for backward compatibility.
  - Add pure helpers `unlockShip(data, shipId)` and `unlockGalaxy(data, galaxyId)` that validate Star Shard cost, deduct shards atomically, and return updated `SaveData`.

---

## 6. Arcade Juice, PWA & Verification Plan

- **Arcade Juice (`src/game/arenaScene.ts`, `src/ui/App.tsx`):**
  - **Boss Intro Banner:** `2.2s` non-blocking animated banner (`WARNING: <BOSS NAME>`) + `audio.playBossAlert()` on Boss wave entry.
  - **Hit-Flash:** `75ms` white tint flash on enemy/boss damage; ship flash on shield crack.
  - **Particle Bursts:** Pooled neon bursts on enemy pop, Boss defeat, and Lv3 Evolution.
  - **Victory Celebration:** Summary overlay tallying base mission `shardReward` + shield bonus shards, plus an instant badge when a new Ship or Galaxy can be unlocked.
- **PWA & Guardrails:**
  - Bump `public/sw.js` `CACHE_NAME` from `'math-survivors-v1'` → `'math-survivors-v2'`.
  - Keep `es2019` + Safari 13+ target (`0` `ctx.roundRect()`, `0` CSS `inset:`, `100%`/`100vh`/`100dvh`), strict `<meta>` CSP, `no-referrer`, zero external assets, and `base: process.env.CAPACITOR_BUILD === '1' ? './' : '/math-survivors/'`.
- **Vitest Verification (`tests/`):**
  - Update `tests/combatRules.test.ts` for `190 / 70` XP thresholds, 9 upgrades & Lv3 evolutions, and 4 ship loadouts (including Mech Carrier starting drone).
  - Add `tests/phase2Content.test.ts`: 3 galaxies / 9 missions / 3 boss patterns integrity, Star Shard ship & galaxy unlock rules, `?input=numpad|tiles` URL whitelist & XSS rejection, `formatSpokenPrompt()`, and Phase 1 → Phase 2 `sanitizeSaveData` migration (preserving `cruiser`, `starShards`, `factStats`, and per-profile settings).
