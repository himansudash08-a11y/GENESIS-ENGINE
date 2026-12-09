/**
 * The fate of the universe for a given dark-energy model (MODEL: FLRW with matter + constant-w dark energy + curvature,
 * radiation neglected after recombination). Times in units of the Hubble time 1/H0 unless noted.
 */
export interface FateParams { Om: number; OL: number; w: number; Ok?: number }
export type Fate = 'heat-death' | 'big-rip' | 'big-crunch' | 'coasting';

const E2 = (a: number, p: FateParams) => {
  const Ok = p.Ok ?? 1 - p.Om - p.OL;
  return p.Om / a ** 3 + Ok / (a * a) + p.OL * Math.pow(a, -3 * (1 + p.w));
};

/** Scale factor of turnaround (E² = 0) if the universe recollapses within a < aLimit, else null. */
export function turnaroundA(p: FateParams, aLimit = 1e4): number | null {
  if (E2(1, p) <= 0) return 1;
  let lo = 1, hi = 1.01;
  while (hi < aLimit) {
    if (E2(hi, p) <= 0) {
      for (let i = 0; i < 80; i++) { const m = 0.5 * (lo + hi); E2(m, p) > 0 ? (lo = m) : (hi = m); }
      return 0.5 * (lo + hi);
    }
    lo = hi; hi *= 1.05;
  }
  return null;
}

/** Cosmic time t(a1) − t(a0) in 1/H0, integrating dt = da/(a E) in a substitution that handles the turnaround sqrt. */
function timeBetween(a0: number, a1: number, p: FateParams, n = 4000): number {
  // integrate in u = ln a with Simpson; near a turnaround the integrand ~ 1/sqrt(a_max - a), handled by the caller.
  const lo = Math.log(a0), hi = Math.log(a1), h = (hi - lo) / n;
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const a = Math.exp(lo + i * h);
    const e = Math.sqrt(Math.max(1e-300, E2(a, p)));
    s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) / e;
  }
  return (s * h) / 3;
}

/** Time from a = 0 to a (1/H0). Small-a part handled analytically (matter era: t = (2/3) a^{3/2} / sqrt(Om)). */
export function ageAt(a: number, p: FateParams): number {
  const a0 = 1e-4;
  return (2 / 3) * Math.pow(a0, 1.5) / Math.sqrt(p.Om) + timeBetween(a0, a, p);
}

/**
 * Time from a to turnaround (1/H0), with a change of variable a = a_max − s² that removes the 1/√ singularity.
 */
function timeToTurnaround(a: number, amax: number, p: FateParams, n = 4000): number {
  const S = Math.sqrt(amax - a);
  let s = 0;
  const h = S / n;
  for (let i = 0; i <= n; i++) {
    const x = i * h, aa = amax - x * x;
    // dt = da/(a E) = 2x dx/(a E); as x→0, E ~ sqrt(k x²) so 2x/E is finite: evaluate at a tiny offset
    const xe = Math.max(x, h * 1e-3), ae = amax - xe * xe;
    const f = (2 * xe) / (ae * Math.sqrt(Math.max(1e-300, E2(ae, p))));
    void aa;
    s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * f;
  }
  return (s * h) / 3;
}

/** Remaining time from a = 1 until the Big Rip (1/H0), or null if w ≥ −1 or the universe recollapses first. */
export function ripTime(p: FateParams): number | null {
  if (p.w >= -1 || p.OL <= 0) return null;
  // t_rip − t0 = ∫_1^∞ da/(aE): substitute a = e^u up to a large cutoff; the tail beyond is analytic for DE domination.
  const aBig = 1e6;
  const t = timeBetween(1, aBig, p, 20000);
  const tail = (2 / (3 * Math.abs(1 + p.w) * Math.sqrt(p.OL))) * Math.pow(aBig, (3 * (1 + p.w)) / 2);
  return t + tail;
}

/** Caldwell, Kamionkowski & Weinberg (2003) approximation for t_rip − t0 in 1/H0 (flat, for comparison/tests). */
export const ripTimeCaldwell = (w: number, Om: number) => 2 / (3 * Math.abs(1 + w) * Math.sqrt(1 - Om));

/**
 * How long before the Big Rip a gravitationally bound system with orbital period P is torn apart
 * (Caldwell et al. 2003): Δt ≈ P √(2|1+3w|) / (6π |1+w|). Same units as P.
 */
export const unbindBeforeRip = (P: number, w: number) => (P * Math.sqrt(2 * Math.abs(1 + 3 * w))) / (6 * Math.PI * Math.abs(1 + w));

export interface FateSummary {
  fate: Fate;
  /** time from now (a = 1) until the end event, 1/H0 (null = never) */
  tEnd: number | null;
  aMax: number | null;
  age: number;
}

export function fateOf(p: FateParams): FateSummary {
  const age = ageAt(1, p);
  const am = turnaroundA(p);
  if (am !== null) {
    // symmetric recollapse: total lifetime = 2 × age at turnaround
    const tTurn = am <= 1 ? age : age + timeToTurnaround(1, am, p);
    return { fate: 'big-crunch', tEnd: 2 * tTurn - age, aMax: am, age };
  }
  if (p.w < -1 && p.OL > 0) return { fate: 'big-rip', tEnd: ripTime(p), aMax: null, age };
  if (p.OL > 0 && p.w < -1 / 3) return { fate: 'heat-death', tEnd: null, aMax: null, age };
  return { fate: 'coasting', tEnd: null, aMax: null, age };
}

/** Total lifetime of a closed, matter-only universe (exact): t_crunch = π Ωm / (Ωm − 1)^{3/2} in 1/H0. */
export const closedMatterLifetime = (Om: number) => (Math.PI * Om) / Math.pow(Om - 1, 1.5);
/** a(t) samples from now into the future (until the end event or tMax), for plotting. t in 1/H0 from the Big Bang. */
export function futureHistory(p: FateParams, tMax = 6, n = 300): { t: number[]; a: number[] } {
  const out = { t: [] as number[], a: [] as number[] };
  // integrate da/dt = a E with RK4 forward from a = 0.05, reversing sign at turnaround
  let a = 0.05, t = ageAt(0.05, p), sgn = 1;
  const dt = tMax / n;
  for (let i = 0; i < n * 4 && t < tMax; i++) {
    const f = (x: number) => sgn * x * Math.sqrt(Math.max(0, E2(x, p)));
    const k1 = f(a), k2 = f(a + (dt / 8) * k1), k3 = f(a + (dt / 8) * k2), k4 = f(a + (dt / 4) * k3);
    const an = a + (dt / 24) * (k1 + 2 * k2 + 2 * k3 + k4);
    if (sgn > 0 && E2(an, p) <= 0) { sgn = -1; continue; }
    a = an; t += dt / 4;
    if (i % 4 === 0) { out.t.push(t); out.a.push(a); }
    if (a <= 0.02 || a > 1e3 || !Number.isFinite(a)) break;
  }
  return out;
}
