/**
 * Gravitational waves from a compact binary inspiral, leading (Newtonian quadrupole) order.
 * REAL relation: df/dt = (96/5) π^{8/3} (G𝓜/c³)^{5/3} f^{11/3}, giving
 *   f(τ) = (1/π) (5 / (256 τ))^{3/8} (G𝓜/c³)^{-5/8}, τ = time to coalescence.
 * APPROXIMATION: merger and ringdown are a simple damped sinusoid at the quasinormal frequency of the final
 * black hole (Berti et al. fit for the l=m=2 mode), not a numerical-relativity waveform.
 */
export const G = 6.674e-11, C = 2.998e8, MSUN = 1.989e30;
export const TSUN = (G * MSUN) / C ** 3; // 4.925e-6 s

export const chirpMass = (m1: number, m2: number) => Math.pow(m1 * m2, 0.6) / Math.pow(m1 + m2, 0.2);

/** GW frequency (Hz) a time tau (s) before coalescence, for chirp mass in solar masses. */
export function fOfTau(tau: number, McSun: number): number {
  return (1 / Math.PI) * Math.pow(5 / (256 * tau), 3 / 8) * Math.pow(McSun * TSUN, -5 / 8);
}
/** Inverse: time to coalescence (s) from GW frequency f (Hz). */
export function tauOfF(f: number, McSun: number): number {
  return (5 / 256) * Math.pow(Math.PI * f, -8 / 3) * Math.pow(McSun * TSUN, -5 / 3);
}
/** df/dt (Hz/s) at frequency f. */
export const fdot = (f: number, McSun: number) => (96 / 5) * Math.pow(Math.PI, 8 / 3) * Math.pow(McSun * TSUN, 5 / 3) * Math.pow(f, 11 / 3);

/** GW frequency at the innermost stable circular orbit of the total mass: f = c³ / (6^{3/2} π G M). */
export const fISCO = (MtotSun: number) => 1 / (Math.pow(6, 1.5) * Math.PI * MtotSun * TSUN);

/** Final-black-hole l=m=2 ringdown (Berti, Cardoso & Will 2006 fits); spin from a simple non-spinning-merger estimate. */
export function ringdown(m1: number, m2: number) {
  const M = m1 + m2, eta = (m1 * m2) / (M * M);
  const af = Math.min(0.99, 2 * Math.sqrt(3) * eta - 3.871 * eta * eta + 4.028 * eta ** 3); // Rezzolla et al. 2008 (non-spinning)
  const Mf = M * (1 - (1 - Math.sqrt(8 / 9)) * eta - 0.4333 * eta * eta * (1 - 0.4 * af)); // radiated-energy fit, approximate
  const F = 1.5251 - 1.1568 * Math.pow(1 - af, 0.1292);
  const Q = 0.7 + 1.4187 * Math.pow(1 - af, -0.499);
  const f = F / (2 * Math.PI * Mf * TSUN);
  return { af, Mf, f, tauDamp: Q / (Math.PI * f) };
}

/** Sampled strain waveform (arbitrary amplitude): inspiral from fStart to ISCO, then ringdown. */
export function waveform(m1: number, m2: number, fStart: number, sampleRate: number) {
  const Mc = chirpMass(m1, m2), fEnd = fISCO(m1 + m2);
  const T = tauOfF(fStart, Mc) - tauOfF(fEnd, Mc);
  const rd = ringdown(m1, m2);
  const nIns = Math.max(1, Math.floor(T * sampleRate)), nRd = Math.floor(6 * rd.tauDamp * sampleRate);
  const h = new Float32Array(nIns + nRd), f = new Float32Array(nIns + nRd);
  const tc = tauOfF(fStart, Mc);
  let phase = 0, amp = 0;
  for (let i = 0; i < nIns; i++) {
    const tau = Math.max(tc - i / sampleRate, tauOfF(fEnd, Mc));
    const fi = fOfTau(tau, Mc);
    phase += (2 * Math.PI * fi) / sampleRate;
    amp = Math.pow(fi / fEnd, 2 / 3); // h ∝ f^{2/3}
    h[i] = amp * Math.cos(phase); f[i] = fi;
  }
  for (let i = 0; i < nRd; i++) {
    const t = i / sampleRate;
    // blend frequency from ISCO to ringdown over the first damping time
    const fi = rd.f + (fEnd - rd.f) * Math.exp(-t / (0.3 * rd.tauDamp));
    phase += (2 * Math.PI * fi) / sampleRate;
    h[nIns + i] = amp * Math.exp(-t / rd.tauDamp) * Math.cos(phase); f[nIns + i] = fi;
  }
  return { h, f, tInspiral: T, fEnd, rd };
}

/** Orbital separation (in units of G M / c²) for a given GW frequency (Kepler, f_orb = f_gw/2). */
export const separationM = (fgw: number, MtotSun: number) => Math.cbrt(1 / Math.pow(Math.PI * fgw * MtotSun * TSUN, 2));
