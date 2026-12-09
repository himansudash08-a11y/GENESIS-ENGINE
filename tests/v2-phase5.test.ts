import { describe, it, expect } from 'vitest';
import { MUSEUM } from '../src/v2/content/museum';
import { musicPlan, pickNote, midiToHz, SCALES, lzw, unlzw, quantize, encodeGif, webPalette } from '../src/v2/media';
import { sanitizeParams } from '../src/v2/state';
import { DEFAULT_PARAMS } from '../src/physics/params';
import { fateOf } from '../src/v2/science/fate';
import { evaluate, OURS } from '../src/science/finetune';
import { ageGyr } from '../src/v2/game';

describe('Universe Museum', () => {
  it('has 16 unique exhibits with valid parameters and honest notes', () => {
    expect(MUSEUM.length).toBeGreaterThanOrEqual(16);
    expect(new Set(MUSEUM.map((m) => m.id)).size).toBe(MUSEUM.length);
    for (const m of MUSEUM) {
      const p = sanitizeParams({ ...DEFAULT_PARAMS, ...m.params });
      for (const [k, v] of Object.entries(m.params)) expect((p as any)[k] ?? (k === 'w' ? -1 : undefined)).toEqual(v); // nothing clamped away (w = -1 is the default and omitted)
      expect(m.honest.length).toBeGreaterThan(20);
      expect(m.hi.length).toBeGreaterThan(0);
    }
  });
  it('the claims in each exhibit match the models', () => {
    const get = (id: string) => { const m = MUSEUM.find((x) => x.id === id)!; return { ...DEFAULT_PARAMS, ...m.params } as any; };
    expect(fateOf({ Om: get('rip').Om, OL: get('rip').OL, w: get('rip').w }).fate).toBe('big-rip');
    const cr = fateOf({ Om: get('crunch').Om, OL: get('crunch').OL, w: -1 });
    expect(cr.fate).toBe('big-crunch'); expect(cr.aMax!).toBeGreaterThan(1.6); expect(cr.aMax!).toBeLessThan(1.8);
    expect(fateOf({ Om: 2, OL: 0, w: -1 }).aMax!).toBeCloseTo(2, 3);
    expect(evaluate({ ...OURS, ...MUSEUM.find((x) => x.id === 'no-stars')!.constants }).starsShine).toBe(false);
    expect(evaluate(OURS).starsShine).toBe(true);
    const eds = ageGyr(get('eds')); expect(eds).toBeGreaterThan(9.5); expect(eds).toBeLessThan(9.9);
    expect(ageGyr(get('ours')) - ageGyr(get('hubble-solved'))).toBeGreaterThan(0.5);
    const d = get('de3'); expect((d.OL / d.Om) / (0.6847 / 0.3153)).toBeGreaterThan(2.9); expect((d.OL / d.Om) / (0.6847 / 0.3153)).toBeLessThan(3.2);
  });
});

describe('procedural music', () => {
  it('maps expansion to tempo, acceleration to mode and stays in range', () => {
    const slow = musicPlan({ a: 1, sigma: 0.5, growth: 0.01, hubble: 1, accel: true, halos: 0 });
    const fast = musicPlan({ a: 0.05, sigma: 0.05, growth: 0.2, hubble: 80, accel: false, halos: 0 });
    expect(fast.bpm).toBeGreaterThan(slow.bpm);
    expect(slow.scale).toBe(SCALES.minor); expect(fast.scale).toBe(SCALES.major);
    expect(fast.noteProb).toBeGreaterThan(slow.noteProb);
    for (let r = 0; r < 1; r += 0.05) { const n = pickNote(slow, r); expect(n).toBeGreaterThanOrEqual(slow.root + 12); expect(n).toBeLessThan(slow.root + 12 + 12 * slow.octaves); }
    expect(midiToHz(69)).toBe(440); expect(midiToHz(81)).toBeCloseTo(880, 9);
  });
});

describe('GIF encoder', () => {
  it('LZW round-trips random and repetitive data (including dictionary resets)', () => {
    let s = 1; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
    for (const data of [Uint8Array.from({ length: 5000 }, () => Math.floor(rnd() * 256)), new Uint8Array(20000).fill(7), Uint8Array.from({ length: 30000 }, (_, i) => (i * 7) % 13), Uint8Array.from([1])]) {
      expect(unlzw(lzw(data))).toEqual(Array.from(data));
    }
  });
  it('quantizes to the right palette colours and writes a well-formed GIF', () => {
    const pal = webPalette();
    const px = Uint8ClampedArray.from([255, 0, 0, 255, 0, 0, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255]);
    const q = quantize(px, 4, 1);
    const col = (i: number) => [pal[3 * q[i]], pal[3 * q[i] + 1], pal[3 * q[i] + 2]];
    expect(col(0)[0]).toBeGreaterThan(200); expect(col(1)[2]).toBeGreaterThan(200);
    expect(Math.max(...col(2))).toBeLessThan(30); expect(Math.min(...col(3))).toBeGreaterThan(220);
    const g = encodeGif([{ rgba: new Uint8ClampedArray(8 * 8 * 4), delayCs: 5 }, { rgba: new Uint8ClampedArray(8 * 8 * 4).fill(200), delayCs: 5 }], 8, 8);
    expect(String.fromCharCode(...g.slice(0, 6))).toBe('GIF89a');
    expect(g[6] | (g[7] << 8)).toBe(8);
    expect(g[g.length - 1]).toBe(0x3b);
  });
});

import { sigma8SameEarly, SAME_EARLY } from '../src/v2/content/museum';
describe('same-early-ripples normalisation', () => {
  it('is exact for our universe and ranks the counterfactuals sensibly', () => {
    expect(sigma8SameEarly({ Om: 0.3153, OL: 0.6847 })).toBeCloseTo(0.811, 6);
    const noDM = sigma8SameEarly({ Om: 0.0493, OL: 0.9507 }), eds = sigma8SameEarly({ Om: 1, OL: 0 });
    expect(noDM).toBeLessThan(0.6); // less late growth (the bigger effect, no growth before recombination, is in the exhibit's own σ8)
    expect(MUSEUM.find((m) => m.id === 'no-dm')!.params.sigma8).toBeLessThan(0.1);
    expect(eds).toBeGreaterThan(0.95); expect(eds).toBeLessThan(1.15); // EdS keeps growing: D ∝ a
    expect(sigma8SameEarly({ Om: 0.13, OL: 0.87 })).toBeLessThan(0.811);
    for (const id of SAME_EARLY) expect(MUSEUM.some((m) => m.id === id)).toBe(true);
  });
});

import { ripTime } from '../src/v2/science/fate';
import { analyticTimeFlatLCDM } from '../src/physics/cosmology';
import { MUSEUM as MUSEUM_TEXT } from '../src/v2/content/museum';
describe('museum text numbers match the code', () => {
  it('Big Rip exhibit: rip ≈ 23 Gyr from now', () => {
    const ex = MUSEUM_TEXT.find((e) => e.id === 'rip')!;
    const p = ex.params as any;
    const gyr = ripTime({ H0: p.H0, Om: p.Om, OL: p.OL, w: p.w } as any)! * 977.8 / p.H0;
    expect(gyr).toBeGreaterThan(22); expect(gyr).toBeLessThan(24);
    expect(ex.watch).toContain('~23 Gyr');
  });
  it('Hubble-solved exhibit: ~0.55 Gyr younger than ours', () => {
    const ex = MUSEUM_TEXT.find((e) => e.id === 'hubble-solved')!;
    const p = ex.params as any;
    const ours = analyticTimeFlatLCDM(1, 0.3153, 0.6847) * 977.8 / 67.36, it = analyticTimeFlatLCDM(1, p.Om, p.OL) * 977.8 / p.H0;
    expect(ours - it).toBeCloseTo(0.55, 1);
    expect(ex.watch).toContain('0.55 Gyr');
  });
});

describe('extra museum exhibits', () => {
  it('H0 = 73 exhibit: 1.07 Gyr younger, as its text says', () => {
    const ex = MUSEUM_TEXT.find((e) => e.id === 'h0-73')!;
    const age = analyticTimeFlatLCDM(1, 0.3153, 0.6847) * 977.8 / 73, ours = analyticTimeFlatLCDM(1, 0.3153, 0.6847) * 977.8 / 67.36;
    expect(ours - age).toBeCloseTo(1.07, 1);
    expect(ex.watch).toContain('12.73');
    expect(age).toBeCloseTo(12.73, 1);
  });
  it('weakening dark energy (w = −0.8) has same-early-ripples σ8 below ours, because dark energy slowed growth for longer', () => {
    const s8 = sigma8SameEarly({ Om: 0.3153, OL: 0.6847, w: -0.8 });
    expect(s8).toBeGreaterThan(0.6); expect(s8).toBeLessThan(0.811);
  });
});
