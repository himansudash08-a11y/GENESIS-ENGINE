import { describe, it, expect } from 'vitest';
import { fft1d, fft3d, dft1d } from '../src/physics/fft';
import { RNG } from '../src/physics/rng';

describe('FFT correctness', () => {
  it('1D radix-2 FFT equals the naive DFT', () => {
    const r = new RNG(1);
    for (const n of [2, 8, 64]) {
      const re = Float64Array.from({ length: n }, () => r.gauss()), im = Float64Array.from({ length: n }, () => r.gauss());
      const ref = dft1d(re, im, -1);
      fft1d(re, im, -1);
      for (let k = 0; k < n; k++) { expect(re[k]).toBeCloseTo(ref.re[k], 9); expect(im[k]).toBeCloseTo(ref.im[k], 9); }
    }
  });
  it('3D forward + inverse is the identity, and Parseval holds', () => {
    const n = 16, N3 = n ** 3, r = new RNG(7);
    const re = Float64Array.from({ length: N3 }, () => r.gauss()), im = new Float64Array(N3);
    const orig = re.slice();
    const e0 = orig.reduce((s, v) => s + v * v, 0);
    fft3d(re, im, n, -1);
    let e1 = 0;
    for (let i = 0; i < N3; i++) e1 += re[i] ** 2 + im[i] ** 2;
    expect(e1 / N3).toBeCloseTo(e0, 6);
    fft3d(re, im, n, 1);
    for (let i = 0; i < N3; i++) { expect(re[i]).toBeCloseTo(orig[i], 10); expect(Math.abs(im[i])).toBeLessThan(1e-10); }
  });
  it('a single plane wave lands in exactly one pair of k-cells', () => {
    const n = 16, N3 = n ** 3;
    const re = new Float64Array(N3), im = new Float64Array(N3);
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) re[x + n * (y + n * z)] = Math.cos((2 * Math.PI * (3 * y)) / n);
    fft3d(re, im, n, -1);
    const big: number[] = [];
    for (let i = 0; i < N3; i++) if (Math.hypot(re[i], im[i]) > 1e-6) big.push(i);
    expect(big.sort((a, b) => a - b)).toEqual([n * 3, n * (n - 3)]);
    expect(re[n * 3]).toBeCloseTo(N3 / 2, 6);
  });
  it('rejects non power-of-two sizes', () => {
    expect(() => fft1d(new Float64Array(6), new Float64Array(6))).toThrow();
  });
});
