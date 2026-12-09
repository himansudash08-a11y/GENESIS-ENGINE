/**
 * TOY CMB angular power spectrum + flat-sky map. NOT a Boltzmann code (CAMB/CLASS).
 * Shape tuned by eye to resemble the measured Planck TT spectrum; parameters move it qualitatively:
 *  - acoustic scale ℓ_A = π/θ* follows our θ* model (H0, Ωm) — peak positions shift,
 *  - baryon loading R ∝ Ωb h² alternates odd/even peak heights,
 *  - ns tilts, σ8 rescales the amplitude.
 */
import { fft1d } from '../physics/fft';
import { RNG } from '../physics/rng';
import { thetaRatio } from './hubble';

export interface CMBParams { H0: number; Om: number; Ob: number; ns: number; sigma8: number }

export function cmbDl(ell: number, p: CMBParams): number {
  const h = p.H0 / 100;
  const lA = 301 / thetaRatio(h, p.Om, 0);
  const R = 0.2 * ((p.Ob * h * h) / 0.0224);
  const x = ell / lA, phi = 0.27;
  const osc = (Math.cos(Math.PI * (x + phi)) - R) ** 2 / (1 + R) ** 2;
  const env = (1 - Math.exp(-((ell / 150) ** 2))) * Math.exp(-Math.pow(ell / 1300, 1.4));
  const plateau = 1000 * Math.exp(-ell / 400);
  const amp = (p.sigma8 / 0.81) ** 2 * Math.pow(ell / 80, p.ns - 0.965);
  return amp * (plateau + 5200 * env * osc); // µK²
}

/** Flat-sky Gaussian temperature map (µK), n×n pixels covering `deg` degrees. */
export function cmbMap(p: CMBParams, seed: string, n = 256, deg = 20): Float64Array {
  const rng = new RNG(seed + ':cmb');
  const re = new Float64Array(n * n), im = new Float64Array(n * n);
  const L = (deg * Math.PI) / 180; // patch size in radians
  const area = L * L;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const kx = i <= n / 2 ? i : i - n, ky = j <= n / 2 ? j : j - n;
      const ell = (2 * Math.PI * Math.hypot(kx, ky)) / L;
      if (ell < 2) continue;
      const Cl = (2 * Math.PI * cmbDl(ell, p)) / (ell * (ell + 1));
      const s = Math.sqrt((Cl * n * n * n * n) / area / 2);
      re[i + n * j] = rng.gauss() * s; im[i + n * j] = rng.gauss() * s;
    }
  // inverse 2D FFT
  const lr = new Float64Array(n), li = new Float64Array(n);
  for (let j = 0; j < n; j++) { lr.set(re.subarray(j * n, j * n + n)); li.set(im.subarray(j * n, j * n + n)); fft1d(lr, li, 1); re.set(lr, j * n); im.set(li, j * n); }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) { lr[j] = re[i + n * j]; li[j] = im[i + n * j]; }
    fft1d(lr, li, 1);
    for (let j = 0; j < n; j++) re[i + n * j] = lr[j] / (n * n);
  }
  return re; // real part = Gaussian field (taking Re of a complex field with independent re/im halves variance; compensated by /2 above)
}
