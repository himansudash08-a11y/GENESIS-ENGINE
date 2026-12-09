/**
 * Seed-regression fingerprints recorded on main (commit 5475754) BEFORE the improve-v2 work.
 * Any change to the physics, initial conditions or URL parsing that alters an existing universe fails here.
 */
import { describe, it, expect } from 'vitest';
import { makeInitialConditions } from '../src/physics/ic';
import { PMSim } from '../src/physics/pm';
import { DEFAULT_PARAMS, paramsFromHash } from '../src/physics/params';

const fnv = (a: Float32Array) => { let h = 2166136261 >>> 0; const u = new Uint32Array(a.buffer, a.byteOffset, a.length); for (const v of u) h = Math.imul(h ^ v, 16777619) >>> 0; return h; };

describe('seed URLs from before improve-v2 produce the same universe', () => {
  it('default universe (#seed=genesis, 216k particles) initial conditions are bit-identical', () => {
    const ic = makeInitialConditions(DEFAULT_PARAMS);
    expect(fnv(ic.pos)).toBe(3186569328);
    expect(fnv(ic.mom)).toBe(2222076428);
  });
  it('an old full URL hash (WDM, custom cosmology) evolves bit-identically', () => {
    const p = paramsFromHash('#seed=hubble42&H0=73&Om=0.25&Ob=0.049&OL=0.75&sigma8=0.9&ns=0.97&dm=wdm&wdmKeV=0.5&mondA0=1&nPart=24');
    const s = new PMSim(p); for (let i = 0; i < 8; i++) s.step(0.2);
    expect(fnv(s.pos)).toBe(1982774791);
    expect(fnv(s.mom)).toBe(2670349016);
  }, 60000);
  it('MOND universe evolves bit-identically', () => {
    const m = new PMSim({ ...DEFAULT_PARAMS, seed: 'mond-x', dm: 'mond', nPart: 20 }); for (let i = 0; i < 6; i++) m.step(0.25);
    expect(fnv(m.pos)).toBe(3372363793);
  }, 60000);
});

describe('v2 additive parameters', () => {
  it('test mode (17³ particles, 16³ mesh) builds and steps', () => {
    const s = new PMSim({ ...DEFAULT_PARAMS, nPart: 17, grid: 16 });
    expect(s.n).toBe(4913);
    for (let i = 0; i < 5; i++) s.step(0.3);
    expect(Number.isFinite(s.sigmaDelta)).toBe(true);
  });
  it('w = −1 written explicitly gives the same hash as before; other w round-trips', async () => {
    const { paramsToHash } = await import('../src/physics/params');
    expect(paramsToHash({ ...DEFAULT_PARAMS, w: -1 })).toBe(paramsToHash(DEFAULT_PARAMS));
    expect(paramsFromHash(paramsToHash({ ...DEFAULT_PARAMS, w: -1.5 })).w).toBe(-1.5);
  });
});
