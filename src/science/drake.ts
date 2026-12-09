/**
 * Monte Carlo Drake equation, in the spirit of Sandberg, Drexler & Ord (2018) "Dissolving the Fermi Paradox":
 * instead of point estimates, each factor is drawn log-uniformly over our uncertainty, and we report
 * the probability that N (other civilisations) is zero.
 * N_galaxy = R* · fp · ne · fl · fi · fc · L   (current communicating civilisations in a Milky-Way-like galaxy)
 */
import { RNG } from '../physics/rng';

export interface Factor { key: string; label: string; filter: string; center: number; width: number; min: number; max: number; unit: string; note: string }

/** center/width in log10; fractions are capped at 1. Defaults are OUR choices, loosely inspired by SDO 2018. */
export const FACTORS: Factor[] = [
  { key: 'R', label: 'R* star formation rate', filter: 'Astronomy (measured)', center: 0.3, width: 0.6, min: -1, max: 2, unit: 'stars/yr', note: 'Milky Way ≈ 1–3 stars per year (measured).' },
  { key: 'fp', label: 'fp stars with planets', filter: 'Astronomy (measured)', center: -0.1, width: 0.4, min: -2, max: 0, unit: '', note: 'Kepler/TESS: most stars have planets (measured).' },
  { key: 'ne', label: 'ne habitable planets per system', filter: 'Astronomy (partly measured)', center: -0.7, width: 1, min: -3, max: 0, unit: '', note: 'Rocky planets in the habitable zone: roughly 0.1–0.5 per Sun-like star (uncertain).' },
  { key: 'fl', label: 'fl life begins', filter: 'Filter 1: abiogenesis', center: -3, width: 8, min: -30, max: 0, unit: '', note: 'Completely unknown. We have one example; life started early on Earth, which hints at but does not prove an easy start.' },
  { key: 'fi', label: 'fi intelligence evolves', filter: 'Filter 2: complexity & intelligence', center: -2, width: 4, min: -12, max: 0, unit: '', note: 'Unknown. Complex cells arose once on Earth, after ~2 billion years.' },
  { key: 'fc', label: 'fc technology & detectable signals', filter: 'Filter 3: technology', center: -1, width: 2, min: -6, max: 0, unit: '', note: 'Unknown.' },
  { key: 'L', label: 'L lifetime of a signalling civilisation', filter: 'Filter 4: survival', center: 4, width: 6, min: 1, max: 10, unit: 'years', note: 'Unknown. We have been detectable for about 100 years.' },
];

export type Settings = Record<string, { center: number; width: number }>;

export function defaultSettings(): Settings {
  return Object.fromEntries(FACTORS.map((f) => [f.key, { center: f.center, width: f.width }]));
}

export interface MCResult { logN: Float64Array; pAloneGalaxy: number; pAloneBox: number; pAloneObservable: number; medianN: number; meanN: number }

/** Observable-universe comoving volume / simulation box volume (h = 0.677). */
export const OBSERVABLE_OVER_BOX = ((4 / 3) * Math.PI * 14300 ** 3) / (100 / 0.677) ** 3;

/**
 * @param galaxiesInBox Milky-Way-equivalents of stellar mass in the simulation box (from halos)
 */
export function monteCarlo(s: Settings, draws: number, seed: string | number, galaxiesInBox: number): MCResult {
  const rng = new RNG(seed);
  const logN = new Float64Array(draws);
  let pg = 0, pb = 0, po = 0, mean = 0;
  for (let d = 0; d < draws; d++) {
    let l = 0;
    for (const f of FACTORS) {
      const { center, width } = s[f.key];
      let v = center + (rng.next() - 0.5) * width;
      if (f.max <= 0) v = Math.min(0, v); // fractions ≤ 1
      l += v;
    }
    logN[d] = l;
    const N = Math.pow(10, l);
    mean += N;
    pg += Math.exp(-N);
    pb += Math.exp(-N * galaxiesInBox);
    po += Math.exp(-N * galaxiesInBox * OBSERVABLE_OVER_BOX);
  }
  const sorted = Float64Array.from(logN).sort();
  return { logN, pAloneGalaxy: pg / draws, pAloneBox: pb / draws, pAloneObservable: po / draws, medianN: Math.pow(10, sorted[draws >> 1]), meanN: mean / draws };
}

/** Stellar mass of a halo (Msun) — crude constant stellar-to-halo ratio for group/cluster-scale halos. */
export const stellarMass = (haloMassMsunH: number, h: number) => 0.01 * (haloMassMsunH / h);
export const MW_STELLAR = 6e10;
