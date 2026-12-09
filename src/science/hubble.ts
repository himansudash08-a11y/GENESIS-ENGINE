/**
 * Hubble-tension toy model.
 * Early universe (CMB): the angular size of the sound horizon θ* = r_s / D_M(z*) is measured to 0.03%.
 *   We compute the H0 that the CMB would infer given your early-universe physics (an "early dark energy"
 *   knob that shrinks r_s) and late-time matter density Ωm.
 * Late universe (distance ladder): SH0ES H0 = 73.04 ± 1.04 (Riess et al. 2022), shifted by a hypothetical
 *   calibration bias Δμ in magnitudes: H0_ladder = 73.04 × 10^(Δμ/5).
 * APPROXIMATIONS: r_s ∝ (Ωm h²)^−0.25 (1 − f_EDE); θ* calibrated to the Planck 2018 best fit
 *   (h = 0.6736, Ωm = 0.3153) so the standard model reproduces Planck's H0 by construction.
 */
import { comovingDistanceMpc } from '../physics/cosmology';

export const PLANCK = { H0: 67.36, sigma: 0.54, Om: 0.3153, zStar: 1089.92 };
export const SHOES = { H0: 73.04, sigma: 1.04 };

function DM(h: number, Om: number): number {
  const Or = 4.18e-5 / (h * h);
  return comovingDistanceMpc(PLANCK.zStar, { H0: 100 * h, Om, OL: 1 - Om - Or, Or }, 1500);
}
const fid = (() => ({ D: DM(PLANCK.H0 / 100, PLANCK.Om), w: PLANCK.Om * (PLANCK.H0 / 100) ** 2 }))();

/** θ* relative to the measured value (1 = match). */
export function thetaRatio(h: number, Om: number, fEDE: number): number {
  const rs = Math.pow((Om * h * h) / fid.w, -0.25) * (1 - fEDE);
  return (rs * fid.D) / DM(h, Om);
}

/** H0 the CMB infers (bisection on θ*(h) = θ*_obs). */
export function cmbInferredH0(Om: number, fEDE: number): number {
  let lo = 0.4, hi = 1.2;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    // θ increases with h at fixed Ωm
    if (thetaRatio(mid, Om, fEDE) > 1) hi = mid; else lo = mid;
  }
  return 50 * (lo + hi);
}

export interface HubbleKnobs { Om: number; fEDE: number; ladderBias: number }

export function hubbleScore(k: HubbleKnobs) {
  const h0cmb = cmbInferredH0(k.Om, k.fEDE);
  const h0lad = SHOES.H0 * Math.pow(10, k.ladderBias / 5);
  const tension = Math.abs(h0cmb - h0lad) / Math.hypot(PLANCK.sigma, SHOES.sigma);
  // plausibility costs (our judgement-based priors, NOT measurements):
  const pEDE = (k.fEDE / 0.03) ** 2; // EDE strong enough to matter worsens the S8 / large-scale-structure fit
  const pLad = (k.ladderBias / 0.05) ** 2; // JWST re-observations have not found a large Cepheid bias
  const pOm = ((k.Om - 0.315) / 0.01) ** 2; // BAO + supernovae constrain Ωm
  const total = 100 * Math.exp(-(tension * tension + pEDE + pLad + pOm) / 10);
  return { h0cmb, h0lad, tension, pEDE, pLad, pOm, total };
}
