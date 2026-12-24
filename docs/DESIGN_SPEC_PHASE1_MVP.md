# Math Survivors (Phase 1 Web MVP) — UI/UX Design Spec

**Workspace:** `/workspace/code/math-survivors/`  
**Design Identity:** *"The Anti-Prodigy Arcade"* — crisp neon sci-fi cosmic arcade meets calm, legible K–3 math ergonomics.  
**Strict Safari 13+ & iPad PWA Guardrails:**
- Fullscreen height cascade everywhere: `height: 100%; height: 100vh; height: 100dvh;` (fallbacks always before `dvh`).
- **Zero CSS `inset:` shorthands** — always explicit `top / right / bottom / left`.
- **Zero `ctx.roundRect()`** in any custom Canvas 2D helper; keep `<canvas>` transparent over the CSS cosmic nebula backdrop.
- Global root interaction rules: `touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; overscroll-behavior: none;`.
- Scrollable Parent Dashboard / Privacy panels declare `overflow-y: auto; -webkit-overflow-scrolling: touch; touch-action: pan-y; overscroll-behavior: contain;`.
- Respect `env(safe-area-inset-*)` and `@media (prefers-reduced-motion: reduce)` across all animations, flashes, and screen shake.

---

## 1. Visual Language & Color Tokens

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--space-bg-deep` | `#070B1A` | Deep cosmic backdrop & console base |
| `--space-bg-mid` | `#0F172A` | Arena nebula glow & math display screen |
| `--console-surface` | `#162038` | Math Command Console body |
| `--console-bezel` | `#334155` | Metallic cockpit frame border |
| `--neon-cyan` | `#22D3EE` | Primary accent, Overdrive pulse, lasers |
| `--neon-gold` | `#FACC15` | Speed Bonus, Stars, Lv3 Evolution, XP gems |
| `--neon-emerald` | `#34D399` | Correct answer glow, Launch CTA, Mastered chips |
| `--neon-coral` | `#FB7185` | Gentle Shield crack & wrong-tap feedback (never harsh red) |
| `--neon-violet` | `#A78BFA` | Choice Tile B, Boss bar, Nebula highlights |
| `--text-primary` | `#F8FAFC` | High-contrast numerals & headings (`>= 12:1` on `#0F172A`) |
| `--text-muted` | `#94A3B8` | Secondary labels & metadata |

Typography: System rounded stack (`ui-rounded, 'SF Pro Rounded', -apple-system, BlinkMacSystemFont, sans-serif` — zero external font CDNs). Every score, timer, and math equation uses `font-variant-numeric: tabular-nums`.

---

## 2. Split-Screen Layout (Zero Finger Obstruction)

The active play screen (`.game-shell`) is a locked vertical flexbox (`height: 100%; height: 100vh; height: 100dvh; overflow: hidden;`) divided into **Top Arena** + **Bottom Math Command Console** with a glowing **Overdrive Seam Bar** (`4px` tall) between them.

### 2.1 Responsive Viewport Targets
| Viewport | Top Auto-Battler Arena | Bottom Math Command Console | Console Tile Grid |
| :--- | :--- | :--- | :--- |
| **iPad Landscape (`1024 × 768`, Primary)** | `flex: 1 1 62%` (`~476px`) | `flex: 0 0 38%` (`~292px`) | `2 × 2` oversized tiles (`min-height: 68px`) |
| **iPhone Landscape (`844 × 390`)** | `flex: 1 1 58%` (`~226px`) | `flex: 0 0 42%` (`~164px`) | Single horizontal `4 × 1` row (`min-height: 56px`) beside compact equation bar — zero clipping! |
| **iPhone Portrait (`390 × 844`)** | `flex: 1 1 58%` (`~490px`) | `flex: 0 0 42%` (`~354px`) | `2 × 2` chunky tiles (`min-height: 66px`) below equation + ten-frame strip |

### 2.2 Top Arena Floating HUD (`.arena-hud`)
Minimal, translucent top-edge strip (`padding-top: max(8px, env(safe-area-inset-top))`, `pointer-events: none` except buttons):
* **Top-Left:** Compact **Energy Shields** row (`3–5` glowing cyan hexagonal shield pips; cracked pips dim to hollow coral outline) + **Wave Pill** (`Wave 4 / 10` or crimson-violet **`👑 GALAXY BOSS`** HP bar on Wave 10).
* **Top-Center:** Slim **XP Progress Bar** (`Lv. 3` star badge + golden fill) — fills cleanly as magnetized stars fly into the ship.
* **Top-Right:** **`🔊`** Mute toggle + **`⏸`** Pause button (`44 × 44px` circular cockpit buttons).

---

## 3. Solve → Watch Payoff Visual Rhythm

### 3.1 Calm Cruising State (Math Question Active)
* While a question is waiting for an answer, the arena runs in **Calm Cruise**:
  * Soft cool-indigo starfield drift (`0.5×` scroll speed), steady auto-pilot dodging, crisp low-glare pulse shots, and capped particle opacity (`<= 0.55`) so fireworks never steal a 6-year-old's focus from the math console below.

### 3.2 Correct Answer → `0.5s` Neon Flash + `10s` Overdrive
* **Immediate Hit (`0.5s`):**
  * Crisp `#22D3EE` → `#FACC15` edge glow around the console seam (`opacity: 0.9 → 0`, static soft rim under `prefers-reduced-motion`).
  * Floating arena callout badge: **`⚡ OVERDRIVE!`** (or **`⚡ 2× SPEED BONUS!`** in `#FACC15` for fast answers).
* **`10s` Overdrive Window:**
  * The `4px` console seam transforms into a live draining **Overdrive Energy Bar** (`#22D3EE` → `#FACC15`) with a subtle `⚡ 10s` badge in the arena corner.
  * Starship switches to bright overdrive thrusters, rapid-fire weapon volleys, neon trails, and **full-arena XP Magnet** sweeping golden stars straight into the ship.

### 3.3 Wrong Tap or Timeout → `0.8s` Anti-Mash Lockout + `1.5s` Visual Reveal
* **`0.8s` Anti-Mash Lockout:** Tapping a wrong answer (or timing out) immediately sets all 4 tiles / numpad keys to `disabled` (`opacity: 0.45`, gentle `3px` horizontal nudge on the tapped tile) so kids cannot mash all 4 buttons in 0.3 seconds.
* **Forgiving Shield Crack:** 1 Shield pip cracks with a soft coral pulse (`#FB7185`) and a brief `0.5s` ship stall (no harsh buzzing or game-over jump-scare).
* **`1.5s` Micro-Learning Reveal:** Inside the Math Console screen, an emerald highlight card (`#064E3B` fill, `2px solid #34D399`) displays the solved equation (`7 + 5 = 12`) paired with **visual ten-frame dots or grouped arrays** for `1.5s` before smoothly sliding in the next question.

---

## 4. Math Command Console & Pre-Reader Accessibility

### 4.1 Equation Screen & K–1 Visual Hint Strip
* **Prompt Display (`.math-prompt-bar`):** Dark `#0F172A` glass panel (`border: 2px solid #38BDF8`, `border-radius: 16px`) showing oversized `tabular-nums` equation (`36px` iPad, `24px` iPhone Landscape, `32px` Portrait).
* **Voice Read-Aloud Button:** Optional `44 × 44px` **`🔊`** button pinned on the left edge of the prompt bar (visible when enabled in Parent Settings; taps replay Web Speech read-aloud of the current problem).
* **Calm Timer Pill:** Right edge of prompt bar shows a smooth draining cyan→amber bar (hidden completely when set to `Untimed / Zen`).
* **Visual Ten-Frame / Array Hint Strip:**
  * Shown automatically for **Kindergarten** counting/addition/bonds and dynamically on **adaptive step-back** (after 2 misses in Grades 1–3).
  * Renders crisp `5 × 2` ten-frame trays with glowing cyan (`#38BDF8`) & amber (`#FBBF24`) dots (and hollow dashed circles for subtracted dots) or compact multiplication dot arrays (`3 rows × 4 dots`) — pure SVG/DOM, crystal clear at all DPIs.

### 4.2 4-Tile Choice Grid (Default) & Toggleable Numpad
* **4 Choice Tiles:** Touch targets **strictly `>= 56 × 56px`** (`min 68px` tall on iPad), `border-radius: 16px`, `0 5px 0` 3D cockpit lip, distinct color-coded left/bottom accents (`Cyan #22D3EE`, `Violet #A78BFA`, `Amber #FBBF24`, `Emerald #34D399`) with `#F8FAFC` `30px` bold numerals.
* **Toggleable Numpad (Grades 2–3):** Clean `4 × 3` or `3 × 4` sci-fi keypad (`1–9`, `⌫`, `0`, emerald **`🚀 GO`**) with live glowing answer slot inside the prompt bar (`8 × 7 = [ 56 ]`), fitting inside the exact same `35–40%` console footprint.

---

## 5. 1-of-3 Upgrade Cards (Pre-Reader Friendly) & Lv3 Evolution

### 5.1 Pre-Reader Card Spec (Zero Paragraph Prose)
Combat pauses smoothly behind a dark cosmic veil (`rgba(7, 11, 26, 0.84)`). Header shows **`⭐ PICK AN UPGRADE!`**.
* **Layout:** 3 equal cards side-by-side (`display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; max-width: 780px;`; compact horizontal cards on iPhone Portrait).
* **Strict Card Anatomy (3 elements only — zero sentences):**
  1. **Big Custom Neon Icon (`76 × 76px` iPad / `52 × 52px` iPhone):** Distinct silhouettes & colors for all 6 MVP upgrades (`Twin Plasma` cyan, `Star Missiles` orange-gold, `Shield Drones` sky-blue, `Chain Zap` violet, `Nova Pulse` magenta, `Shield / Magnet` emerald).
  2. **2–3 Word Bold Label:** e.g., `Twin Plasma`, `Star Missiles`, `Shield Drones`, `Chain Zap`, `Nova Pulse`, `Star Magnet`.
  3. **Star Level Pips:** `★ ★ ☆` (`24px` stars; the star being unlocked pulses gently in `#FACC15`).
* **Lv3 Evolution Card Treatment:** When an upgrade reaches Lv3, its card border upgrades to an iridescent gold-magenta rim (`#FACC15` / `#EC4899`) with a top pill **`✨ EVOLVE!`** and evolved name (`Starfire Swarm` / `Hyperion Beam`).

### 5.2 Lv3 Super Weapon Evolution Celebration
Upon picking a Lv3 Evolution, display a `1.6s` non-blocking top-arena celebration banner (`🌟 SUPER WEAPON UNLOCKED! — STARFIRE SWARM`) with golden starburst particles while the ship immediately unleashes its evolved volley.

---

## 6. Title / Ship Select, Parental Gate & Parent Dashboard

### 6.1 Title & Ship Select Screen
* **Top Bar:** Callsign pill (tap to cycle zero-PII preset callsigns: `🚀 Comet`, `🌟 Nova`, `⚡ Bolt`) on top-left; subtle **`🔒 Parents`** button (`44 × 44px` min) on top-right.
* **Centerpiece:** Neon arcade **`MATH SURVIVORS`** wordmark + compact **2 Starter Ship Cards** side-by-side:
  * **Starter Interceptor:** Sleek cyan wing silhouette + icon-chip stats (`⚡ Fast Lasers` • `🛡️ ×3`).
  * **Tank Cruiser:** Broad gold-violet hull silhouette + icon-chip stats (`🌀 Wide Aura` • `🛡️ ×5`).
  * Selected ship card highlights with a `3px solid #22D3EE` rim and gentle hover bob.
* **Primary CTA:** Giant neon emerald-cyan **`▶ LAUNCH GALAXY 1`** button (`min-width: 240px`, `min-height: 58px`, `border-radius: 999px`).

### 6.2 Adult-Level Parental Gate Modal
* Guards **Parent Settings**, **Mastery Snapshot**, and **Privacy Policy**.
* Displays **`🔒 Grown-Ups Only`** + a randomized adult two-step challenge (e.g., **Hold 2s bar** or randomized adult multiplication like **`14 × 3 = ?`** / **`16 × 4 = ?`** entered on a clean modal numpad — never solvable by a 7-year-old) + **Cancel** button.

### 6.3 Parent Dashboard Modal (3 Clean Tabs, `touch-action: pan-y`)
Calm, high-legibility slate UI (`#0F172A` surface, `#1E293B` cards, `max-width: 680px`, `max-height: 88vh; max-height: 88dvh;`):
1. **⚙️ Settings Tab:**
   * **Timer:** Segmented pill strip (`Untimed`, `15s`, `10s`, `7s`, `5s`).
   * **Grade Band:** `K` | `1st` | `2nd` | `3rd`.
   * **Operation:** `Add (+)` | `Sub (−)` | `Mult (×)` | `Mixed`.
   * **Input Mode:** `4-Tile` | `Numpad`.
   * **Accessibility & Audio Toggles:** Sound Effects (`SFX`), Voice Read-Aloud (`TTS`), and Screen Shake.
2. **📊 Mastery Snapshot Tab (100% On-Device):**
   * Top row: 2 clean metric cards — **Overall Accuracy (`%`)** and **Avg Response Speed (`s`)**.
   * **🌟 Top 5 Mastered Facts:** Emerald pill chips (e.g., `6 + 4 = 10`).
   * **🎯 Top 5 Needs Practice:** Warm amber pill chips (e.g., `7 + 8 = 15`).
   * Subtle **Reset Local Progress** button (requires 2nd confirmation click).
3. **🛡️ Privacy Tab:**
   * Static plain-English zero-PII notice badge: *"Zero personal data collected. Zero ads. Zero third-party trackers. All math progress and settings stay 100% offline on this device."*
