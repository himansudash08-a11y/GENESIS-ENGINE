# Genesis Engine: "Rewrite the Universe"

A browser-based cosmos simulator. You watch a universe form from the Big Bang onward, change the laws of physics while it runs, and test simplified versions of real unsolved problems against it.

Built with Vite, TypeScript and Three.js (WebGL2). There is no backend and no API key, and it works offline. Its only runtime dependency is `three`.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 21 vitest tests
npm run build    # static site in dist/ (open with `npm run preview`)
```

---

## What is simulated, and how

### 1. Expansion: the Friedmann equation
`H(a)² = H₀² [Ωr a⁻⁴ + Ωm a⁻³ + Ωk a⁻² + ΩΛ]`, where `Ωk = 1 − Ωm − ΩΛ − Ωr`.
- Cosmic time is computed as `t(a) = ∫ da / (a H)` with Simpson's rule, using the substitution `a = u²` so the integrand stays finite as a → 0. Tests check the result against the exact Einstein–de Sitter and flat-ΛCDM solutions to a relative error of 10⁻⁶.
- **Approximation:** dark energy is a true cosmological constant (w = −1). The N-body code ignores radiation (Ωr ≈ 9×10⁻⁵), which is negligible after the simulation starts at z = 49.

### 2. Structure: particle-mesh N-body in comoving coordinates
The code uses units where the box is L = 1 (shown as 100 Mpc/h) and H₀ = 1, with the scale factor a as the time variable:

```
dx/da = p / (a³ E(a))        p = a² dx/dt
dp/da = −∇φ / (a² E(a))      ∇²φ = 1.5 Ωm δ
```

- **Particles and mesh:** 60³ = 216,000 particles. Forces are computed on a 64³ mesh.
- **Mass assignment:** cloud-in-cell (CIC) is used both to deposit mass onto the mesh and to interpolate forces back to the particles.
- **Poisson solver:** a hand-written radix-2 3D FFT solves for the potential with the Green's function −1/k².
- **Forces:** the potential is differenced with a two-point central difference. Combined with symmetric CIC, this makes pairwise forces antisymmetric, so total momentum is conserved to round-off. This is tested.
- **Time integration:** kick–drift–kick leapfrog. The drift and kick coefficients `∫da/(a³E)` and `∫da/(a²E)` are integrated exactly over each step.
- **Where it runs:** in a Web Worker, at roughly 60–90 ms per step on a laptop CPU. Rendering is decoupled and runs at display rate.
- **Approximations and limits:**
  - The force resolution is about 1.5 Mpc/h (comoving). Anything smaller is softened, so the simulation cannot resolve individual galaxies.
  - Each particle has a mass of about 4×10¹¹ M☉/h.
  - The box is periodic, so there are no modes larger than 100 Mpc/h.
  - Particles feel gravity only: no gas, no star formation, no feedback.

### 3. Initial conditions
- **Field:** a Gaussian random field. White noise is drawn in real space from the seed, so every dark-matter model shares the same phases.
- **Power spectrum:** `P(k) ∝ kⁿˢ T²(k)`, using the **BBKS** transfer function with the Sugiyama baryon shape correction.
- **Normalisation:** σ₈, computed with the continuous integral.
- **Displacements:** Zel'dovich (first-order Lagrangian) displacements and velocities at a = 0.02.
- **Approximations:**
  - No baryon acoustic wiggles.
  - No 2LPT, so there are small transients from the start.

### 4. Dark Matter Lab
| Model | What we do | Approximation |
|---|---|---|
| Cold (ΛCDM) | standard | n/a |
| Warm | CDM spectrum × Bode, Ostriker & Turok (2001) cutoff for a thermal relic of mass m | no free-streaming velocities in the particles |
| None + MOND | only Ωb gravitates; the Newtonian mesh field is boosted cell by cell by ν(y) = 1/(1 − e^−√y), y = \|g\|/a₀ | **toy model**: not AQUAL/QUMOND, and it ignores the external-field effect. It starts from the CDM initial field, which favours MOND (real baryon-only fluctuations would be smaller and wigglier) |

**Halo finder:** friends-of-friends with b = 0.2 and at least 20 particles, using a cell list and union-find. The smallest halo it can find is about 8×10¹² M☉/h, the mass of a galaxy group.

**Inspector:** shows halo mass, RMS radius, bulk velocity and a rotation curve `v = √(G M(<r)/r)` from a spherical average. The "visible only" curve scales the total by √(Ωb/Ωm). That assumes baryons trace dark matter; in real galaxies they are more concentrated.

### 5. Mystery Missions
All three use **analytic, simplified models**. The 3D simulation cannot resolve the relevant scales. Each panel labels its model.

- **The Missing Mass.** A Freeman exponential disk (Bessel functions from Abramowitz & Stegun polynomial approximations) is combined with either an NFW halo, nothing, or a MOND boost.
  - **Halo mass:** set by Ωb/Ωm and a disk formation efficiency ε. ε can scale with galaxy mass (the "feedback slope", which mimics abundance matching).
  - **Target:** the empirical **baryonic Tully–Fisher relation**, M_b = 47 v⁴ (McGaugh 2012), with a flat outer curve. This is a stylised generic shape, *not data from any specific galaxy*.
  - **Score:** flatness averaged over three galaxy sizes, multiplied by a factor for consistency with non-galaxy evidence (CMB, clusters, Lyman-α). MOND fits galaxies very well in this model, and the explanation says so.
- **The Hubble Tension.**
  - **Data:** Planck 2018 (H₀ = 67.36 ± 0.54) and SH0ES 2022 (73.04 ± 1.04).
  - **CMB side:** the H₀ the CMB "infers" comes from holding θ* = r_s/D_M(z*) fixed. The model is calibrated to the Planck best fit, so standard physics returns 67.36 by construction.
  - **Knobs:**
    - an early-dark-energy shrink of r_s, with r_s ∝ (Ωm h²)^−¼ as a fitting approximation;
    - a distance-ladder calibration bias;
    - Ωm.
  - **Plausibility penalties:** shown explicitly. They are **our judgement**, not measurements.
- **Fine-Tuning.**
  - **Model:** power-law toy scalings normalised so that our universe passes, combined with order-of-magnitude thresholds from the literature. Sources are cited in the UI:
    - deuteron binding (about 6% weaker strong force unbinds it);
    - the Hoyle resonance (Oberhummer et al. 2000);
    - the stellar mass window (scaling after Adams 2008);
    - stellar lifetime;
    - the stability of heavy nuclei;
    - mₑ ≪ mₚ;
    - Weinberg's bound on Λ.
  - **Diproton binding:** shown as a warning, because whether it matters is debated.
  - Several of these thresholds are themselves contested, and the panel says which.

### 6. The Great Silence
This is a Monte Carlo Drake equation in the spirit of Sandberg, Drexler & Ord (2018).
- **Sampling:** each factor is drawn log-uniformly within a range you choose, giving a centre and a width in dex. There are 4,000 draws.
- **Result:** `P(alone) = ⟨e^−N⟩`. It is reported for one galaxy, for the simulated box, and for the observable universe (the box volume scaled up).
- **Civilisations in halos:** each halo gets 1% of its mass in stars, and civilisations scale with stellar mass relative to the Milky Way.
- **Fermi Map:** shows one Poisson realisation.
- **Approximations:**
  - Steady state, with no time evolution and no light-cone effects.
  - The "us" marker is a labelled stand-in, because the Local Group is below the resolution.
- The default ranges are ours, not SDO's exact distributions.

### 7. God tools
| Tool | What it does | Approximation |
|---|---|---|
| Black hole | adds a point mass that is deposited on the mesh and integrated like a particle | softened to the mesh scale; no horizon or accretion physics; the masses are exaggerated |
| Dark energy | adds a constant to H²/H₀², keeping curvature fixed | the change is instantaneous |
| Collision | adds ±1000 km/s to every particle of the two biggest halos | collisionless, so there is no gas "bullet" |

### 8. Sonification
WebAudio synthesis with no audio files.
- The drone's pitch follows the expansion rate H(a)/H₀.
- Its filter brightness and loudness follow the clumpiness σδ.
- A bell sounds when the halo finder finds more halos. Heavier biggest halos give a lower pitch.

---

## Limitations (please read)
- This is a teaching and exploration tool, **not a research code**. The resolution is far too low for galaxy-scale physics, and the box is small.
- There are no baryons, gas, star formation, feedback, neutrinos, radiation transfer or relativistic effects.
- The "warm" and "MOND" models are qualitative stand-ins.
- Mission scores are game mechanics on top of simplified models. A high score does not mean a theory is right.
- All real numbers quoted (Planck, SH0ES, the BTFR normalisation, literature thresholds) are cited in the UI. No made-up observational data is presented as real.
- Long runs into the far future (a > 3) are stopped.

## Accessibility
- Every control is a native button, slider or select.
- Panels are labelled dialogs and close with Esc.
- A full keyboard map is available: press `?`.
- Flying the camera works with W A S D Q E.
- Readouts are text, not only colour.

## Project layout
```
src/physics/   cosmology.ts fft.ts ic.ts pm.ts halos.ts rng.ts params.ts   (pure, tested)
src/science/   galaxy.ts hubble.ts finetune.ts drake.ts                      (mission models, tested)
src/features/  UI panels: universe, dark matter lab, missions, great silence, god tools, audio, tour, stretch
src/render/    scene.ts (Three.js point cloud + markers)
src/sim.worker.ts  N-body worker        tests/  vitest        shots/  one Playwright screenshot per step
```

## Stretch features
| Feature | What it does | Approximation |
|---|---|---|
| CMB viewer (`C`) | a toy angular power spectrum with a flat-sky Gaussian map. Peak positions follow H₀ and Ωm through the same θ* model as the Hubble mission; peak heights follow Ωb and nₛ | **not a Boltzmann code**; the shape was tuned by eye to resemble Planck |
| Multiverse (`U`) | your universe next to a variant, run from the same seed in a second worker, shown as projected density | 40³ particles each |
| Gallery (`Y`) | 12 preset universes, from Planck ΛCDM to Big Crunch, warm dark matter, MOND, baryons-only and more | none |

---

## v2 features

v2 only adds things (see `CHANGELOG.md`). Old seed links reproduce bit-identical universes. The app always opens in **English**; Hindi is optional (Settings, or `?lang=hi`).

**Finding things**
- **Explore:** press `X`.
- **Command palette:** Ctrl+K searches every action, setting, lesson and glossary term.
- **Settings:** press `,`.

**Trust tags.** Every science view carries one of three tags:
- **REAL** means published observations or exact formulas.
- **MODEL** means a standard physical model, computed properly within its stated assumptions.
- **APPROXIMATION** means a deliberate simplification or illustration.

### What each new feature is, and how honest it is
| Feature | Where | What is computed | Tag and caveats |
|---|---|---|---|
| Tutorial, Simple/Advanced mode, tooltips, glossary, "What am I looking at?" | first visit; `,`; `I` | describes the live state (a, z, age, clumping) | text only |
| Cosmic timeline | bottom bar, keys `1`–`8` | log(a) over the simulated range [0.02, 3]; "Go there" re-simulates to that epoch | inflation, first atoms and heat death are **outside the simulation** and say so |
| Undo/redo, save slots, JSON, copy link | Ctrl+Z; Explore | saves store parameters, scale factor and camera | black holes and injected dark energy are not saved (the UI says so) |
| Camera paths, photo mode | Explore; Shift+P | Catmull–Rom waypoints; bloom only in photo mode | none |
| Matter power spectrum | Graphs | CIC deposit, deconvolved, shot noise removed, against linear P(k) | MODEL. Only ~1 decade of k is resolved; it departs from linear at high k (nonlinear) and very high k (mesh limit), and the note says which |
| a(t), Hubble diagram | Graphs | Friedmann integration; distance modulus | MODEL. **No supernova data points are drawn**, to avoid showing remembered numbers as data |
| Rotation curves | Graphs | the clicked halo's v(r) next to the Milky Way | the Milky Way curve is the published Eilers et al. 2019 linear fit (REAL). Simulated halos are ~1 Mpc and unresolved below ~1.5 Mpc/h |
| Halo mass function | Graphs | FoF counts against Sheth–Tormen | MODEL; the small box gives few halos |
| Dark-energy fate | Explore | rebuilds with w < −1 (Big Rip) or Λ < 0 (Big Crunch); rip times from Caldwell et al. 2003 | MODEL. Unbinding of planets and atoms happens far below this resolution and is computed analytically, not simulated |
| CMB from the initial fluctuations | Explore | Sachs–Wolfe ΔT/T = −Φ/3 from this box's own initial potential, with its 2D C_ℓ | APPROXIMATION: large-angle term only, no acoustic peaks (the v1 toy viewer `C` is unchanged and linked) |
| Gravitational waves | Explore | Peters quadrupole chirp f(τ), ISCO frequency, ringdown from Berti et al. fits, audio scaled to hearing | MODEL inspiral; merger and ringdown are a damped sinusoid at the final black hole's quasinormal frequency, not a numerical-relativity waveform (APPROXIMATION) |
| Black-hole lensing | Explore | ray marching with the Schwarzschild photon equation x'' = −1.5 h² x / r⁵; thin disk T ∝ r^(−3/4) | APPROXIMATION: non-spinning hole, no full radiative transfer; Doppler beaming and gravitational redshift are a toggle |
| Stellar evolution | Explore | main-sequence L(M), R(M), lifetimes, fates by mass, Salpeter IMF | MODEL: power-law fits, so ages are good to about a factor of 2 |
| Exoplanets | Explore | Kopparapu et al. 2014 habitable zone, equilibrium temperature, Chen & Kipping mass–radius | MODEL; "habitable" means only "liquid water possible by these rules" |
| Galaxy collision | Explore | restricted N-body (test stars plus 2 softened cores, KDK leapfrog) | APPROXIMATION: no dynamical friction or gas, so mergers take longer than in reality |
| Powers of Ten | Explore | the camera zooms down a ladder of real sizes | the single-galaxy rung is an illustration (labelled) |
| Missions coach, achievements, daily challenge | Explore | pass marks 60/80/92; the daily goal is measured from your own run | game mechanics, not science |
| Learn (8 lessons, 3 questions each), classroom links, script console | Explore; `?class=` | see `docs/SCENARIOS.md` | text |
| Universe Museum (20) | Explore | presets that change matter or dark energy keep the **same early-universe ripples** (σ8 rescaled by the growth-factor ratio) | "No dark matter" uses σ8 = 0.05, a textbook order-of-magnitude estimate (APPROXIMATION); "stars can't ignite" only dims the view (illustrative) |
| Multiverse ×4 | Explore | up to 4 universes in a lock-step worker, same Δln a per step | 40³ particles each |
| Build your own universe (wizard) | Explore; Ctrl+K | 6 plain-language questions → parameters; live preview of geometry, age, fate and structure from the same Friedmann and growth code | each preview line is tagged; σ8 uses same-early-ripples scaling; ages are flagged against the oldest stars (~12–13 Gyr) |
| Video/GIF, procedural music | Explore; Shift+M | in-house GIF encoder; music follows growth, density and expansion | the music mapping is artistic |
| PWA, WebXR, performance panel, WebGPU check | install; Explore; `` ` ``; `?webgpu=1` | WebGPU only *validates* a mass-deposit kernel against the CPU | WebXR and WebGPU are **untested on real hardware** |

### v2 limitations
- **v1 gallery (`Y`):** still keeps σ8 fixed today, so its "no dark matter" view is too clumpy. The museum version is the honest one.
- **Translation:** long science paragraphs in the newer panels are English-only in Hindi mode.
- **Untested on real hardware:** 60 fps on a mid-range laptop, WebXR and WebGPU. Every automated check ran in headless software rendering.
- **Recording support:** depends on the browser's MediaRecorder; Safari produces MP4 instead of WebM.
