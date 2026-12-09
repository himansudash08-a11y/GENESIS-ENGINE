/// <reference lib="webworker" />
import { PMSim } from './physics/pm';
import { SimParams } from './physics/params';
import { friendsOfFriends, FoFResult, particleMass, rotationCurve } from './physics/halos';
import { E } from './physics/cosmology';
import type { ToWorker, FromWorker, HaloInfo } from './protocol';

let sim: PMSim | null = null;
let fof: FoFResult | null = null;
let haloA = -1;
const pool: { pos: Float32Array; dens: Float32Array }[] = [];

const post = (m: FromWorker, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t);

function snapshot() {
  if (!sim) return;
  const n = sim.n;
  let buf = pool.pop();
  if (!buf || buf.pos.length !== n * 3) buf = { pos: new Float32Array(n * 3), dens: new Float32Array(n) };
  buf.pos.set(sim.pos);
  // ensure density is current
  const p = sim.pos, d = buf.dens;
  for (let i = 0; i < n; i++) d[i] = sim.densityAt(p[3 * i], p[3 * i + 1], p[3 * i + 2]);
  post({
    type: 'state', pos: buf.pos, dens: buf.dens, a: sim.a, sigma: sim.sigmaDelta, steps: sim.steps,
    bodies: sim.bodies.map((b) => [b.x, b.y, b.z, b.m]), E: E(sim.a, sim.cosmo()), deltaOL: sim.deltaOL, Ok: sim.ok0,
  }, [buf.pos.buffer, buf.dens.buffer]);
}

function halos(): HaloInfo[] {
  if (!sim) return [];
  fof = friendsOfFriends(sim.pos, sim.mom, 0.2, 20);
  haloA = sim.a;
  const mp = particleMass(sim.params.dm === 'mond' ? sim.params.Ob : sim.params.Om, sim.n);
  return fof.halos.slice(0, 400).map((h) => ({ ...h, mass: h.n * mp }));
}

self.onmessage = (ev: MessageEvent<ToWorker>) => {
  const m = ev.data;
  switch (m.type) {
    case 'init': {
      const t0 = performance.now();
      sim = new PMSim(m.params as SimParams, null, (stage, frac) => post({ type: 'progress', stage, frac, n: (m.params as SimParams).nPart ** 3 }));
      post({ type: 'progress', stage: 'forces', frac: 0.9, n: sim.n });
      sim.computeForces();
      fof = null;
      post({ type: 'ready', n: sim.n, ms: performance.now() - t0 });
      snapshot();
      break;
    }
    case 'return':
      pool.push({ pos: m.pos, dens: m.dens });
      break;
    case 'step': {
      if (!sim) return;
      const t0 = performance.now();
      for (let i = 0; i < m.count; i++) {
        if (!sim.canStep(m.dlna)) { post({ type: 'notice', text: `Expansion stops at a ≈ ${sim.a.toFixed(2)} (H = 0). This universe now recollapses toward a Big Crunch. The simulation uses a as its clock, so it halts here.` }); post({ type: 'halt' }); break; }
        if (sim.a < m.aMax) sim.step(m.dlna);
      }
      post({ type: 'timing', ms: (performance.now() - t0) / m.count });
      snapshot();
      break;
    }
    case 'setParams': {
      if (!sim) return;
      // runtime-changeable params: H0 (time units), OL, mond a0, dm only affects force law at runtime
      Object.assign(sim.params, m.params);
      sim.dirty();
      break;
    }
    case 'darkEnergy':
      if (sim) { sim.deltaOL += m.amount; sim.dirty(); }
      break;
    case 'blackHole':
      if (sim) {
        sim.bodies.push({ x: m.x, y: m.y, z: m.z, px: 0, py: 0, pz: 0, m: m.mass });
        sim.dirty();
        snapshot();
      }
      break;
    case 'halos':
      post({ type: 'halos', halos: halos(), a: sim?.a ?? 0 });
      break;
    case 'collide': {
      if (!sim) return;
      if (!fof || haloA !== sim.a) halos();
      if (!fof || fof.halos.length < 2) { post({ type: 'notice', text: 'Need at least two halos — let structure form first.' }); return; }
      const [A, B] = fof.halos;
      const d = (u: number) => (u > 0.5 ? u - 1 : u < -0.5 ? u + 1 : u);
      const dx = d(B.cx - A.cx), dy = d(B.cy - A.cy), dz = d(B.cz - A.cz);
      const L = Math.hypot(dx, dy, dz) || 1;
      // relative closing speed ~ 2000 km/s (typical cluster merger, e.g. Bullet Cluster ~3000 km/s)
      // p = a^2 dx/dt in units H0*L; peculiar v = p / a (H0 L = 100*100 km/s... in units of 100 km/s/(Mpc/h) * 100 Mpc/h = 1e4 km/s)
      const vCode = 1000 / 1e4; // each halo 1000 km/s towards the other
      const pk = vCode * sim.a;
      for (const [h, s] of [[A, 1], [B, -1]] as const) {
        for (const p of fof.members[h.id]) {
          sim.mom[3 * p] += (s * pk * dx) / L; sim.mom[3 * p + 1] += (s * pk * dy) / L; sim.mom[3 * p + 2] += (s * pk * dz) / L;
        }
      }
      post({ type: 'notice', text: `Launched the two most massive halos (${A.n} and ${B.n} particles) at each other at ~2000 km/s.` });
      break;
    }
    case 'rotcurve': {
      if (!sim) return;
      const mp = particleMass(sim.params.dm === 'mond' ? sim.params.Ob : sim.params.Om, sim.n);
      const rc = rotationCurve(sim.pos, m.cx, m.cy, m.cz, sim.a, sim.params.H0 / 100, mp, m.rmax);
      post({ type: 'rotcurve', id: m.id, r: rc.r, v: rc.v });
      break;
    }
  }
};
