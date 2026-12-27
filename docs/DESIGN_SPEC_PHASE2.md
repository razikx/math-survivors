# Math Survivors — Phase 2 UI/UX Design Spec

**Workspace:** `/workspace/code/math-survivors/` (`src/ui/`, `src/styles.css`)  
**Targets:** iPad Safari Landscape (`1024 × 768` primary), iPhone Landscape (`844 × 390`), iPhone Portrait (`390 × 844`)  
**Safari 13+ & Kids Category Guardrails:**
- Preserve `height: 100%; height: 100vh; height: 100dvh;` cascade everywhere, **zero CSS `inset:`**, **zero `ctx.roundRect()`**, transparent `<canvas>`, `touch-action: manipulation`, `user-select: none`, `env(safe-area-inset-*)`, and `@media (prefers-reduced-motion: reduce)`.
- Scrollable drawers/modals strictly declare `overflow-y: auto; -webkit-overflow-scrolling: touch; touch-action: pan-y; overscroll-behavior: contain;`.
- **Zero PII, zero loot boxes, zero nag timers, zero external CDNs/fonts.**

---

## 1. Local Child Profile Picker (Up to 3 Profiles — 1-Tap Sibling Switch)

Replaces the Phase 1 single `.callsign-pill` in `.title-topbar` with a fast **1-tap Profile Strip** (`.profile-strip`) so a 7-year-old and 3-year-old sibling can swap profiles on one iPad in under a second.

* **6 Zero-PII Preset Callsigns & Avatars:**
  * `🚀 Comet` (`#22D3EE`) · `🌟 Nova` (`#FACC15`) · `⚡ Bolt` (`#A78BFA`) · `✨ Spark` (`#34D399`) · `🪐 Orbit` (`#38BDF8`) · `🔥 Blaze` (`#FB7185`)
* **Top-Left `.profile-strip`:**
  * Renders up to **3 profile chips** side-by-side (`min-height: 44px`, `border-radius: 999px`, `padding: 6px 12px`).
  * Active profile chip highlights with a `2px solid var(--neon-cyan)` glow + bold name + compact Grade badge (`Gr. K` / `Gr. 1` / `Gr. 2` / `Gr. 3`).
  * Inactive sibling chips sit at `opacity: 0.72` (`rgba(15, 23, 42, 0.78)`) — **1 tap** switches active profile immediately (updating Grade, Star Shards, unlocked ships, galaxy progress, and mastery stats).
  * When `< 3` profiles exist, show a compact **`+ Pilot`** chip (`44 × 44px` min) that opens a 1-step preset avatar/callsign + starting Grade picker (zero text input fields!).

---

## 2. Galaxy & Ship Hangar Screen (`TitleScreen.tsx` + `HangarView`)

Keep the pre-launch experience crisp and uncluttered on both iPad (`1024 × 768`) and compact iPhone (`844 × 390` / `390 × 844`):

### 2.1 Top Bar
* **Left:** `.profile-strip` (1–3 sibling chips).
* **Right:** **Star Shards Balance Pill** (`💎 240`, `#0F172A` fill, `2px solid #FACC15`, `tabular-nums`) + **`🔒 Parents`** button (`44 × 44px` min).

### 2.2 Clean 2-Tab Sub-Switcher (`🌌 Galaxies` | `🚀 Ship Hangar`)
Using a chunky 2-tab pill toggle (`min-height: 44px`) keeps Galaxy/Mission selection and the 4-Ship Hangar spacious with zero vertical overflow on `844 × 390` iPhone landscape:

* **Tab 1 — `🌌 Galaxies` (3 Galaxies × 3 Missions = 9 Missions):**
  * 3 side-by-side Galaxy Cards (`grid-template-columns: repeat(3, minmax(0, 1fr))` on iPad & Landscape; `1-column` scrollable stack with `touch-action: pan-y` on Portrait):
    1. **☄️ Asteroid Belt** — Amber accent (`#F59E0B`), Missions `1-1`, `1-2`, `1-3 👑`
    2. **🌌 Neon Nebula** — Violet accent (`#A78BFA`), Missions `2-1`, `2-2`, `2-3 👑`
    3. **💎 Crystal Moons** — Ice-cyan accent (`#22D3EE`), Missions `3-1`, `3-2`, `3-3 👑`
  * Each Galaxy Card displays a clean 3-button Mission row (`M1`, `M2`, `M3 👑`, `min-height: 44px` each) showing earned stars (`★`), locked icon (`🔒`) for unreached missions, and crisp cyan selection rim on the active mission.
* **Tab 2 — `🚀 Ship Hangar` (4 Starships):**
  * Clean `2 × 2` (or `4 × 1` on iPad) Ship Cards showing custom neon SVG ship silhouette, Ship Name, **1-line perk + Shield count** (e.g., `⚡ Fast Lasers • 🛡️ ×3`, `🌀 Wide Aura • 🛡️ ×5`, `🎯 Rapid Missiles • 🛡️ ×4`, `✨ Mega Shield Pulse • 🛡️ ×6`), and status:
    * **Unlocked:** **`✓ Equipped`** (cyan glow) or **`Select`**.
    * **Locked:** Single calm **`💎 Unlock · [Cost]`** button — lights up emerald (`#34D399`) when the child has enough Star Shards, muted slate otherwise. Zero loot boxes, zero countdowns, zero nag badges.
* **Sticky Bottom Primary CTA:** Giant neon emerald-cyan **`▶ LAUNCH [GALAXY · M#]`** (`min-width: 240px`, `min-height: 54px`, `border-radius: 999px`), always visible below either tab.

---

## 3. Math Console Upgrades (`MathConsole.tsx` & `TenFrameHint.tsx`)

Maintain the locked split-screen ratio (`Top 60–65% Arena` / `Bottom 35–40% Console`) with **zero arena shrinkage** across every input mode.

### 3.1 Visual Ten-Frame & Dot-Array Hint (`TenFrameHint.tsx`)
* Sits cleanly inline inside `.math-prompt-bar` (horizontally beside or tucked directly under `.prompt-equation` with `gap: 6px`) so it never pushes answer buttons down.
* **K–1 Ten-Frames:** Crisp `5 × 2` trays (`12px` glowing cyan `#38BDF8` & amber `#FBBF24` pips on iPad, `9px` on compact iPhone landscape; up to 2 trays side-by-side for sums `<= 20`; hollow dashed rings for subtracted pips).
* **Grades 2–3 Dot Arrays:** Compact `rows × cols` mini dot grid on multiplication miss-reveal (capped cleanly at `<= 10×10` or compact `A groups of B` clusters for larger facts so it never crowds).
* Shown automatically for **Kindergarten**, on **K–1 assist**, and during the **`1.5s` miss reveal**.

### 3.2 Number Pad Mode (`inputMode === 'numpad'`) — `>= 56px` Touch Targets
* **iPad & Phone Landscape (`min-width: 520px`):** Switch `.console-numpad` to a **2-row × 6-column horizontal grid** (`grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px;`):
  * Row 1: `1` `2` `3` `4` `5` `⌫`
  * Row 2: `6` `7` `8` `9` `0` `🚀 GO`
  * Every key stays **`>= 56 × 56px`** (`~64px` tall on iPad) inside the bottom `35–40%` console without ever squeezing the top combat arena!
* **iPhone Portrait (`max-width: 519px`):** Standard `3 × 4` keypad (`1–9`, `⌫`, `0`, `🚀 GO`), each key `min-height: 56px`.
* Live glowing answer slot (`.numpad-slot`) sits inline inside `.prompt-equation` (`8 × 7 = [ 56 ]`) with `#22D3EE` border.

### 3.3 Voice Read-Aloud Speaker Button (`.tts-btn`)
* Pinned cleanly on the left side of `.math-prompt-bar` (`min 48 × 48px` circular button, `border-radius: 50%`).
* Clear dual state: active **`🔊`** (cyan border, subtle breathing glow while speech is playing; 1-tap replays the current problem) vs. muted/off **`🔇`** (muted slate when TTS is paused/disabled).

---

## 4. 9 Upgrade Cards & Lv3 Super Weapon Evolutions (`UpgradeModal.tsx`)

*(With doubled XP thresholds, upgrades now trigger every ~4–6 correct answers so the `.xp-bar` fills in chunky, rewarding ~20% leaps!)*

* **Strict Pre-Reader Card Template (Zero Paragraph Prose):**
  * Every card displays **only 3 elements**: Big custom neon SVG icon (`72 × 72px` iPad / `52 × 52px` phone) + **2–3 Word Bold Label** + **`★ ★ ☆` Star Level Pips**.
  * Expand `UpgradeIcon` cleanly from 6 to **9 distinct SVG icons** (keeping the existing 6 + distinct silhouettes/palettes for the 3 new Phase 2 upgrades, e.g., Frost Beam `#38BDF8` ice crystal, Star Magnet `#FACC15` magnetic vortex, Mega Boss Beam `#FB7185` crimson-gold lance).
* **Lv3 Super Weapon Evolution Visual Treatment:**
  * Evolution cards upgrade to a **golden-prismatic highlight** (`border: 3px solid #FACC15`, outer double glow `rgba(250, 204, 21, 0.45)` + subtle prismatic cyan/magenta corner sheen, static under `prefers-reduced-motion: reduce`), topped by a bold **`✨ SUPER EVOLVE!`** ribbon badge and pulsing 3rd gold star.
  * Selecting a Lv3 Evolution triggers a `1.6s` non-blocking top-arena celebration banner (`🌟 SUPER WEAPON! [EVOLVED NAME]`) as combat erupts in Overdrive.

---

## 5. Boss Intro Banner & Mission Victory Screen

### 5.1 Non-Blocking Boss Intro `WARNING` Banner (`.boss-warning-banner`)
* Positioned near the top-center of `.arena-viewport` (`top: 56px; pointer-events: none; z-index: 16;`), displaying for **`2.2s`** without pausing or blocking the Math Console below.
* Styling: High-contrast crimson-slate hazard ribbon (`rgba(127, 29, 29, 0.92)`, `2px solid #FB7185`, `#FACC15` warning icon + uppercase **`⚠️ WARNING — [BOSS NAME]`**).
* Smoothly transitions into the persistent slim **Boss HP Bar** tucked cleanly under `.arena-hud` until defeated.

### 5.2 Celebratory Mission Victory Modal (`.victory-modal`)
* Centered dark-glass celebration card (`max-width: 500px`, `#0F172A` fill, `2.5px solid #FACC15`, subtle star-confetti backdrop) shown after defeating the Mission Boss:
  1. **Header:** **`🏆 MISSION COMPLETE!`** + Galaxy/Mission pill + **1–3 large golden Stars (`★ ★ ★`)**.
  2. **Star Shards Reward Pill:** Oversized glowing **`💎 +[N] STAR SHARDS`** chip (`#FEF08A` text on `#1E293B` with `#FACC15` rim).
  3. **Compact 2-Metric Row:** **`🎯 [X]% Accuracy`** & **`🔥 [N] Best Streak`** (`tabular-nums`, zero prose).
  4. **1-Tap Footer CTAs:** Primary neon emerald **`▶ NEXT MISSION`** (`min-height: 54px`, or **`🌌 NEXT GALAXY`** after Mission 3) + Secondary outline **`🚀 HANGAR`** (`min-height: 54px`).
