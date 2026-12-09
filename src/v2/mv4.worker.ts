/// <reference lib="webworker" />
/**
 * Up to 4 reduced-resolution universes advanced in lock-step: every universe takes the same Δln a per step,
 * so all panels always show the same cosmic moment (scale factor a). A universe that cannot step
 * (e.g. it has reached turnaround before a Big Crunch) is frozen and marked as halted.
 */
import { PMSim } from '../physics/pm';
import type { SimParams } from '../physics/params';

const IMG = 160;
type Msg = { type: 'start'; params: SimParams[]; dlna: number; aMax: number } | { type: 'pause' } | { type: 'resume' } | { type: 'speed'; dlna: number };

let sims: PMSim[] = [], halted: boolean[] = [], running = false, dlna = 0.06, aMax = 1, a = 0, timer = 0;

function project(s: PMSim): Float32Array {
  const img = new Float32Array(IMG * IMG), p = s.pos;
  for (let i = 0; i < s.n; i++) img[Math.min(IMG - 1, Math.floor(p[3 * i] * IMG)) + IMG * Math.min(IMG - 1, Math.floor(p[3 * i + 1] * IMG))] += 1;
  return img;
}
function post() {
  const imgs = sims.map(project);
  (self as unknown as Worker).postMessage({ a, imgs, sig: sims.map((s) => s.sigmaDelta), halted, running, done: a >= aMax }, imgs.map((i) => i.buffer));
}
function tick() {
  if (!running) return;
  if (a >= aMax) { running = false; post(); return; }
  const d = Math.min(dlna, Math.log(aMax / a) + 1e-9);
  sims.forEach((s, i) => { if (halted[i]) return; if (!s.canStep(d)) { halted[i] = true; return; } s.step(d); });
  a *= Math.exp(d);
  post();
  timer = setTimeout(tick, 0) as unknown as number;
}
self.onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data;
  if (m.type === 'start') {
    clearTimeout(timer);
    sims = m.params.map((p) => new PMSim(p));
    halted = sims.map(() => false);
    a = sims[0].a; dlna = m.dlna; aMax = m.aMax; running = true;
    post();
    timer = setTimeout(tick, 0) as unknown as number;
  } else if (m.type === 'pause') { running = false; clearTimeout(timer); post(); }
  else if (m.type === 'resume') { if (!running && sims.length) { running = true; tick(); } }
  else if (m.type === 'speed') dlna = m.dlna;
};
