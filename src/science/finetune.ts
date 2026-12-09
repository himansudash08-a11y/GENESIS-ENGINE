/**
 * Fine-tuning toy model. Every relation is a crude scaling law, normalised so that our universe
 * (all multipliers = 1) reproduces familiar numbers. Thresholds are order-of-magnitude literature estimates
 * and several are actively debated — the UI says so next to each.
 */
export interface Constants {
  alpha: number; // fine-structure constant multiplier (EM strength)
  alphaS: number; // strong-force strength multiplier
  G: number; // gravitational constant multiplier
  beta: number; // electron/proton mass ratio multiplier
  lambda: number; // cosmological constant multiplier
}
export const OURS: Constants = { alpha: 1, alphaS: 1, G: 1, beta: 1, lambda: 1 };

export interface Check { id: string; label: string; ok: boolean; warn?: boolean; value: string; why: string; source: string }

export function evaluate(c: Constants): { checks: Check[]; starsShine: boolean; habitable: boolean; mMin: number; mMax: number; lifetimeGyr: number } {
  const dS = c.alphaS - 1, dA = c.alpha - 1;
  // 1. deuteron binding energy (MeV): 2.22 today, unbound ~6% weaker strong force
  const Bd = 2.22 * (1 + dS / 0.06) - 0.2 * dA; // weak EM correction (Coulomb-free n-p system: small)
  // 2. diproton binding: unbound by ~0.09 MeV today; binds if strong force ~4% stronger (estimates 2–10%)
  const Bpp = -0.09 + 2.22 * dS / 0.06 * 0.04 - 0.4 * dA;
  // 3. Hoyle resonance tolerance (Oberhummer, Csótó & Schlattl 2000)
  const hoyle = Math.hypot(dS / 0.005, dA / 0.04);
  // 4. stellar mass window (Adams 2008-style scaling): M_min ∝ (α²/αs²/β)^(3/4) G^(-3/2), M_max ∝ G^(-3/2)
  const mMin = 0.08 * Math.pow((c.alpha ** 2) / (c.alphaS ** 2) / c.beta, 0.75) * Math.pow(c.G, -1.5);
  const mMax = 150 * Math.pow(c.G, -1.5);
  // 5. lifetime of a typical star (fixed fraction of the Chandrasekhar mass): t ∝ ε α² / (G β²), ε ∝ αs²
  const lifetimeGyr = 10 * (c.alpha ** 2) * (c.alphaS ** 2) / (c.G * c.beta ** 2);
  // 6. heaviest stable nucleus Z_max ∝ αs/α (≈ 100 today)
  const zMax = 100 * c.alphaS / c.alpha;
  const ignite = Bd > 0 && mMin < mMax;
  const checks: Check[] = [
    { id: 'deuteron', label: 'Deuterium is bound', ok: Bd > 0, value: `B = ${Bd.toFixed(2)} MeV`, why: 'Hydrogen fusion in stars goes p + p → deuterium. Unbound deuterium: no stable fusion chain, no ordinary stars.', source: 'Barrow & Tipler 1986; Pochet et al. 1991 (≈6% weaker strong force)' },
    { id: 'stars', label: 'Stars can ignite', ok: ignite, value: `${mMin.toPrecision(2)} – ${mMax.toPrecision(3)} M☉`, why: 'A star must get hot enough to fuse before electron degeneracy halts its collapse, but not so massive that radiation pressure blows it apart.', source: 'Scaling after Adams 2008, "Stars in other universes"' },
    { id: 'lifetime', label: 'Stars live > 1 Gyr', ok: lifetimeGyr > 1, value: `${lifetimeGyr.toPrecision(2)} Gyr`, why: 'On Earth, complex life took ~4 Gyr. Short-lived stars leave little time for chemistry to become biology.', source: 'Toy scaling t ∝ α² αs² / (G β²) — illustrative only' },
    { id: 'carbon', label: 'Carbon AND oxygen made', ok: hoyle < 1, value: `${(hoyle * 100).toFixed(0)}% of tolerance`, why: 'Carbon forms via the Hoyle resonance in ¹²C. Shift it and stars make almost all carbon or almost all oxygen, not both.', source: 'Oberhummer et al. 2000 (±0.5% strong, ±4% EM); Epelbaum et al. 2013 find a few % (debated)' },
    { id: 'nuclei', label: 'Heavy nuclei stable', ok: zMax >= 26, value: `Z_max ≈ ${zMax.toFixed(0)}`, why: 'Electric repulsion between protons fights the strong force. Without stable nuclei up to iron (Z = 26), there are no rocky planets.', source: 'Order-of-magnitude: Z_max ∝ αs/α' },
    { id: 'molecules', label: 'Ordered molecules', ok: c.beta < 30, value: `mₑ/mₚ = 1/${(1836 / c.beta).toFixed(0)}`, why: 'Because electrons are much lighter than nuclei, atoms in molecules sit still in well-defined places. Crystals and DNA rely on this.', source: 'Barrow & Tipler 1986 (qualitative; threshold here is illustrative)' },
    { id: 'galaxies', label: 'Galaxies form', ok: c.lambda < 300 && c.lambda > -30, value: `Λ × ${c.lambda.toPrecision(3)}`, why: 'Too much dark energy pulls matter apart before gravity can build galaxies. Too much negative Λ makes the universe recollapse early.', source: 'Weinberg 1987; Martel, Shapiro & Weinberg 1998 (order of magnitude)' },
    { id: 'diproton', label: 'Diprotons unbound', ok: Bpp < 0, warn: Bpp >= 0, value: Bpp >= 0 ? 'bound' : 'unbound', why: 'If two protons could stick together, hydrogen might burn explosively fast. Later work (MacDonald & Mullan 2009; Barnes 2015) argues stars could still work, so this is a warning, not a failure.', source: 'Dyson 1971; debated' },
  ];
  const hard = checks.filter((k) => !k.warn);
  return { checks, starsShine: ignite && lifetimeGyr > 0.01, habitable: hard.every((k) => k.ok), mMin, mMax, lifetimeGyr };
}
