/**
 * Habitable zones and simple planet habitability rules.
 * REAL fit: Kopparapu et al. (2014) habitable-zone boundaries for a 1 M⊕ planet,
 *   S_eff = S0 + a T + b T² + c T³ + d T⁴ with T = Teff − 5780 K, distance d = sqrt(L / S_eff) AU (2600–7200 K).
 * MODEL: planet generation (log-uniform orbits/masses) and Chen & Kipping (2017) mass–radius power laws.
 * Rules are necessary-but-not-sufficient conditions for surface liquid water, not a probability of life.
 */
import { RNG } from '../../physics/rng';
import { msLuminosity, msRadius, teff, msLifetime } from './stars';

const HZ = {
  recentVenus: [1.776, 2.136e-4, 2.533e-8, -1.332e-11, -3.097e-15],
  runaway: [1.107, 1.332e-4, 1.58e-8, -8.308e-12, -1.931e-15],
  maxGreenhouse: [0.356, 6.171e-5, 1.698e-9, -3.198e-12, -5.575e-16],
  earlyMars: [0.32, 5.547e-5, 1.526e-9, -2.874e-12, -5.011e-16],
} as const;

function seff(c: readonly number[], T: number) {
  const t = Math.max(2600, Math.min(7200, T)) - 5780;
  return c[0] + c[1] * t + c[2] * t * t + c[3] * t ** 3 + c[4] * t ** 4;
}
export interface HabZone { optIn: number; consIn: number; consOut: number; optOut: number }
/** HZ distances in AU for a star of luminosity L (L☉) and Teff (K). cons = conservative, opt = optimistic. */
export function habitableZone(L: number, T: number): HabZone {
  const d = (c: readonly number[]) => Math.sqrt(L / seff(c, T));
  return { optIn: d(HZ.recentVenus), consIn: d(HZ.runaway), consOut: d(HZ.maxGreenhouse), optOut: d(HZ.earlyMars) };
}

/** Equilibrium temperature (K) for albedo A at distance aAU: 278.6 K · L^{1/4} (1−A)^{1/4} / sqrt(a). Earth ≈ 255 K. */
export const tEq = (L: number, aAU: number, A = 0.3) => 278.6 * Math.pow(L, 0.25) * Math.pow(1 - A, 0.25) / Math.sqrt(aAU);

/** Chen & Kipping (2017) mean mass–radius relation, Earth units. */
export function radiusFromMass(M: number): number {
  if (M < 2.04) return Math.pow(M, 0.279);
  if (M < 131.6) return 1.008 * Math.pow(2.04, 0.279 - 0.589) * Math.pow(M, 0.589);
  return 1.008 * Math.pow(2.04, 0.279 - 0.589) * Math.pow(131.6, 0.589 + 0.044) * Math.pow(M, -0.044);
}

export interface Planet { a: number; M: number; R: number; Teq: number; zone: 'too hot' | 'optimistic HZ' | 'conservative HZ' | 'too cold'; verdict: 'potentially habitable' | 'marginal' | 'not habitable'; reasons: string[] }

export interface Star { M: number; L: number; T: number; R: number; lifetimeGyr: number }
export const mainSequenceStar = (M: number): Star => { const L = msLuminosity(M), R = msRadius(M); return { M, L, R, T: teff(L, R), lifetimeGyr: msLifetime(M) }; };

export function assess(star: Star, a: number, M: number): Planet {
  const hz = habitableZone(star.L, star.T), R = radiusFromMass(M), T = tEq(star.L, a);
  const zone = a < hz.optIn ? 'too hot' : a < hz.consIn ? 'optimistic HZ' : a <= hz.consOut ? 'conservative HZ' : a <= hz.optOut ? 'optimistic HZ' : 'too cold';
  const fails: string[] = [], warns: string[] = [];
  if (zone === 'too hot') fails.push('Too close: oceans would boil away (runaway greenhouse).');
  if (zone === 'too cold') fails.push('Too far: even a thick CO₂ atmosphere cannot keep water liquid.');
  if (zone === 'optimistic HZ') warns.push('Only in the optimistic zone (based on Venus and Mars having had water in the past).');
  if (R > 1.6) fails.push(`Radius ${R.toFixed(1)} R⊕ > 1.6 R⊕: most such planets have thick gas envelopes (not rocky).`);
  if (M < 0.1) fails.push('Below ~0.1 M⊕: too small to hold an atmosphere for billions of years.');
  if (star.lifetimeGyr < 1) fails.push(`Star lives only ${(star.lifetimeGyr * 1000).toFixed(0)} Myr: too short for life as we know it to develop (Earth took ~1 Gyr).`);
  if (star.M > 0.1 && star.M < 0.6 && zone !== 'too cold' && zone !== 'too hot') warns.push('Likely tidally locked (one side always faces the star) and exposed to strong flares from a red dwarf.');
  if (star.T > 7200 || star.T < 2600) warns.push('Star outside the 2600–7200 K range of the habitable-zone fit; boundaries are extrapolated.');
  const verdict = fails.length ? 'not habitable' : warns.length ? 'marginal' : 'potentially habitable';
  const reasons = fails.length ? fails : warns.length ? warns : ['Rocky, right temperature for liquid water, long-lived star. This is necessary, not sufficient, for life.'];
  return { a, M, R, Teq: T, zone, verdict, reasons };
}

/** A random planetary system (MODEL: log-uniform orbits 0.02–30 AU spaced by ≥ 1.4× period ratio, log-uniform masses 0.05–1000 M⊕). */
export function generateSystem(star: Star, seed: string | number, n?: number): Planet[] {
  const r = new RNG(seed);
  const count = n ?? 2 + Math.floor(r.next() * 7);
  const out: Planet[] = [];
  let a = 0.02 * Math.exp(r.next() * Math.log(5)) * Math.sqrt(Math.max(0.01, star.L)) ** 0.3;
  for (let i = 0; i < count && a < 30; i++) {
    const M = Math.exp(Math.log(0.05) + r.next() * Math.log(1000 / 0.05) * (r.next() < 0.6 ? 0.55 : 1));
    out.push(assess(star, a, M));
    a *= 1.4 + r.next() * 1.6;
  }
  return out;
}
