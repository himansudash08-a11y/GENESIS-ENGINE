import { describe, it, expect } from 'vitest';
import { cmbInferredH0, hubbleScore } from '../src/science/hubble';
import { evaluate, OURS } from '../src/science/finetune';
import { missingMassScore, btfrV, diskV, besselI0, besselK0 } from '../src/science/galaxy';
import { monteCarlo, defaultSettings } from '../src/science/drake';

describe('mission models', () => {
  it('Hubble: standard physics reproduces Planck H0; early dark energy raises it', () => {
    expect(cmbInferredH0(0.3153, 0)).toBeCloseTo(67.36, 1);
    expect(cmbInferredH0(0.3153, 0.04)).toBeGreaterThan(71);
    expect(hubbleScore({ Om: 0.315, fEDE: 0, ladderBias: 0 }).tension).toBeGreaterThan(4);
  });
  it('Fine-tuning: our universe passes every check; 6% weaker strong force unbinds deuterium', () => {
    const r = evaluate(OURS);
    expect(r.habitable).toBe(true);
    expect(r.checks.every((c) => c.ok)).toBe(true);
    expect(evaluate({ ...OURS, alphaS: 0.93 }).checks.find((c) => c.id === 'deuteron')!.ok).toBe(false);
    expect(evaluate({ ...OURS, G: 100 }).habitable).toBe(false);
  });
  it('Galaxy: Bessel functions, disk peak and BTFR are sane', () => {
    expect(besselI0(1)).toBeCloseTo(1.2660659, 5);
    expect(besselK0(1)).toBeCloseTo(0.4210244, 5);
    // Freeman disk peaks at r ≈ 2.2 Rd
    const Rd = 3; let best = 0, rb = 0;
    for (let r = 0.5; r < 20; r += 0.05) { const v = diskV(r, 6e10, Rd); if (v > best) { best = v; rb = r; } }
    expect(rb / Rd).toBeCloseTo(2.15, 1);
    expect(btfrV(6e10)).toBeGreaterThan(180);
    const none = missingMassScore({ dm: 'none', Om: 0.31, Ob: 0.049, eps: 0.2, slope: 0, c: 10, a0: 1, wdmKeV: 3 });
    const cdm = missingMassScore({ dm: 'cdm', Om: 0.31, Ob: 0.049, eps: 0.25, slope: 0.45, c: 5, a0: 1, wdmKeV: 3 });
    expect(cdm.total).toBeGreaterThan(60);
    expect(none.total).toBeLessThan(5);
  });
  it('Drake Monte Carlo is deterministic per seed and probabilities are in [0,1]', () => {
    const a = monteCarlo(defaultSettings(), 500, 's', 100), b = monteCarlo(defaultSettings(), 500, 's', 100);
    expect(a.logN).toEqual(b.logN);
    for (const p of [a.pAloneGalaxy, a.pAloneBox, a.pAloneObservable]) { expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1); }
    expect(a.pAloneBox).toBeLessThanOrEqual(a.pAloneGalaxy);
  });
});
