/** CPU reference for the optional WebGPU check: nearest-grid-point particle counts on a g³ grid (index (x·g + y)·g + z). */
export function ngpCounts(pos: ArrayLike<number>, g: number): Uint32Array {
  const c = new Uint32Array(g * g * g);
  const f = (v: number) => Math.min(Math.floor((v - Math.floor(v)) * g), g - 1);
  for (let i = 0; i < pos.length / 3; i++) c[(f(pos[3 * i]) * g + f(pos[3 * i + 1])) * g + f(pos[3 * i + 2])]++;
  return c;
}
