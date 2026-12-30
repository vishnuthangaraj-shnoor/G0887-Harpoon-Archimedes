# G0887: Harpoon Archimedes

A 2D educational mechanical-physics puzzle game set across floating **sky-whale cloud docks**, built with **pure HTML5, CSS3, and Vanilla JavaScript (ES6+)** using native HTML5 Canvas 2D and the Web Audio API. Zero frameworks, zero bundlers, zero external dependencies, and 100% offline-ready.

## Quick Start

### Option A — Direct from disk (`file://`)
Double-click `index.html` (or drag it into Chrome, Edge, Firefox, or Safari). All scripts use ordered classic `<script defer>` files under the `window.HA` namespace, so there are **zero CORS errors** from `file://`.

### Option B — Local static HTTP server
```bash
cd "G0887-Harpoon_Archimedes"
python3 -m http.server 8080
```
Then open <http://localhost:8080>.

### Diagnostic & Test Flags
- `?debug=1` — Enables verbose `DEBUG` logging and reveals QA jump controls inside the Diagnostics Drawer.
- `?test=1` — Automatically runs the zero-dependency in-browser verification suite and displays the pass/fail summary overlay.

## Controls

| Action | Primary Keyboard | Secondary Keyboard | Mouse / Touch |
| --- | --- | --- | --- |
| Rotate Screw Forward (Lift) | `D` / `→` | `E` (hold) | Drag crank clockwise / Scroll Up |
| Rotate Screw Reverse (Purge) | `A` / `←` | `Q` (hold) | Drag crank counter-clockwise / Scroll Down |
| Switch Active Screw | `1` / `2` / `3` | `Tab` (cycle) | Click screw hub / anchor socket |
| Anchor Harpoon / Splice Cable | `Space` | `Enter` | Left-click anchor or splice ring |
| Toggle Diverter Gate (`L4–L5`) | `G` | — | Click brass valve lever |
| Trigger Flare Beacon (`L2–L5`) | `F` | — | Click Flare pill in HUD |
| Aim Headlamp (`L4–L5`) | Follows active screw | `W` / `S` nudge | Follows cursor inside canvas |
| Pause / Resume | `Esc` / `P` | — | Click Pause button |
| Instant Restart Level | `R` | — | Click Retry button |
| Mute / Unmute Audio | `M` | — | Click Speaker icon |
| Toggle Diagnostics Drawer | `` ` `` / `F3` | — | Click Diagnostics icon |

## Five-Level Campaign

1. **Level 1 — Calm Shallows:** Single screw, guided step-gated tutorial, wide slow spotlight.
2. **Level 2 — Split Current:** Two split screws and cisterns, rotating spotlight, Flare Beacon intro.
3. **Level 3 — Gale Winchway:** Two-stage cascade with mid surge basin, dual spotlights, wind gusts, lightning reveals, and cable-snap splice recovery.
4. **Level 4 — Leviathan Drift:** Breathing sky-whale dock, brass diverter valve, brine debris reverse-purging, and player headlamp.
5. **Level 5 — Crown of the Sky-Whale:** Three-stage network feeding three shuttered crown cisterns under squalls and eclipse dimming.

## Architecture

- **Zero-build modular design:** 62 files total (1 HTML, 1 SVG, 1 README, 6 CSS, 53 JS). Soft cap 400 lines/file, hard cap 500 lines/file.
- **Multi-layer DPR Canvas (`1280 × 720` logical space):**
  - `#canvas-bg` — Parallax cloud-sea, distant sky-whales, dock ribs.
  - `#canvas-world` — Cutaway Archimedes screws, helical vanes, winch cables, water parcels, brine debris, cisterns, particles.
  - `#canvas-light` — Offscreen composited darkness mask with smooth `destination-out` spotlight cones, headlamp, lightning, and flare cutouts.
- **Accessible DOM UI:** Crisp glassmorphic HUD, menus, modals, Science Codex, and Diagnostics Drawer layered over the canvas.
- **Core safeguards:** Fixed `60 Hz` timestep (`0.05 s` delta clamp), strict screen/sub-state FSM, allowlisted Event Bus with scoped cleanup, structured ring-buffer logger with JSON export, and versioned `localStorage` save schema (`ha_save_v1`).

## Directory Structure

```text
G0887-Harpoon_Archimedes/
├── index.html          # Semantic shell, 3 canvases, ordered <script defer> loader
├── favicon.svg         # Procedural brass Archimedes screw icon
├── README.md           # Setup, controls, campaign & architecture guide
├── css/                # 00-tokens -> 05-accessibility-print
└── js/
    ├── core/           # namespace, constants, logger, events, math, fsm, storage, state, loop
    ├── audio/          # Web Audio engine, mechanical SFX, tension alerts, ambient/fanfare
    ├── physics/        # screw kinematics, parcels, cable tension, spotlight logic, dock motion
    ├── gameplay/       # input, harpoon/splice, cisterns, hazards, scoring, tutorial, campaign
    ├── levels/         # schema validator, levels 01-05, registry
    ├── render/         # canvas manager, sky, screw, winch, water, lighting, fx, orchestrator
    ├── ui/             # dom helpers, menu, level select, hud, overlays, modals, diagnostics, orchestrator
    ├── tests/          # zero-dep in-browser test runner & suites (?test=1)
    └── main.js         # deterministic boot entry point
```

## License

Educational game project for the KPR 2D Games collection.
