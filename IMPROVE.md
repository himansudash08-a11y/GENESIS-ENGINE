# improve-v2 — audit & plan

## Baseline (main @ 5475754, before any change)
- `npm install`: OK, 0 vulnerabilities. Runtime dep: three; dev: vite 8, typescript 7, vitest 5, @types/three.
- `npm run build`: OK (tsc --noEmit + vite build), main chunk 582 kB (147 kB gzip).
- `npm test`: 4 files, 21 tests, all pass (~6 s).
- Seed fingerprints recorded in `tests/regression.test.ts` (default universe ICs, an old WDM URL, a MOND run).

## Already existed (skipped, not rebuilt)
Friedmann + PM N-body, CDM/WDM/MOND, FoF + inspector, 3 missions, Great Silence, god tools, drone sonification,
10-step tour, screenshot, `?` help, toy CMB viewer, 2-universe multiverse, 12-preset gallery.

## Rules applied
Everything additive in `src/v2/`. Existing screens only change behind settings whose defaults reproduce current behaviour.
New URL options use the query string (`?test=1`, `?class=…`, `?lang=hi`) — the `#` hash seed format is untouched.

## Phase 7 regression pass (improve-v2)
- `npm run build`: OK. `npm test`: 11 files, 87 tests, all pass.
- `tests/regression.test.ts` was also run against untouched `main` code. The 4 seed-fingerprint tests pass with identical hashes on both branches; the 5th tests the new `w` option, which does not exist on main (expected failure). Old seed URLs reproduce the same universe.
