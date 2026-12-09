import { describe, it, expect } from 'vitest';
import { timeOfA, analyticTimeFlatLCDM, E, growthD, growthRate, scaleFactorHistory, hubbleTimeGyr } from '../src/physics/cosmology';

describe('Friedmann equation vs analytic solutions', () => {
  it('Einstein–de Sitter: t(a) = (2/3) a^{3/2} / H0', () => {
    for (const a of [0.01, 0.1, 0.5, 1, 2]) {
      expect(timeOfA(a, { H0: 70, Om: 1, OL: 0 })).toBeCloseTo(analyticTimeFlatLCDM(a, 1, 0), 8);
    }
  });
  it('flat ΛCDM: t(a) = 2/(3√ΩΛ) asinh(√(ΩΛ/Ωm) a^{3/2})', () => {
    for (const [Om, OL] of [[0.31, 0.69], [0.05, 0.95], [0.6, 0.4]]) {
      for (const a of [0.02, 0.3, 1, 3]) {
        const num = timeOfA(a, { H0: 70, Om, OL });
        const ana = analyticTimeFlatLCDM(a, Om, OL);
        expect(Math.abs(num - ana) / ana).toBeLessThan(1e-6);
      }
    }
  });
  it('Planck cosmology gives an age of ~13.8 Gyr', () => {
    const age = timeOfA(1, { H0: 67.7, Om: 0.31, OL: 0.69 }) * hubbleTimeGyr(67.7);
    expect(age).toBeGreaterThan(13.6);
    expect(age).toBeLessThan(14.0);
  });
  it('E(1) = 1 and a(t) integration matches t(a)', () => {
    const p = { H0: 70, Om: 0.3, OL: 0.7 };
    expect(E(1, p)).toBeCloseTo(1, 12);
    const h = scaleFactorHistory(p, 2, 400);
    const i = h.a.findIndex((a) => a >= 1);
    const tAna = analyticTimeFlatLCDM(h.a[i], 0.3, 0.7) * hubbleTimeGyr(70);
    expect(Math.abs(h.t[i] - tAna) / tAna).toBeLessThan(1e-3);
  });
  it('growth factor: D ∝ a and f = 1 in Einstein–de Sitter; f ≈ Ωm(a)^0.55 in ΛCDM', () => {
    const eds = { H0: 70, Om: 1, OL: 0 };
    expect(growthD(0.5, eds)).toBeCloseTo(0.5, 3);
    expect(growthRate(0.3, eds)).toBeCloseTo(1, 3);
    const l = { H0: 70, Om: 0.3, OL: 0.7 };
    const Oma = 0.3 / (0.3 + 0.7 * 1);
    expect(growthRate(1, l)).toBeCloseTo(Math.pow(Oma, 0.55), 2);
  });
});
