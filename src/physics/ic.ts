/**
 * Gaussian random field initial conditions + Zel'dovich approximation.
 * APPROXIMATIONS (labelled in UI):
 *  - BBKS (1986) transfer function with Sugiyama (1995) baryon shape correction; no baryon acoustic wiggles.
 *  - WDM: Bode, Ostriker & Turok (2001) small-scale cutoff on the CDM transfer function.
 *  - MOND/no-DM: same initial field as CDM (counterfactually generous; see README).
 *  - First-order Lagrangian (Zel'dovich) displacements, no 2LPT.
 */
import { fft3d } from './fft';
import { RNG } from './rng';
import { BOX_MPC_H, GRID, SimParams } from './params';
import { CosmoParams, growthD, growthRate, E } from './cosmology';

export function transferBBKS(k: number, Om: number, Ob: number, h: number): number {
  const gamma = Om * h * Math.exp(-Ob - (Math.sqrt(2 * h) * Ob) / Om);
  const q = k / gamma;
  if (q < 1e-8) return 1;
  return (Math.log(1 + 2.34 * q) / (2.34 * q)) *
    Math.pow(1 + 3.89 * q + (16.1 * q) ** 2 + (5.46 * q) ** 3 + (6.71 * q) ** 4, -0.25);
}

/** Bode et al. 2001 thermal-relic WDM suppression (k in h/Mpc). */
export function wdmSuppression(k: number, mKeV: number, Om: number, h: number): number {
  const alpha = 0.049 * Math.pow(mKeV, -1.11) * Math.pow(Math.max(Om, 0.01) / 0.25, 0.11) * Math.pow(h / 0.7, 1.22);
  const nu = 1.12;
  return Math.pow(1 + Math.pow(alpha * k, 2 * nu), -5 / nu);
}

/** Unnormalised linear P(k) shape (k in h/Mpc). */
export function powerShape(k: number, p: SimParams): number {
  const h = p.H0 / 100;
  let T = transferBBKS(k, p.Om, p.Ob, h);
  if (p.dm === 'wdm') T *= wdmSuppression(k, p.wdmKeV, p.Om, h);
  return Math.pow(k, p.ns) * T * T;
}

function tophatW(x: number) {
  if (x < 1e-4) return 1;
  return (3 * (Math.sin(x) - x * Math.cos(x))) / (x * x * x);
}

/** Amplitude A so that ∫ A P_shape(k) W^2(8k) k^2 dk / 2π^2 = sigma8^2 (continuous integral, all scales). */
export function powerNorm(p: SimParams): number {
  // integrate in ln k
  const n = 2000, lo = Math.log(1e-4), hi = Math.log(1e2);
  const dl = (hi - lo) / n;
  let s = 0;
  const cdm = { ...p, dm: 'cdm' as const };
  for (let i = 0; i <= n; i++) {
    const k = Math.exp(lo + i * dl);
    const w = tophatW(8 * k);
    const wt = i === 0 || i === n ? 0.5 : 1;
    s += wt * powerShape(k, cdm) * w * w * k * k * k;
  }
  s *= dl / (2 * Math.PI * Math.PI);
  return (p.sigma8 * p.sigma8) / s;
}

export interface ICResult {
  pos: Float32Array; // code units [0,1)
  mom: Float32Array; // p = a^2 dx/dt in units of H0*L
  a: number;
}

/**
 * Build particle lattice nPart^3, displaced by Zel'dovich from a GRID^3 random field.
 * The white noise is drawn in real space from the seed, so the same seed gives the same
 * phases for every dark-matter model (fair comparisons).
 */
export function makeInitialConditions(p: SimParams, onProgress?: (stage: string, frac: number) => void): ICResult {
  onProgress?.('noise', 0.1);
  const N = p.grid ?? GRID, N3 = N * N * N;
  const rng = new RNG(p.seed);
  const re = new Float64Array(N3), im = new Float64Array(N3);
  for (let i = 0; i < N3; i++) re[i] = rng.gauss();
  onProgress?.('fft', 0.25);
  fft3d(re, im, N, -1);

  const cosmo: CosmoParams = { H0: p.H0, Om: p.dm === 'mond' ? p.Om : p.Om, OL: p.OL };
  const A = powerNorm(p);
  const V = BOX_MPC_H ** 3;
  const kf = (2 * Math.PI) / BOX_MPC_H; // h/Mpc
  // displacement in Mpc/h at D=1, three components
  const dr = [new Float64Array(N3), new Float64Array(N3), new Float64Array(N3)];
  const di = [new Float64Array(N3), new Float64Array(N3), new Float64Array(N3)];
  for (let z = 0; z < N; z++) {
    const kz = (z <= N / 2 ? z : z - N);
    for (let y = 0; y < N; y++) {
      const ky = (y <= N / 2 ? y : y - N);
      for (let x = 0; x < N; x++) {
        const kx = (x <= N / 2 ? x : x - N);
        const i = x + N * (y + N * z);
        const k2i = kx * kx + ky * ky + kz * kz;
        if (k2i === 0 || Math.abs(kx) === N / 2 || Math.abs(ky) === N / 2 || Math.abs(kz) === N / 2) continue;
        const k = kf * Math.sqrt(k2i);
        const amp = Math.sqrt((A * powerShape(k, p) * N3) / V); // δ_k = W_k sqrt(P N^3 / V)
        const dR = re[i] * amp, dI = im[i] * amp;
        // Ψ_k = i k δ_k / k^2   (so δ = -∇·Ψ)
        const kk = [kx * kf, ky * kf, kz * kf];
        const inv = 1 / (k * k);
        for (let c = 0; c < 3; c++) {
          dr[c][i] = -dI * kk[c] * inv;
          di[c][i] = dR * kk[c] * inv;
        }
      }
    }
  }
  onProgress?.('fft', 0.45);
  for (let c = 0; c < 3; c++) fft3d(dr[c], di[c], N, 1);
  onProgress?.('displace', 0.7);

  const a = p.aStart;
  const D = growthD(a, cosmo);
  const f = growthRate(a, cosmo);
  const Ea = E(a, cosmo);
  const np = p.nPart, n3 = np * np * np;
  const pos = new Float32Array(n3 * 3), mom = new Float32Array(n3 * 3);
  const velFac = a * a * f * D * Ea; // p = a^2 f D H Ψ (H0 = 1)
  let idx = 0;
  for (let k = 0; k < np; k++)
    for (let j = 0; j < np; j++)
      for (let i = 0; i < np; i++) {
        const qx = (i + 0.5) / np, qy = (j + 0.5) / np, qz = (k + 0.5) / np;
        // trilinear interpolation of Ψ at q
        const gx = qx * N - 0.5, gy = qy * N - 0.5, gz = qz * N - 0.5;
        const x0 = Math.floor(gx), y0 = Math.floor(gy), z0 = Math.floor(gz);
        const fx = gx - x0, fy = gy - y0, fz = gz - z0;
        let px = 0, py = 0, pz = 0;
        for (let c = 0; c < 8; c++) {
          const ox = c & 1, oy = (c >> 1) & 1, oz = (c >> 2) & 1;
          const w = (ox ? fx : 1 - fx) * (oy ? fy : 1 - fy) * (oz ? fz : 1 - fz);
          const g = ((x0 + ox + N) % N) + N * (((y0 + oy + N) % N) + N * ((z0 + oz + N) % N));
          px += w * dr[0][g]; py += w * dr[1][g]; pz += w * dr[2][g];
        }
        px /= BOX_MPC_H; py /= BOX_MPC_H; pz /= BOX_MPC_H;
        pos[idx] = wrap(qx + D * px); pos[idx + 1] = wrap(qy + D * py); pos[idx + 2] = wrap(qz + D * pz);
        mom[idx] = velFac * px; mom[idx + 1] = velFac * py; mom[idx + 2] = velFac * pz;
        idx += 3;
      }
  return { pos, mom, a };
}

export function wrap(x: number): number {
  x -= Math.floor(x);
  return x >= 1 ? 0 : x;
}
