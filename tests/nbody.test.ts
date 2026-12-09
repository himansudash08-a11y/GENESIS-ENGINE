import { describe, it, expect } from 'vitest';
import { PMSim } from '../src/physics/pm';
import { DEFAULT_PARAMS, paramsFromHash, paramsToHash } from '../src/physics/params';
import { makeInitialConditions } from '../src/physics/ic';
import { friendsOfFriends } from '../src/physics/halos';

const small = { ...DEFAULT_PARAMS, nPart: 16 };

describe('particle-mesh N-body', () => {
  it('conserves total momentum (Newtonian gravity)', () => {
    const s = new PMSim({ ...small, sigma8: 1.5, aStart: 0.05 });
    const p0 = s.totalMomentum();
    let scale = 0;
    for (let i = 0; i < 25; i++) s.step(0.06);
    for (let i = 0; i < s.mom.length; i++) scale += Math.abs(s.mom[i]);
    const p1 = s.totalMomentum();
    for (let c = 0; c < 3; c++) expect(Math.abs(p1[c] - p0[c]) / scale).toBeLessThan(1e-5);
  }, 60000);
  it('momentum is conserved with a massive extra body included', () => {
    const s = new PMSim({ ...small, aStart: 0.1 });
    s.bodies.push({ x: 0.3, y: 0.6, z: 0.5, px: 0, py: 0, pz: 0, m: 500 });
    const tot = () => { const p = s.totalMomentum(); const b = s.bodies[0]; return [p[0] + b.m * b.px, p[1] + b.m * b.py, p[2] + b.m * b.pz]; };
    const p0 = tot();
    for (let i = 0; i < 10; i++) s.step(0.05);
    const p1 = tot();
    const b = s.bodies[0];
    const scale = b.m * Math.hypot(b.px, b.py, b.pz);
    expect(scale).toBeGreaterThan(0);
    for (let c = 0; c < 3; c++) expect(Math.abs(p1[c] - p0[c]) / scale).toBeLessThan(1e-3);
  }, 60000);
  it('Poisson solver: a sinusoidal density gives the analytic force', () => {
    const s = new PMSim({ ...small, nPart: 64 }); // one particle per mesh cell → no shot noise
    // place particles to make δ = A cos(2π x) via CIC on a uniform lattice displaced by Zel'dovich ψ = -A/(2π) sin(2πq)
    const A = 0.01;
    const n = 64;
    for (let i = 0; i < s.n; i++) {
      const q = ((i % n) + 0.5) / n;
      s.pos[3 * i] = q - (A / (2 * Math.PI)) * Math.sin(2 * Math.PI * q);
      s.pos[3 * i + 1] = ((Math.floor(i / n) % n) + 0.5) / n;
      s.pos[3 * i + 2] = (Math.floor(i / (n * n)) + 0.5) / n;
    }
    s.computeForces();
    // ∇²φ = 1.5 Ωm δ  →  g_x = -dφ/dx = -1.5 Ωm A sin(2πx)/(2π)  (pulls towards the peak at x = 0)
    const g = s.interp(0.25, 0.5, 0.5)[0];
    const expected = -(1.5 * s.params.Om * A) / (2 * Math.PI);
    expect(Math.abs(g - expected) / expected).toBeLessThan(0.05);
  });
  it('structure grows: σδ increases with time', () => {
    const s = new PMSim({ ...small, nPart: 64 });
    s.computeForces();
    const s0 = s.sigmaDelta;
    for (let i = 0; i < 20; i++) s.step(0.2);
    expect(s.sigmaDelta).toBeGreaterThan(3 * s0);
  }, 60000);
});

describe('seed determinism', () => {
  it('same seed → identical initial conditions; different seed → different', () => {
    const a = makeInitialConditions(small), b = makeInitialConditions(small), c = makeInitialConditions({ ...small, seed: 'other' });
    expect(a.pos).toEqual(b.pos);
    expect(a.mom).toEqual(b.mom);
    expect(a.pos).not.toEqual(c.pos);
  });
  it('same seed → identical evolved universe and halo catalogue', () => {
    const run = () => { const s = new PMSim(small); for (let i = 0; i < 12; i++) s.step(0.15); return s; };
    const x = run(), y = run();
    expect(x.pos).toEqual(y.pos);
    expect(friendsOfFriends(x.pos, x.mom, 0.2, 5).halos.map((h) => h.n)).toEqual(friendsOfFriends(y.pos, y.mom, 0.2, 5).halos.map((h) => h.n));
  }, 60000);
  it('URL hash round-trips all parameters', () => {
    const p = { ...DEFAULT_PARAMS, seed: 'abc', Om: 0.5, dm: 'wdm' as const, wdmKeV: 0.7 };
    expect(paramsFromHash(paramsToHash(p))).toEqual(p);
  });
});

describe('friends-of-friends', () => {
  it('finds two separated clumps (including one across the periodic boundary)', () => {
    const pts: number[] = [];
    for (let i = 0; i < 30; i++) pts.push(0.5 + 0.0005 * (i % 5), 0.5 + 0.0005 * Math.floor(i / 5), 0.5);
    for (let i = 0; i < 40; i++) pts.push((0.9995 + 0.0004 * (i % 4)) % 1, 0.2 + 0.0004 * Math.floor(i / 4), 0.7);
    for (let i = 0; i < 5000; i++) pts.push(((i * 0.618034) % 1), ((i * 0.41421) % 1), ((i * 0.7320508) % 1));
    const r = friendsOfFriends(Float32Array.from(pts), null, 0.2, 20);
    expect(r.halos.map((h) => h.n)).toEqual([40, 30]);
  });
});
