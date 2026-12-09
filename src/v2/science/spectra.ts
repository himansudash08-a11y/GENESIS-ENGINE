/**
 * Measured matter power spectrum of a particle snapshot, linear theory P(k), σ(M) and the
 * Sheth–Tormen (1999) halo mass function. Pure functions, no DOM.
 * MODEL: linear P(k) uses the same BBKS shape and σ8 normalisation as the initial conditions.
 */
import { fft3d } from '../../physics/fft';
import { powerShape, powerNorm } from '../../physics/ic';
import { growthD, CosmoParams } from '../../physics/cosmology';
import { BOX_MPC_H, SimParams } from '../../physics/params';

/** Cloud-in-cell density contrast on an n³ grid from positions in [0,1). */
export function cicDelta(pos: ArrayLike<number>, n: number): Float64Array {
  const rho = new Float64Array(n * n * n);
  const np = pos.length / 3;
  for (let p = 0; p < np; p++) {
    const x = pos[3 * p] * n - 0.5, y = pos[3 * p + 1] * n - 0.5, z = pos[3 * p + 2] * n - 0.5;
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const dx = x - i, dy = y - j, dz = z - k;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
      const w = (a ? dx : 1 - dx) * (b ? dy : 1 - dy) * (c ? dz : 1 - dz);
      const ii = (i + a + n) % n, jj = (j + b + n) % n, kk = (k + c + n) % n;
      rho[(ii * n + jj) * n + kk] += w;
    }
  }
  const mean = np / (n * n * n);
  for (let i = 0; i < rho.length; i++) rho[i] = rho[i] / mean - 1;
  return rho;
}

export interface PkResult { k: number[]; P: number[]; modes: number[] }

/**
 * P(k) in (Mpc/h)³ of a density-contrast grid, binned logarithmically, CIC window deconvolved,
 * shot noise (1/n̄) subtracted when nPart is given.
 */
export function measurePk(delta: Float64Array, n: number, boxMpcH = BOX_MPC_H, nPart = 0, bins = 16): PkResult {
  const re = Float64Array.from(delta), im = new Float64Array(delta.length);
  fft3d(re, im, n, -1);
  const kf = (2 * Math.PI) / boxMpcH, kNy = kf * (n / 2);
  const lo = Math.log(kf), hi = Math.log(kNy);
  const sP = new Float64Array(bins), sK = new Float64Array(bins), cnt = new Float64Array(bins);
  const V = boxMpcH ** 3, N3 = n * n * n;
  const sinc = (x: number) => (Math.abs(x) < 1e-8 ? 1 : Math.sin(x) / x);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let l = 0; l < n; l++) {
    const fi = i <= n / 2 ? i : i - n, fj = j <= n / 2 ? j : j - n, fl = l <= n / 2 ? l : l - n;
    if (!fi && !fj && !fl) continue;
    const k = kf * Math.hypot(fi, fj, fl);
    if (k >= kNy) continue;
    const b = Math.floor(((Math.log(k) - lo) / (hi - lo)) * bins);
    if (b < 0 || b >= bins) continue;
    const W = (sinc((Math.PI * fi) / n) * sinc((Math.PI * fj) / n) * sinc((Math.PI * fl) / n)) ** 2; // CIC window
    const idx = (i * n + j) * n + l;
    const p = (re[idx] ** 2 + im[idx] ** 2) / (W * W);
    sP[b] += p; sK[b] += k; cnt[b]++;
  }
  const out: PkResult = { k: [], P: [], modes: [] };
  const shot = nPart ? V / nPart : 0;
  for (let b = 0; b < bins; b++) if (cnt[b]) {
    out.k.push(sK[b] / cnt[b]);
    out.P.push(Math.max(1e-6, (sP[b] / cnt[b]) * (V / (N3 * N3)) - shot));
    out.modes.push(cnt[b]);
  }
  return out;
}

const cosmoOf = (p: SimParams): CosmoParams => ({ H0: p.H0, Om: p.dm === 'mond' ? p.Ob : p.Om, OL: p.OL, w: p.w });

/** Linear-theory P(k, a) in (Mpc/h)³ (same model as the initial conditions). */
export function linearPk(k: number, p: SimParams, a = 1): number {
  const D = growthD(a, cosmoOf(p)) / growthD(1, cosmoOf(p));
  return powerNorm(p) * powerShape(k, p) * D * D;
}

const tophat = (x: number) => (x < 1e-4 ? 1 : (3 * (Math.sin(x) - x * Math.cos(x))) / (x * x * x));

/** rms linear fluctuation in a top-hat sphere of radius R (Mpc/h) at a = 1. */
export function sigmaR(R: number, p: SimParams, A = powerNorm(p)): number {
  const n = 600, lo = Math.log(1e-4), hi = Math.log(1e2), dl = (hi - lo) / n;
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const k = Math.exp(lo + i * dl), w = tophat(k * R);
    s += (i === 0 || i === n ? 0.5 : 1) * A * powerShape(k, p) * w * w * k * k * k;
  }
  return Math.sqrt((s * dl) / (2 * Math.PI * Math.PI));
}

/** Mean matter density in (M☉/h) / (Mpc/h)³. */
export const rhoMean = (Om: number) => 2.775e11 * Om;
export const radiusOfMass = (M: number, Om: number) => Math.cbrt((3 * M) / (4 * Math.PI * rhoMean(Om)));

/** Sheth & Tormen (1999) multiplicity f(ν), ν = δc/σ. ∫ f dν = 1. */
export function fST(nu: number): number {
  const A = 0.3222, a = 0.707, p = 0.3;
  const an2 = a * nu * nu;
  return A * Math.sqrt((2 * a) / Math.PI) * (1 + Math.pow(an2, -p)) * Math.exp(-an2 / 2);
}

/** Cumulative Sheth–Tormen n(>M) in (h/Mpc)³ at scale factor a, for masses in M☉/h. */
export function massFunctionST(masses: number[], p: SimParams, a = 1): number[] {
  const Om = p.dm === 'mond' ? p.Ob : p.Om;
  const A = powerNorm(p), D = growthD(a, cosmoOf(p)) / growthD(1, cosmoOf(p));
  const dc = 1.686;
  // dn/dlnM = (ρ̄/M) f(ν) |dlnν/dlnM| ; integrate from M to 1e17
  const lnMax = Math.log(1e17), steps = 160;
  return masses.map((M) => {
    const lo = Math.log(M), dl = (lnMax - lo) / steps;
    let s = 0;
    for (let i = 0; i <= steps; i++) {
      const lm = lo + i * dl, m = Math.exp(lm);
      const s1 = sigmaR(radiusOfMass(m, Om), p, A) * D, s2 = sigmaR(radiusOfMass(m * 1.05, Om), p, A) * D;
      const nu = dc / s1;
      const dlnNu = -(Math.log(s2) - Math.log(s1)) / Math.log(1.05);
      s += (i === 0 || i === steps ? 0.5 : 1) * (rhoMean(Om) / m) * fST(nu) * nu * dlnNu;
    }
    return s * dl;
  });
}

/** Cumulative counts of a halo catalogue per (Mpc/h)³ at the given mass thresholds. */
export function cumulativeCounts(haloMasses: number[], thresholds: number[], boxMpcH = BOX_MPC_H): number[] {
  const V = boxMpcH ** 3;
  return thresholds.map((t) => haloMasses.filter((m) => m >= t).length / V);
}

/** Distance modulus μ = 5 log10(d_L / 10 pc), d_L in Mpc. */
export const distanceModulus = (dLMpc: number) => 5 * Math.log10(Math.max(1e-12, dLMpc) * 1e5);
