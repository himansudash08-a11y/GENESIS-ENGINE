import { describe, it, expect } from 'vitest';
import { UndoStack, sanitizeParams, parseSaves, makeSlot, aToX, xToA, catmullRom, easeInOut, pick, V3 } from '../src/v2/state';
import { DEFAULT_PARAMS } from '../src/physics/params';

describe('v2 phase 2: undo stack', () => {
  it('merges a slider drag into one undo step and restores the first value', () => {
    const s = new UndoStack(100, 800);
    s.push({ kind: 'live', before: { Om: 0.3 }, after: { Om: 0.32 }, t: 0 });
    s.push({ kind: 'live', before: { Om: 0.32 }, after: { Om: 0.4 }, t: 100 });
    expect(s.size).toBe(1);
    const c = s.undo()!;
    expect(c.before.Om).toBe(0.3);
    expect(c.after.Om).toBe(0.4);
    expect(s.canUndo).toBe(false);
    expect(s.redo()!.after.Om).toBe(0.4);
  });
  it('does not merge changes far apart in time or of different keys; new push clears redo', () => {
    const s = new UndoStack(100, 800);
    s.push({ kind: 'live', before: { Om: 0.3 }, after: { Om: 0.4 }, t: 0 });
    s.push({ kind: 'live', before: { Om: 0.4 }, after: { Om: 0.5 }, t: 5000 });
    s.push({ kind: 'live', before: { H0: 70 }, after: { H0: 73 }, t: 5100 });
    expect(s.size).toBe(3);
    s.undo();
    expect(s.canRedo).toBe(true);
    s.push({ kind: 'rebuild', before: { seed: 'a' }, after: { seed: 'b' }, t: 6000 });
    expect(s.canRedo).toBe(false);
  });
  it('respects its size limit', () => {
    const s = new UndoStack(3, 0);
    for (let i = 0; i < 10; i++) s.push({ kind: 'rebuild', before: { H0: i }, after: { H0: i + 1 }, t: i * 1e4 });
    expect(s.size).toBe(3);
  });
  it('pick copies only the keys that change', () => {
    expect(pick(DEFAULT_PARAMS, { Om: 1 })).toEqual({ Om: DEFAULT_PARAMS.Om });
  });
});

describe('v2 phase 2: saves', () => {
  it('sanitizeParams clamps and drops junk', () => {
    const p = sanitizeParams({ Om: 99, H0: 'x', dm: 'evil', seed: 'ok', foo: 1 });
    expect(p.seed).toBe('ok');
    expect(p.dm).toBe(DEFAULT_PARAMS.dm);
    expect(p.H0).toBe(DEFAULT_PARAMS.H0);
    expect(p.Om).toBe(3);
    expect((p as any).foo).toBeUndefined();
  });
  it('round-trips a slot and a bundle; rejects bad files with friendly errors', () => {
    const slot = makeSlot('Test', DEFAULT_PARAMS, 0.5, { pos: [1, 2, 3], target: [0, 0, 0], fov: 55 });
    expect(parseSaves(JSON.stringify(slot))[0].name).toBe('Test');
    expect(parseSaves(JSON.stringify({ kind: 'genesis-saves', v: 1, slots: [slot, slot] }))).toHaveLength(2);
    expect(parseSaves(JSON.stringify([slot]))[0].a).toBeCloseTo(0.5);
    expect(() => parseSaves('not json')).toThrow(/JSON/);
    expect(() => parseSaves('{"hello":1}')).toThrow(/No universes/);
  });
});

describe('v2 phase 2: timeline axis and camera spline', () => {
  it('aToX and xToA are inverse and monotonic inside the simulated range', () => {
    for (const a of [0.02, 0.05, 0.1, 0.5, 1, 2, 3]) expect(xToA(aToX(a))).toBeCloseTo(a, 6);
    expect(aToX(0.1)).toBeLessThan(aToX(1));
    expect(aToX(1)).toBeLessThan(aToX(3));
  });
  it('catmullRom passes through every waypoint and easing hits its ends', () => {
    const p: V3[] = [[0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 5]];
    p.forEach((w, i) => {
      const q = catmullRom(p, i / (p.length - 1));
      w.forEach((x, k) => expect(q[k]).toBeCloseTo(x, 9));
    });
    expect(easeInOut(0)).toBe(0); expect(easeInOut(1)).toBe(1); expect(easeInOut(0.5)).toBeCloseTo(0.5);
  });
});

import { EPOCHS } from '../src/v2/science/epochs';
import { analyticTimeFlatLCDM } from '../src/physics/cosmology';
describe('epoch labels match the Friedmann solution (Planck 2018)', () => {
  const Om = 0.3153, OL = 0.6847, H0 = 67.36, hubbleGyr = 977.8 / H0;
  const toYears = (w: string) => { const m = w.match(/~([\d.]+)\s*(million|billion)/); return m ? Number(m[1]) * (m[2] === 'billion' ? 1e9 : 1e6) : NaN; };
  for (const ep of EPOCHS.filter((e) => e.inSim)) {
    it(`${ep.id}: "${ep.when}" is within 10% of t(a=${ep.a!.toFixed(3)})`, () => {
      const t = analyticTimeFlatLCDM(ep.a!, Om, OL) * hubbleGyr * 1e9;
      expect(Math.abs(toYears(ep.when) / t - 1)).toBeLessThan(0.1);
    });
  }
  it('dark-energy/matter equality ≈ 3.6 Gyr ago and acceleration onset ≈ 6 Gyr ago (as the "Today" card says)', () => {
    const t0 = analyticTimeFlatLCDM(1, Om, OL) * hubbleGyr;
    const aEq = Math.cbrt(Om / OL), aAcc = Math.cbrt(Om / (2 * OL));
    expect(t0 - analyticTimeFlatLCDM(aEq, Om, OL) * hubbleGyr).toBeCloseTo(3.6, 0);
    expect(Math.abs(t0 - analyticTimeFlatLCDM(aAcc, Om, OL) * hubbleGyr - 6)).toBeLessThan(0.4);
  });
});
