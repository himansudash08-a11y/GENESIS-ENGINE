/**
 * Stellar evolution in textbook scaling relations (MODEL, solar metallicity, single non-rotating stars).
 * Mass–luminosity: piecewise power law (Duric 2004 / Salaris & Cassisi); radius R ∝ M^0.8 (M<1) or M^0.57 (M≥1);
 * main-sequence lifetime t ≈ 10 Gyr · (M/M☉)/(L/L☉). Fate thresholds are approximate (they depend on mass loss,
 * rotation and metallicity in reality).
 */
import { RNG } from '../../physics/rng';

export const T_SUN = 5772;

export function msLuminosity(M: number): number {
  if (M < 0.43) return 0.23 * Math.pow(M, 2.3);
  if (M < 2) return Math.pow(M, 4);
  if (M < 55) return 1.4 * Math.pow(M, 3.5);
  return 32000 * M;
}
export const msRadius = (M: number) => (M < 1 ? Math.pow(M, 0.8) : Math.pow(M, 0.57));
/** Effective temperature from L and R in solar units (Stefan–Boltzmann). */
export const teff = (L: number, R: number) => T_SUN * Math.pow(L / (R * R), 0.25);
/** Main-sequence lifetime in Gyr. */
export const msLifetime = (M: number) => (10 * M) / msLuminosity(M);

export type Remnant = 'none (brown dwarf)' | 'helium white dwarf' | 'white dwarf' | 'neutron star' | 'black hole';
export function fate(M: number): { remnant: Remnant; death: string; remnantMass: number } {
  if (M < 0.08) return { remnant: 'none (brown dwarf)', death: 'Never ignites hydrogen fusion: a brown dwarf that slowly cools.', remnantMass: M };
  if (M < 0.5) return { remnant: 'helium white dwarf', death: 'Burns for longer than the universe has existed, then fades into a helium white dwarf. None has died yet.', remnantMass: 0.9 * M };
  if (M < 8) return { remnant: 'white dwarf', death: 'Swells into a red giant, puffs off a planetary nebula and leaves a carbon–oxygen white dwarf.', remnantMass: Math.min(1.35, 0.109 * M + 0.394) /* Kalirai et al. 2008 IFMR */ };
  if (M < 25) return { remnant: 'neutron star', death: 'Red supergiant, then its iron core collapses: a core-collapse supernova leaves a neutron star.', remnantMass: 1.4 };
  return { remnant: 'black hole', death: 'Core collapse too heavy to stop: a supernova (or a direct collapse) leaves a stellar-mass black hole.', remnantMass: Math.max(3, 0.3 * M) };
}

export interface Stage { name: string; Gyr: number; L: number; T: number; R: number }
/** Rough lifecycle stages (durations as fractions of the main-sequence lifetime). */
export function lifecycle(M: number): Stage[] {
  const L = msLuminosity(M), R = msRadius(M), T = teff(L, R), t = msLifetime(M);
  if (M < 0.08) return [{ name: 'Brown dwarf (no fusion)', Gyr: Infinity, L: 1e-5, T: 1500, R: 0.1 }];
  const st: Stage[] = [{ name: 'Main sequence (hydrogen → helium in the core)', Gyr: t, L, T, R }];
  if (M < 0.5) return st;
  if (M < 8) {
    st.push({ name: 'Red giant (hydrogen shell burning)', Gyr: 0.1 * t, L: 100 * L ** 0.6, T: 4200, R: Math.sqrt(100 * L ** 0.6) * (5772 / 4200) ** 2 });
    st.push({ name: 'Helium burning (horizontal branch / red clump)', Gyr: 0.1 * t, L: 50 * L ** 0.4, T: 5000, R: 10 });
    st.push({ name: 'Asymptotic giant branch → planetary nebula', Gyr: 0.01 * t, L: 3000 * L ** 0.3, T: 3500, R: 200 });
    const wd = fate(M).remnantMass;
    st.push({ name: `White dwarf (${wd.toFixed(2)} M☉, Earth-sized, cooling for ever)`, Gyr: Infinity, L: 1e-3, T: 10000, R: 0.0126 });
    return st;
  }
  st.push({ name: 'Red supergiant (shell burning up to iron)', Gyr: 0.1 * t, L: 1.3 * L, T: 3600, R: Math.sqrt(1.3 * L) * (5772 / 3600) ** 2 });
  st.push({ name: 'Core-collapse supernova (≈10⁴⁴ J in seconds)', Gyr: 0, L: 1e9, T: 20000, R: 0 });
  st.push({ name: M < 25 ? 'Neutron star (≈1.4 M☉, 12 km across)' : 'Black hole', Gyr: Infinity, L: M < 25 ? 1e-4 : 0, T: M < 25 ? 6e5 : 0, R: M < 25 ? 1.7e-5 : 0 });
  return st;
}

/** Salpeter (1955) IMF sample, dN/dM ∝ M^−2.35, in [mMin, mMax]. */
export function sampleIMF(rng: RNG, mMin = 0.1, mMax = 60): number {
  const g = -1.35, u = rng.next();
  return Math.pow(Math.pow(mMin, g) + u * (Math.pow(mMax, g) - Math.pow(mMin, g)), 1 / g);
}

export interface HRStar { M: number; age: number; L: number; T: number; R: number; phase: 'ms' | 'giant' | 'wd' | 'ns' | 'bh' | 'bd' }
/** Where a star of mass M sits on the HR diagram at a given age (Gyr). */
export function hrState(M: number, age: number): HRStar {
  const t = msLifetime(M), L = msLuminosity(M), R = msRadius(M);
  if (M < 0.08) return { M, age, L: 1e-5, T: 1500, R: 0.1, phase: 'bd' };
  if (age < t) {
    const f = age / t, Lx = L * (1 + 0.6 * f), Rx = R * (1 + 0.3 * f); // brightening on the MS (Sun: +~40% so far)
    return { M, age, L: Lx, T: teff(Lx, Rx), R: Rx, phase: 'ms' };
  }
  const f = fate(M);
  if (age < 1.1 * t && M >= 0.5) {
    const x = (age - t) / (0.1 * t); // 0 → 1 up the giant branch
    const Lg = L * Math.pow(M < 8 ? 1000 / Math.max(L, 1e-3) : 1.3, x), Tg = teff(L, R) + (3800 - teff(L, R)) * Math.min(1, x * 1.5);
    return { M, age, L: Lg, T: Tg, R: Math.sqrt(Lg) * (T_SUN / Tg) ** 2, phase: 'giant' };
  }
  if (f.remnant === 'white dwarf' || f.remnant === 'helium white dwarf') {
    const cool = Math.max(1e-3, age - 1.1 * t); // Mestel cooling L ∝ t^−7/5
    const Lw = 1e-2 * Math.pow(cool / 0.1, -1.4), Rw = 0.0126;
    return { M, age, L: Math.max(1e-5, Lw), T: teff(Math.max(1e-5, Lw), Rw), R: Rw, phase: 'wd' };
  }
  return { M, age, L: 0, T: 0, R: 0, phase: f.remnant === 'neutron star' ? 'ns' : 'bh' };
}

/** Approximate blackbody colour (sRGB 0–255) for a temperature in K (Tanner Helland fit). */
export function bbColor(T: number): [number, number, number] {
  const t = Math.max(1000, Math.min(40000, T)) / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return [c(r), c(g), c(b)];
}

export function spectralClass(T: number): string {
  return T >= 30000 ? 'O' : T >= 10000 ? 'B' : T >= 7500 ? 'A' : T >= 6000 ? 'F' : T >= 5200 ? 'G' : T >= 3700 ? 'K' : T >= 2400 ? 'M' : 'L/T';
}
