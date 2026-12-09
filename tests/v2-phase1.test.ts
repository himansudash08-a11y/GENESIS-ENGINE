import { describe, it, expect } from 'vitest';
import { defaultSettings, mergeSettings, SettingsStore } from '../src/v2/settings';
import { detectTier, TIERS } from '../src/v2/quality';
import { decelerationQ, phaseOf, EPOCHS } from '../src/v2/science/epochs';
import { translate, missingKeys } from '../src/v2/i18n';
import { GLOSSARY } from '../src/v2/content/glossary';
import { DEFAULT_PARAMS } from '../src/physics/params';

describe('v2 settings', () => {
  it('first visit → simple mode; returning → advanced (original layout); palette defaults to classic', () => {
    expect(defaultSettings({ firstVisit: true, prefersReducedMotion: false }).mode).toBe('simple');
    expect(defaultSettings({ firstVisit: false, prefersReducedMotion: false }).mode).toBe('advanced');
    expect(defaultSettings({ firstVisit: false, prefersReducedMotion: false }).palette).toBe('classic');
  });
  it('merging ignores unknown keys, wrong types and clamps volume', () => {
    const base = defaultSettings({ firstVisit: false, prefersReducedMotion: false });
    const m = mergeSettings(base, { mode: 'simple', bogus: 1, highContrast: 'yes', musicVolume: 7 });
    expect(m.mode).toBe('simple');
    expect(m.highContrast).toBe(false);
    expect(m.musicVolume).toBe(1);
    expect((m as any).bogus).toBeUndefined();
  });
  it('store persists and survives corrupt JSON', () => {
    const mem: Record<string, string> = { 'genesis.v2.settings': '{not json' };
    const st = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
    const s = new SettingsStore(st, { firstVisit: false, prefersReducedMotion: false });
    s.set('palette', 'viridis');
    expect(JSON.parse(mem['genesis.v2.settings']).palette).toBe('viridis');
  });
});

describe('quality detection', () => {
  it('software GL → low, phones → low/medium, strong desktop → high (= original rendering)', () => {
    expect(detectTier({ cores: 16, memoryGB: 32, mobile: false, gpu: 'Google SwiftShader', dpr: 1 })).toBe('low');
    expect(detectTier({ cores: 4, memoryGB: 3, mobile: true, gpu: 'Adreno', dpr: 3 })).toBe('low');
    expect(detectTier({ cores: 8, memoryGB: 8, mobile: true, gpu: 'Apple GPU', dpr: 3 })).toBe('medium');
    expect(detectTier({ cores: 12, memoryGB: 16, mobile: false, gpu: 'NVIDIA GeForce RTX 3060', dpr: 1 })).toBe('high');
    expect(TIERS.high.nPart).toBe(DEFAULT_PARAMS.nPart);
    expect(TIERS.high.pixelRatioCap).toBe(2);
  });
});

describe('epochs & deceleration parameter', () => {
  it('q = 1/2 for Einstein–de Sitter and −1 for pure Λ; ΛCDM accelerates today, decelerated at z = 2', () => {
    expect(decelerationQ(0.7, { H0: 70, Om: 1, OL: 0 })).toBeCloseTo(0.5, 10);
    expect(decelerationQ(1, { H0: 70, Om: 0, OL: 1 })).toBeCloseTo(-1, 10);
    const l = { H0: 70, Om: 0.31, OL: 0.69 };
    expect(decelerationQ(1, l)).toBeCloseTo(0.31 / 2 - 0.69, 10);
    expect(decelerationQ(1 / 3, l)).toBeGreaterThan(0);
  });
  it('phantom dark energy (w < −1) accelerates harder than Λ', () => {
    expect(decelerationQ(1, { H0: 70, Om: 0.3, OL: 0.7, w: -1.5 })).toBeLessThan(decelerationQ(1, { H0: 70, Om: 0.3, OL: 0.7 }));
  });
  it('phases are ordered and the timeline epochs are sorted in time', () => {
    expect(phaseOf(0.02)).toBe('dark');
    expect(phaseOf(1 / 15)).toBe('firststars');
    expect(phaseOf(0.3)).toBe('galaxies');
    expect(phaseOf(1)).toBe('today');
    expect(phaseOf(3)).toBe('future');
    const as = EPOCHS.filter((e) => e.a !== null).map((e) => e.a!);
    expect([...as].sort((a, b) => a - b)).toEqual(as);
    expect(EPOCHS.filter((e) => e.inSim).every((e) => e.a! >= 0.02 && e.a! <= 3)).toBe(true);
  });
});

describe('i18n & glossary', () => {
  it('falls back to English and substitutes variables', () => {
    expect(translate('xx', 'tut.progress', { i: 2, n: 6 })).toBe('Step 2 of 6');
    expect(translate('en', 'no.such.key')).toBe('no.such.key');
  });
  it('glossary has ≥ 40 unique terms, each translated into Hindi', () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(40);
    expect(new Set(GLOSSARY.map((g) => g.id)).size).toBe(GLOSSARY.length);
    for (const g of GLOSSARY) { expect(g.hi[0].length).toBeGreaterThan(0); expect(g.hi[1].length).toBeGreaterThan(10); }
  });
  it('missingKeys reports untranslated keys (Hindi coverage tracked in Phase 6)', () => {
    expect(Array.isArray(missingKeys('hi'))).toBe(true);
  });
});
