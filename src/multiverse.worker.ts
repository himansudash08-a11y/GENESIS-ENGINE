/// <reference lib="webworker" />
/** Runs two reduced-resolution universes side by side and posts projected density images. */
import { PMSim } from './physics/pm';
import type { SimParams } from './physics/params';

const IMG = 200;
function project(s: PMSim): Float32Array {
  const img = new Float32Array(IMG * IMG);
  const p = s.pos;
  for (let i = 0; i < s.n; i++) {
    const x = Math.min(IMG - 1, Math.floor(p[3 * i] * IMG)), y = Math.min(IMG - 1, Math.floor(p[3 * i + 1] * IMG));
    img[x + IMG * y] += 1;
  }
  return img;
}

self.onmessage = (e: MessageEvent<{ A: SimParams; B: SimParams }>) => {
  const sims = [new PMSim(e.data.A), new PMSim(e.data.B)];
  const post = () => {
    const imgs = sims.map(project);
    (self as unknown as Worker).postMessage({ a: sims[0].a, imgs, sig: sims.map((s) => s.sigmaDelta) }, imgs.map((i) => i.buffer));
  };
  post();
  while (sims[0].a < 1 && sims.every((s) => s.canStep(0.08))) {
    for (const s of sims) s.step(0.08);
    post();
  }
};
