# Changelog

## v2: "Flagship" (branch `improve-v2`)

v2 only adds things. Everything new lives in `src/v2/`, `public/`, `docs/`, `scripts/` and new test files.
The v1 physics, controls, visuals and the `#` URL seed format are unchanged; the last section lists every v1 file that was touched and why.

### Added

**Friendly layer (Phase 1)**
- A 6-step interactive tutorial. It runs once, on a true first visit only, can be skipped, and can be replayed from Settings or Ctrl+K.
- **Simple** mode (the new "Quick controls" panel with 5 key sliders) and **Advanced** mode (exactly the original layout). Only first visits default to Simple.
- Tooltips on every control, a searchable glossary (`I`), and a live "What am I looking at?" box.
- Explore menu (`X`), command palette (Ctrl+K), settings panel (`,`).
- A loading screen with real progress from the worker, plus friendly error messages (no WebGL, worker crash).
- Quality tiers, picked automatically or set by hand. They change rendering only; the particle count changes only when you press "Apply".
- Accessibility:
  - colour-blind-safe palettes (viridis, cividis, mono)
  - reduced motion (follows the OS setting)
  - high contrast and large text
  - full keyboard navigation
  - screen-reader labels and live announcements
- A touch layout with large controls and gestures.
- `?test=1` mode (4,913 particles on a 16³ mesh) for automated checks.

**Time and state (Phase 2)**
- A cosmic timeline with clickable epochs (keys `1`–`8`). Epochs outside the simulation are marked as such.
- Undo/redo (Ctrl+Z / Ctrl+Shift+Z).
- Named save slots, JSON export/import, and copy-link.
- A camera-path editor: record waypoints, play them back smoothly, and export WebM video.
- Photo mode (Shift+P): hides the UI and adds bloom, exposure and field-of-view controls, then saves a 2× PNG.

**Science views (Phase 3).** Each view is tagged REAL, MODEL or APPROXIMATION.
- Live graphs:
  - measured P(k) against linear theory
  - a(t)
  - Hubble diagram (theory curves)
  - simulated rotation curve next to the Milky Way's (Eilers et al. 2019 fit)
  - halo mass function against Sheth–Tormen
- Dark-energy fate selector (Heat Death, Big Rip, Big Crunch). It rebuilds the universe consistently from the Big Bang.
- A Sachs–Wolfe CMB map made from this box's own initial fluctuations, with its power spectrum.
- Gravitational waves: a black-hole merger chirp (Peters inspiral relation, ISCO, ringdown fits), shown and played as audio.
- Black-hole lensing: a ray-marched Schwarzschild view with an accretion disk.
- Stellar evolution: an HR diagram with clickable stars, lifecycles by mass, and remnants.
- Exoplanet explorer: Kopparapu 2014 habitable zones and honest habitability rules.
- Galaxy collision lab: restricted N-body with mass ratio and impact angle.
- A Powers-of-Ten zoom ruler.

**Game and learning (Phase 4)**
- A mission coach: hints, 3 difficulty levels, score history.
- 32 local achievements.
- A daily challenge seeded from the date, with a shareable text or PNG card.
- Learn mode: 8 lessons, each with a 3-question quiz.
- Teacher/classroom mode (`?class=` link with locked parameters).
- A JSON scenario format and a script console. The format is documented in `docs/SCENARIOS.md`.

**Content and sharing (Phase 5)**
- The Universe Museum: 20 one-click exhibits, each explained (16 from the brief, plus weakening dark energy, hot dark matter, "H₀ = 73, nothing else changed" and red-tilted ripples).
- 4-universe multiverse with lock-step time.
- WebM and GIF recording of the current view.
- Procedural music driven by the simulation (Shift+M), with volume and mute.
- An installable offline PWA (manifest, service worker, icons).

**Extras (after Phase 7)**
- A "Build your own universe" wizard: 6 plain-language questions, a live honest preview (geometry, age, fate, structure), then one click to build the universe from the Big Bang.
- 4 more museum exhibits (see above).
- Polish:
  - Timeline labels no longer collide.
  - Tooltips appear only during keyboard navigation.
  - The Explore menu is ordered by importance.
  - Corrected epoch ages and dark-energy timing, the Big Rip time and the Hubble-solved age gap, each now tied to the code by a test.

**Reach (Phase 6)**
- An i18n framework, with English as the source of truth and Hindi available. **The app always opens in English.** Hindi shows only when picked in Settings for that visit, or with `?lang=hi`.
- WebXR viewing with a plain fallback message.
- A performance panel (`` ` ``).
- An optional WebGPU compute *check* behind `?webgpu=1`. The simulation itself always runs on the CPU path.

### Changed (v1 files touched; every change keeps v1 behaviour by default)
| File | Change | Why the default is unchanged |
|---|---|---|
| `index.html` | manifest/icon/theme-color `<link>`s, static `#loading` overlay | the overlay hides on the first `state` event |
| `src/main.ts` | WebGL start wrapped in try/catch for a friendly message | same code path when WebGL works |
| `src/app.ts` | `?test=1` flag, `off()`, `progress` event, worker `onerror` hook | the query flag is absent by default; events are only extra |
| `src/features/index.ts` | one dynamic `import('../v2/index')` | the v1 UI is built before it runs |
| `src/physics/cosmology.ts` | `deTerm()` for an optional dark-energy `w` | returns exactly `OL` when `w` is undefined or −1 |
| `src/physics/params.ts` | optional `grid`, `w` | `w` is written to the hash only when ≠ −1; `grid` never is |
| `src/physics/ic.ts`, `pm.ts`, `sim.worker.ts`, `protocol.ts` | optional progress callback, mesh size from `params.grid ?? 64` | defaults to 64 |
| `src/render/scene.ts` | `uPalette` uniform | 0 = the original colour ramp |
| `src/style.css` | loading-overlay styles; panel top offset follows the real toolbar height | identical when the toolbar is one row (it fixes an overlap when it wraps) |

### Not changed
- **Physics:** the v1 physics, integrator, IC generator and halo finder.
- **v1 features:** missions, Great Silence, god tools, sound, tour, CMB viewer, 2-universe multiverse and 12-preset gallery.
- **Old seed URLs:** they produce bit-identical universes. `tests/regression.test.ts` checks FNV fingerprints of the default universe, an old WDM URL and a MOND run, all recorded on `main` before v2.
