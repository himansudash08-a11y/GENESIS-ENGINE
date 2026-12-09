/**
 * "Missing Mass" galaxy rotation-curve model (analytic, galaxy scale — far below the N-body resolution).
 * Baryons: razor-thin exponential disk (Freeman 1970). Dark halo: NFW (Navarro, Frenk & White 1997).
 * MOND: ν(y) = 1/(1 − e^{−√y}) applied to the baryonic Newtonian acceleration (McGaugh, Lelli & Schombert 2016 RAR form).
 * Target: baryonic Tully–Fisher relation (BTFR) M_b = A v_f^4, A ≈ 47 M☉ km⁻⁴ s⁴ (McGaugh 2012) — a real empirical
 * relation; the flat shape is the observed generic behaviour, not data from one specific galaxy.
 */
const G = 4.30091e-6; // kpc (km/s)^2 / Msun

// Modified Bessel functions (Abramowitz & Stegun 9.8.1–9.8.8 polynomial approximations)
export function besselI0(x: number): number {
  const ax = Math.abs(x);
  if (ax < 3.75) { const t = (x / 3.75) ** 2; return 1 + t * (3.5156229 + t * (3.0899424 + t * (1.2067492 + t * (0.2659732 + t * (0.0360768 + t * 0.0045813))))); }
  const t = 3.75 / ax;
  return (Math.exp(ax) / Math.sqrt(ax)) * (0.39894228 + t * (0.01328592 + t * (0.00225319 + t * (-0.00157565 + t * (0.00916281 + t * (-0.02057706 + t * (0.02635537 + t * (-0.01647633 + t * 0.00392377))))))));
}
export function besselI1(x: number): number {
  const ax = Math.abs(x);
  if (ax < 3.75) { const t = (x / 3.75) ** 2; return ax * (0.5 + t * (0.87890594 + t * (0.51498869 + t * (0.15084934 + t * (0.02658733 + t * (0.00301532 + t * 0.00032411)))))); }
  const t = 3.75 / ax;
  return (Math.exp(ax) / Math.sqrt(ax)) * (0.39894228 + t * (-0.03988024 + t * (-0.00362018 + t * (0.00163801 + t * (-0.01031555 + t * (0.02282967 + t * (-0.02895312 + t * (0.01787654 - t * 0.00420059))))))));
}
export function besselK0(x: number): number {
  if (x <= 2) { const y = (x * x) / 4; return -Math.log(x / 2) * besselI0(x) + (-0.57721566 + y * (0.4227842 + y * (0.23069756 + y * (0.0348859 + y * (0.00262698 + y * (0.0001075 + y * 0.0000074)))))); }
  const y = 2 / x;
  return (Math.exp(-x) / Math.sqrt(x)) * (1.25331414 + y * (-0.07832358 + y * (0.02189568 + y * (-0.01062446 + y * (0.00587872 + y * (-0.0025154 + y * 0.00053208))))));
}
export function besselK1(x: number): number {
  if (x <= 2) { const y = (x * x) / 4; return Math.log(x / 2) * besselI1(x) + (1 / x) * (1 + y * (0.15443144 + y * (-0.67278579 + y * (-0.18156897 + y * (-0.01919402 + y * (-0.00110404 - y * 0.00004686)))))); }
  const y = 2 / x;
  return (Math.exp(-x) / Math.sqrt(x)) * (1.25331414 + y * (0.23498619 + y * (-0.0365562 + y * (0.01504268 + y * (-0.00780353 + y * (0.00325614 - y * 0.00068245))))));
}

/** Freeman exponential disk circular velocity (km/s). */
export function diskV(r: number, Mb: number, Rd: number): number {
  const y = r / (2 * Rd);
  if (y < 1e-6) return 0;
  const S0 = Mb / (2 * Math.PI * Rd * Rd);
  const v2 = 4 * Math.PI * G * S0 * Rd * y * y * (besselI0(y) * besselK0(y) - besselI1(y) * besselK1(y));
  return Math.sqrt(Math.max(0, v2));
}

/** NFW circular velocity; M200 in Msun, c concentration, h Hubble parameter. */
export function nfwV(r: number, M200: number, c: number, h = 0.7): number {
  const rhoCrit = 277.5 * h * h; // Msun/kpc^3
  const R200 = Math.cbrt((3 * M200) / (4 * Math.PI * 200 * rhoCrit));
  const V200sq = (G * M200) / R200;
  const x = r / R200;
  const m = (u: number) => Math.log(1 + u) - u / (1 + u);
  return Math.sqrt((V200sq * m(c * x)) / (x * m(c)));
}

export function mondBoost(r: number, vN: number, a0Scale = 1): number {
  const kpc = 3.0857e19;
  const gN = (vN * 1000) ** 2 / (r * kpc);
  if (gN <= 0) return 0;
  const y = gN / (1.2e-10 * a0Scale);
  const nu = 1 / (1 - Math.exp(-Math.sqrt(y)));
  return Math.sqrt(nu) * vN;
}

export type GalaxyDM = 'cdm' | 'wdm' | 'none' | 'mond';
export interface GalaxySpec { name: string; Mb: number; Rd: number }
export const GALAXIES: GalaxySpec[] = [
  { name: 'Dwarf (Mb = 10⁹ M☉)', Mb: 1e9, Rd: 1.2 },
  { name: 'Milky-Way-like (6×10¹⁰ M☉)', Mb: 6e10, Rd: 3 },
  { name: 'Giant spiral (2×10¹¹ M☉)', Mb: 2e11, Rd: 5 },
];

/** eps = fraction of a Milky-Way halo's baryons that end up in the disk; slope = how that efficiency scales with galaxy mass
 *  (feedback from supernovae/black holes makes small galaxies inefficient — abundance matching, e.g. Behroozi et al. 2013). */
export interface GalaxyKnobs { dm: GalaxyDM; Om: number; Ob: number; eps: number; slope: number; c: number; a0: number; wdmKeV: number }

/** v_flat predicted by the BTFR for baryonic mass Mb. */
export const btfrV = (Mb: number) => Math.pow(Mb / 47, 0.25);

export function galaxyCurve(g: GalaxySpec, k: GalaxyKnobs, n = 60) {
  const r: number[] = [], vd: number[] = [], vh: number[] = [], vt: number[] = [], target: number[] = [];
  const fb = k.Ob / k.Om;
  const eps = Math.min(1, k.eps * Math.pow(g.Mb / 6e10, k.slope));
  const M200 = g.Mb / (eps * fb);
  // WDM: lower concentration for halos near the half-mode mass (Schneider et al. 2012-style scaling, simplified)
  const Mhm = 1e10 * Math.pow(k.wdmKeV, -3.33);
  const c = k.dm === 'wdm' ? k.c * Math.pow(1 + 15 * (Mhm / M200), -0.3) : k.c;
  const vf = btfrV(g.Mb);
  for (let i = 1; i <= n; i++) {
    const rr = (i / n) * 12 * g.Rd;
    const d = diskV(rr, g.Mb, g.Rd);
    let h = 0, tot: number;
    if (k.dm === 'cdm' || k.dm === 'wdm') { h = nfwV(rr, M200, c); tot = Math.hypot(d, h); }
    else if (k.dm === 'mond') tot = mondBoost(rr, d, k.a0);
    else tot = d;
    r.push(rr); vd.push(d); vh.push(h); vt.push(tot);
    target.push(vf * (1 - Math.exp(-rr / (0.9 * g.Rd))));
  }
  return { r, vd, vh, vt, target, vf, M200 };
}

/** RMS fractional deviation from the flat BTFR velocity over 2–12 Rd. */
export function flatnessError(g: GalaxySpec, k: GalaxyKnobs): number {
  const cv = galaxyCurve(g, k);
  let s = 0, n = 0;
  cv.r.forEach((rr, i) => { if (rr >= 2 * g.Rd) { s += ((cv.vt[i] - cv.vf) / cv.vf) ** 2; n++; } });
  return Math.sqrt(s / n);
}

/** Large-scale consistency factor: galaxies are not the only evidence for dark matter. */
export function cosmicConsistency(k: GalaxyKnobs): { factor: number; why: string } {
  if (k.dm === 'cdm') return { factor: 1, why: 'CDM also fits the CMB peaks, cluster lensing (e.g. Bullet Cluster) and the cosmic web.' };
  if (k.dm === 'wdm') return k.wdmKeV >= 3 ? { factor: 1, why: 'WDM above ~3 keV is allowed by Lyman-α forest data and behaves like CDM on large scales.' } : { factor: 0.7, why: `Lyman-α forest data disfavour thermal WDM lighter than roughly 3–5 keV (you chose ${k.wdmKeV.toFixed(1)} keV).` };
  if (k.dm === 'mond') return { factor: 0.4, why: 'MOND fits galaxy rotation curves remarkably well, but on its own fails the CMB third acoustic peak and cluster mass/lensing (Bullet Cluster).' };
  return { factor: 0.2, why: 'Without dark matter or modified gravity, nothing holds galaxy outskirts together and the CMB peaks are wrong.' };
}

export function missingMassScore(k: GalaxyKnobs) {
  const errs = GALAXIES.map((g) => flatnessError(g, k));
  const gal = errs.map((e) => 100 * Math.exp(-((e / 0.12) ** 2)));
  const galaxyScore = gal.reduce((a, b) => a + b, 0) / gal.length;
  const cc = cosmicConsistency(k);
  return { errs, gal, galaxyScore, consistency: cc, total: galaxyScore * cc.factor };
}
