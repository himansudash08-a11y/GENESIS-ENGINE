import { describe, it, expect } from 'vitest';
import { WIZ_STEPS, WIZ_DEFAULT, wizardParams, wizardPreview, WizChoices } from '../src/v2/wizard';
import { sanitizeParams } from '../src/v2/state';

const all = (): WizChoices[] => {
  const out: WizChoices[] = [{ ...WIZ_DEFAULT }];
  for (const s of WIZ_STEPS) for (const o of s.options) out.push({ ...WIZ_DEFAULT, [s.key]: o.id } as WizChoices);
  return out;
};

describe('build-your-own-universe wizard', () => {
  it('default choices reproduce our universe', () => {
    const p = wizardParams(WIZ_DEFAULT, 'abc');
    expect(p.seed).toBe('abc');
    expect(p.Om).toBeCloseTo(0.3153, 4); expect(p.OL).toBeCloseTo(0.6847, 4); expect(p.H0).toBe(67.36);
    expect(p.sigma8).toBeCloseTo(0.811, 3); expect(p.w).toBeUndefined(); expect(p.dm).toBe('cdm');
    const pv = wizardPreview(p);
    expect(pv.ageGyr).toBeCloseTo(13.8, 1);
    expect(pv.geometry).toMatch(/^Flat/); expect(pv.fate).toMatch(/Heat Death/);
  });
  it('every single choice gives valid parameters that survive sanitising unchanged', () => {
    for (const c of all()) {
      const p = wizardParams(c, 'abc', 'new1');
      const q = sanitizeParams(p as any) as any;
      for (const k of ['Om', 'OL', 'H0', 'sigma8', 'Ob']) expect(q[k]).toBeCloseTo((p as any)[k], 6);
      expect(p.Ob).toBeLessThanOrEqual(p.Om);
      expect(Number.isFinite(wizardPreview(p).ageGyr)).toBe(true);
    }
  });
  it('fates follow the dark-energy choice', () => {
    expect(wizardPreview(wizardParams({ ...WIZ_DEFAULT, de: 'phantom' }, 's')).fate).toMatch(/Big Rip: ~23 Gyr/);
    expect(wizardPreview(wizardParams({ ...WIZ_DEFAULT, de: 'negative' }, 's')).fate).toMatch(/Big Crunch/);
    expect(wizardPreview(wizardParams({ ...WIZ_DEFAULT, de: 'none', matter: 'less' }, 's')).geometry).toMatch(/^Open/);
  });
  it('H0 = 73 gives 12.73 Gyr, flagged as a mild squeeze with the oldest stars; a matter-only universe contradicts them', () => {
    const pv = wizardPreview(wizardParams({ ...WIZ_DEFAULT, h0: 'local' }, 's'));
    expect(pv.ageGyr).toBeCloseTo(12.73, 1);
    expect(pv.notes.some((n) => n.trust === 'REAL' && /mild squeeze/.test(n.text))).toBe(true);
    const eds = wizardPreview(wizardParams({ ...WIZ_DEFAULT, matter: 'all' }, 's'));
    expect(eds.ageGyr).toBeCloseTo(9.68, 1);
    expect(eds.notes.some((n) => /contradict/.test(n.text))).toBe(true);
  });
  it('ripples scale σ8 and "no dark matter" uses the labelled estimate', () => {
    const lumpy = wizardParams({ ...WIZ_DEFAULT, ripples: 'lumpy' }, 's').sigma8, smooth = wizardParams({ ...WIZ_DEFAULT, ripples: 'smooth' }, 's').sigma8;
    expect(lumpy / smooth).toBeCloseTo(3, 2);
    const nd = wizardParams({ ...WIZ_DEFAULT, dm: 'none' }, 's');
    expect(nd.Om).toBeCloseTo(0.0493, 4); expect(nd.sigma8).toBe(0.05);
    expect(wizardPreview(nd).notes.some((n) => n.trust === 'APPROXIMATION')).toBe(true);
  });
  it('seed: keep vs new', () => {
    expect(wizardParams({ ...WIZ_DEFAULT, seed: 'new' }, 'old', 'fresh').seed).toBe('fresh');
  });
});
