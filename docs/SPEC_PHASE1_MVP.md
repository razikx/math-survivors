# Math Survivors — Phase 1 Web MVP Product Spec

**Source Brief:** `/workspace/CouncilOfBrains/vampiresurvivors.md` (Brainstorm Council 3–0 UPGRADE)  
**Workspace:** `/workspace/code/math-survivors/`  
**Repository:** Public GitHub repo `razikx/math-survivors`  
**Hosting (Phase 1 Playtest):** Free GitHub Pages (`https://razikx.github.io/math-survivors/`, `base: "/math-survivors/"`) for instant playtesting on Leo's iPad Safari.

---

## 1. Goal & Scope (Phase 1 Vertical Slice)
Build a playable, 60fps iPad Safari **K–3 math-powered Vampire Survivors auto-battler** (*Math Blaster* meets *Vampire Survivors*) with zero joystick controls, zero ads, zero logins, zero third-party tracking, and 100% offline-first local storage (`COPPA` & Apple Kids Category Guideline 1.3 clean from day one).

### In Scope for Phase 1 MVP
1. **Zero-Control Auto-Battler Arena (Top 60–65% of Screen):**
   - Autonomous starship auto-pilots, auto-dodges incoming projectiles, and auto-fires unlocked weapons at waves of colorful alien drones, asteroids, and a Galaxy 1 Boss.
   - **2 Starter Ships** selectable before launch (e.g., *Starter Interceptor* — balanced speed/lasers; *Tank Cruiser* — +1 Shield & wider aura).
   - **3 Enemy Types + 1 Galaxy Boss** across a crisp 3–4 minute **Galaxy 1** mission (10 escalating waves + Boss finale).
   - **Solve → Watch Payoff Pacing (Red Team Guardrail #1):** Run combat at calm/cruising intensity while a math question is active so explosions don't steal a 6-year-old's eyes; on a correct answer, fire a `0.5s` visual flash + **10 seconds of Overdrive** (rapid-fire lasers, homing missiles, XP magnet, 2× Speed Bonus XP for fast answers).
2. **1-of-3 Upgrade Cards & Lv3 Weapon Evolution:**
   - Every 3–5 correct answers (or XP level-up), combat pauses cleanly for a **1-of-3 Upgrade Card Pick**.
   - **6 MVP Upgrades:** Twin Plasma Blasters, Homing Star Missiles, Orbiting Shield Drones, Chain Lightning Arc, Nova Pulse, and Shield Recharge / Star Magnet.
   - **1+ Lv3 Super Weapon Evolution:** Stacking a weapon to Lv3 evolves it into a screen-clearing Super Weapon (e.g., *Orbiting Shield Drones Lv3 → Starfire Swarm* or *Twin Plasma Blasters Lv3 → Hyperion Beam*).
   - **Pre-Reader Card Rule (Red Team Guardrail #3):** Every card MUST use a **big custom icon + 2–3 word label + star level pips** (no paragraph prose!).
3. **Math Command Console (Bottom 35–40% of Screen):**
   - Dedicated bottom panel so kids' fingers never block the combat arena above.
   - **K–3 Adaptive Math Generator (Local-First):**
     - **Kindergarten:** Counting visual objects (1–10), add/sub within 5 & 10, number bonds to 10 (with ten-frame dots).
     - **1st Grade:** Add/sub within 20, doubles/near-doubles, missing addends (`7 + ? = 12`).
     - **2nd Grade:** Mental add/sub within 100, skip counting (2s/5s/10s), intro arrays.
     - **3rd Grade:** Multiplication & division facts (`0×`–`12×`), mixed operations.
   - **Adaptive Spaced-Repetition Deck:** 3 fast correct answers steps difficulty up gently; 2 misses steps back and shows visual dot/ten-frame hints; missed facts re-enter queue 3–4 problems later until answered cleanly twice in a row.
   - **4 Big Choice Tiles** (smart distractors, min `56×56px` touch targets) + optional **Number Pad toggle** (Grades 2–3) + optional **Voice Read-Aloud** (Web Speech API fallback / toggleable in Parent Settings).
   - **Forgiving Shields & Anti-Mash Guard (Red Team Guardrail #2):**
     - Start with 3–5 Energy Shields (configurable/ship-based).
     - Wrong tap or timeout applies a gentle `0.8s` input lockout (prevents rapid 4-tile mashing!), cracks 1 Shield, and visually displays the correct answer with ten-frame dots/groups for `1.5s` before resuming.
   - **Zero-Friction Classroom URL Params:** Support `?grade=K|1|2|3&timer=off|15|10|7|5&mode=add|sub|mult|mixed` (strictly validated/whitelisted, zero XSS).
4. **Adult-Level Parental Gate, Parent Settings & On-Device Mastery Snapshot:**
   - **Real Parental Gate:** Randomized adult multiplication/two-step prompt (e.g., `14 × 3 = ?` or `"Hold 2s, then solve 13 × 4"` — never solvable by a 7-year-old) guarding Parent Settings, Mastery Snapshot, and `/privacy` info.
   - **Parent Settings:** Timer (`Untimed / Zen`, `15s`, `10s`, `7s`, `5s`), Grade Band (`K`, `1`, `2`, `3`), Operation Focus (`Add`, `Sub`, `Mult`, `Mixed`), Input Mode (`4-Tile` / `Numpad`), SFX & Voice Read-Aloud toggles, Screen Shake toggle.
   - **On-Device Mastery Snapshot:** Zero-login local dashboard showing overall accuracy %, avg response time, top 5 mastered facts, and top 5 "needs practice" facts, stored 100% locally in `localStorage` (`math-survivors:v1:save`) with zero PII (preset callsigns only: *Comet*, *Nova*, *Bolt*).
   - **Static Privacy Notice:** Clear in-app modal / route stating zero personal data collected, zero third-party trackers, zero ads, all progress stored locally on-device.

### Out of Scope for Phase 1 (Deferred to Phase 2 / Phase 3)
- Galaxies 2–4, Boss Rush, Endless mode, and 12+ ship roster (Phase 2).
- Capacitor iOS wrapper, Xcode signing, and StoreKit 2 IAP paywall (Phase 3, after Gate 1 Leo playtest).

---

## 2. Non-Negotiable Technical & Security Guardrails
- **Engine:** Phaser + TypeScript + Vite + lightweight React HUD/Console overlay. *(Architect to verify `phaser` npm stability: use Phaser 4 if stable release is clean on iPad Safari WebGL/Canvas, or battle-tested Phaser 3.90 if Phaser 4 is still beta/RC with Safari quirks.)*
- **COPPA & Apple Kids Category (Guideline 1.3) Clean:** Zero third-party analytics, zero ads, zero external fonts/CDNs/network calls, zero PII, strict `<meta>` CSP (`script-src 'self'`, `object-src 'none'`, `form-action 'none'`, `base-uri 'self'`), `no-referrer`.
- **iPad Safari & Offline-First PWA:** `touch-action: manipulation`, `user-select: none`, `100%`/`100vh`/`100dvh` viewport cascade (zero `inset:`), `./boot-guard.js` + `ErrorBoundary`, Web Audio API unlocked on first tap, offline Service Worker (`sw.js`), landscape primary on iPad (`1024×768`) + responsive portrait/landscape phone fallback (`844×390` & `390×844`).
- **Automated Verification:** Vitest suite covering K–3 math generator, spaced-repetition queue, anti-mash & shield logic, URL param sanitization, parental gate validation, upgrade/evolution logic, and `localStorage` sanitization.
