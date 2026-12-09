# Genesis Engine: summary

## Run it
```bash
npm install
npm run dev          # open the printed URL (default http://localhost:5173)
```
Offline/static: `npm run build`, then `npm run preview` (or serve `dist/` with any static server).
Tests: `npm test`. Screenshot check: `npm run build && node scripts/screenshot.mjs shots/check.png 1.0`.

## What to try first (5 minutes)
1. **Press `T`** for the ~90-second guided tour.
2. **Press Space** and watch the cosmic web form from z = 49 to today. Then press `H` to find halos and click the biggest blue marker.
3. **Dark Matter Lab** (`Shift+D`): switch Cold → Warm (0.1 keV) → None + MOND. The seed is the same, so the differences come from the physics alone. Compare the halo mass functions.
4. **Physics panel** (`L`): drag ΩΛ up to 2 while the simulation runs and watch growth freeze. Set it to −0.5 and the universe recollapses (the a(t) chart shows it).
5. **Missions** (`M`):
   - Missing Mass: start at "Nothing", then add a CDM halo and tune ε and the feedback slope.
   - Hubble Tension: try fixing it with early dark energy alone, then with a calibration error alone.
   - Fine-Tuning: weaken the strong force by 7%.
6. **Great Silence** (`F`): narrow the "life begins" uncertainty and watch P(alone) swing.
7. **God Tools** (`G`): drop a black hole (`B`), collide clusters (`K`), inject dark energy (`J`). Turn on sound (`V`).
8. **Share:** the URL hash holds the seed and settings, so copying the link reproduces this exact universe.

## New in v2 (quick start)
- **Find anything:** Ctrl+K searches every action, setting and lesson; `X` opens the Explore menu; `,` opens Settings.
- **Where to start:** `WHAT_TO_TRY_FIRST.md` is a 10-minute tour of the new features. `DEMO_SCRIPT_2MIN.md` is a 2-minute demo you can present.
- **What changed:** `CHANGELOG.md` lists exactly what was added, and confirms that nothing existing changed.
- **Language:** the app always opens in English.
- **Automated checks:** `?test=1` runs a tiny 4.9k-particle universe.

## Status
v1: steps 1–7 and all three stretch features are done. v2: Phases 1–7 are done (see `CHANGELOG.md`): the CMB viewer (`C`), multiverse side-by-side (`U`) and the 12-universe gallery (`Y`). `PROGRESS.md` tracks status and `DECISIONS.md` logs design decisions.

## Performance notes
- **Simulation:** runs in a Web Worker at roughly 60–90 ms per PM step for 216k particles on a 64³ mesh. A full Big Bang → today run takes about 10–15 s at 1× speed.
- **Rendering:** independent of the simulation, so it runs at display rate.
- **Particle count:** `nPart=48` in the URL hash (110k particles) suits slower machines. Valid range 16–80.
