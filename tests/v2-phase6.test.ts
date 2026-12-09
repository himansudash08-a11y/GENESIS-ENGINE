import { describe, it, expect } from 'vitest';
import { missingKeys, translate, LANGS } from '../src/v2/i18n';
import { en } from '../src/v2/i18n/en';
import { PHRASES_HI, phrase } from '../src/v2/i18n/phrases';
import { ngpCounts } from '../src/v2/gpu';
import { GLOSSARY } from '../src/v2/content/glossary';
import { EPOCHS } from '../src/v2/science/epochs';

describe('Hindi translation coverage', () => {
  it('every English UI key has a Hindi translation with the same placeholders', () => {
    expect(missingKeys('hi')).toEqual([]);
    const hi = LANGS.hi.dict;
    for (const k of Object.keys(en)) {
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
      expect(ph(hi[k]), k).toBe(ph(en[k]));
      if (!k.startsWith('tool.cmb')) expect(hi[k], k).not.toBe('');
    }
    expect(translate('hi', 'tut.progress', { i: 2, n: 6 })).toBe('चरण 2 / 6');
  });
  it('phrasebook, glossary and epochs are bilingual', () => {
    expect(Object.keys(PHRASES_HI).length).toBeGreaterThan(100);
    expect(phrase('Live graphs', 'hi')).toBe('लाइव ग्राफ़');
    expect(phrase('Live graphs', 'en')).toBe('Live graphs');
    expect(phrase('unknown label', 'hi')).toBe('unknown label');
    expect(phrase('📈 Live graphs', 'hi')).toBe('📈 लाइव ग्राफ़');
    for (const g of GLOSSARY) expect(g.hi[0].length * g.hi[1].length).toBeGreaterThan(0);
    for (const e of EPOCHS) expect(e.hi.length * e.hi_d.length).toBeGreaterThan(0);
  });
});

describe('WebGPU check reference', () => {
  it('NGP counts conserve particles and bin correctly, including wrap-around', () => {
    const pos = [0.01, 0.01, 0.01, 0.99, 0.99, 0.99, 1.0, 0.5, 0.5, -0.01, 0.5, 0.5];
    const c = ngpCounts(pos, 4);
    expect(c.reduce((a, b) => a + b, 0)).toBe(4);
    expect(c[0]).toBe(1);
    expect(c[(3 * 4 + 3) * 4 + 3]).toBe(1);
    expect(c[(0 * 4 + 2) * 4 + 2]).toBe(1); // x = 1.0 wraps to 0
    expect(c[(3 * 4 + 2) * 4 + 2]).toBe(1); // x = -0.01 wraps to 0.99
  });
});

import { SettingsStore } from '../src/v2/settings';
describe('language default', () => {
  it('always opens in English even if Hindi was saved earlier', () => {
    const mem: Record<string, string> = {};
    const storage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
    const a = new SettingsStore(storage, { firstVisit: false, prefersReducedMotion: false });
    a.set('lang', 'hi');
    const b = new SettingsStore(storage, { firstVisit: false, prefersReducedMotion: false });
    expect(b.get('lang')).toBe('en');
    const c = new SettingsStore(storage, { firstVisit: false, prefersReducedMotion: false, lang: 'hi' });
    expect(c.get('lang')).toBe('hi');
  });
});
