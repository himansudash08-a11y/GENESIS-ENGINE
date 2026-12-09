/**
 * Background cosmology from the Friedmann equation.
 *   H(a)^2 = H0^2 [ Or a^-4 + Om a^-3 + Ok a^-2 + OL ],  Ok = 1 - Om - OL - Or
 * Units: H0 in km/s/Mpc for display; internal time in units of 1/H0 unless converted.
 */
export interface CosmoParams {
  H0: number; // km/s/Mpc
  Om: number; // total matter (dark + baryons)
  OL: number; // dark energy (cosmological constant)
  Or?: number; // radiation (default 0)
  w?: number; // v2: dark-energy equation of state (default −1); ρ_DE ∝ a^(−3(1+w))
  Ok?: number; // curvature override (default 1 - Om - OL - Or); used when dark energy is injected
}

/** 1/H0 in Gyr for H0 in km/s/Mpc: 977.8 / H0 */
export const hubbleTimeGyr = (H0: number) => 977.792 / H0;

/** Raw E² (can be negative past a turnaround — i.e. that a is never reached). */
/** Dark-energy density relative to today: Ω_DE a^(−3(1+w)); exactly Ω_Λ when w is undefined or −1. */
export function deTerm(a: number, p: CosmoParams): number {
  return p.w === undefined || p.w === -1 ? p.OL : p.OL * Math.pow(a, -3 * (1 + p.w));
}

export function E2(a: number, p: CosmoParams): number {
  const Or = p.Or ?? 0;
  const Ok = p.Ok ?? 1 - p.Om - p.OL - Or;
  return Or / (a * a * a * a) + p.Om / (a * a * a) + Ok / (a * a) + deTerm(a, p);
}

export function E(a: number, p: CosmoParams): number {
  const Or = p.Or ?? 0;
  const Ok = p.Ok ?? 1 - p.Om - p.OL - Or;
  const v = Or / (a * a * a * a) + p.Om / (a * a * a) + Ok / (a * a) + deTerm(a, p);
  return Math.sqrt(Math.max(v, 1e-12));
}

/** Cosmic time t(a) in units of 1/H0: t = ∫0^a da' / (a' E(a')). Substitution a = u^2 removes the a->0 singularity. */
export function timeOfA(a: number, p: CosmoParams, n = 2000): number {
  // t = ∫0^sqrt(a) 2u du / (u^2 E(u^2)) = ∫ 2 du /(u E(u^2)); u E(u^2) ~ sqrt(Om)/u^2 near 0 -> integrand ~ 2u^2/sqrt(Om) finite
  const U = Math.sqrt(a);
  const h = U / n;
  let s = 0;
  const f = (u: number) => (u === 0 ? 0 : 2 / (u * E(u * u, p)));
  for (let i = 0; i <= n; i++) {
    const w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2;
    s += w * f(i * h);
  }
  return (s * h) / 3;
}

/** Analytic age for flat matter+Lambda (no radiation), units 1/H0. */
export function analyticTimeFlatLCDM(a: number, Om: number, OL: number): number {
  if (OL <= 0) return (2 / 3) * Math.pow(a, 1.5) / Math.sqrt(Om);
  return (2 / (3 * Math.sqrt(OL))) * Math.asinh(Math.sqrt(OL / Om) * Math.pow(a, 1.5));
}

/**
 * Integrate the Friedmann equation forward in time (RK4 on da/dt = a E(a)) — used to show a(t) curve.
 * Returns arrays of t (Gyr) and a.
 */
export function scaleFactorHistory(p: CosmoParams, aMax = 3, steps = 400): { t: number[]; a: number[] } {
  const tH = hubbleTimeGyr(p.H0);
  const a0 = 1e-3;
  let a = a0;
  let t = timeOfA(a0, p);
  const ts = [t * tH];
  const as = [a];
  // adaptive-ish: step in ln a by integrating dt = da/(aE)
  const dlna = Math.log(aMax / a0) / steps;
  for (let i = 0; i < steps; i++) {
    // RK4 in ln a for t
    const g = (x: number) => 1 / E(Math.exp(x), p);
    const x = Math.log(a);
    const k1 = g(x), k2 = g(x + dlna / 2), k4 = g(x + dlna);
    t += (dlna / 6) * (k1 + 4 * k2 + k4);
    a = Math.exp(x + dlna);
    // stop if universe recollapses (E -> 0)
    if (E(a, p) < 1e-5) break;
    ts.push(t * tH);
    as.push(a);
  }
  return { t: ts, a: as };
}

/**
 * Linear growth factor for matter + Lambda + curvature (radiation ignored):
 *   D(a) ∝ E(a) ∫0^a da' / (a' E(a'))^3   (Heath 1977), normalised D(1)=1.
 * NOTE: exact only for cosmological-constant dark energy; we use it for all models (approximation).
 */
function growthUnnorm(a: number, p: CosmoParams, n = 400): number {
  const q: CosmoParams = { ...p, Or: 0 };
  const h = a / n;
  let s = 0;
  for (let i = 1; i <= n; i++) {
    const x = (i - 0.5) * h;
    const e = x * E(x, q);
    s += 1 / (e * e * e);
  }
  return 2.5 * p.Om * E(a, q) * s * h;
}

export function growthD(a: number, p: CosmoParams): number {
  return growthUnnorm(a, p) / growthUnnorm(1, p);
}

/** Growth rate f = dlnD/dlna (numerical derivative). */
export function growthRate(a: number, p: CosmoParams): number {
  const e = 1e-3;
  return (Math.log(growthUnnorm(a * (1 + e), p)) - Math.log(growthUnnorm(a * (1 - e), p))) / (Math.log(1 + e) - Math.log(1 - e));
}

/** Comoving distance to redshift z in Mpc (includes radiation). */
export function comovingDistanceMpc(z: number, p: CosmoParams, n = 4000): number {
  const c = 299792.458;
  // integrate in ln(1+z) for accuracy at high z: D = c/H0 ∫ dz/E = c/H0 ∫ (1+z) dln(1+z)/E
  const X = Math.log(1 + z);
  const h = X / n;
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const x = i * h;
    const zz = Math.exp(x) - 1;
    const w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2;
    s += (w * (1 + zz)) / E(1 / (1 + zz), p);
  }
  return ((c / p.H0) * s * h) / 3;
}
