/** Radix-2 complex FFTs (in place, separate re/im Float64Arrays). No dependencies. */

const twiddleCache = new Map<number, { cos: Float64Array; sin: Float64Array; rev: Uint32Array }>();

function tables(n: number) {
  let t = twiddleCache.get(n);
  if (t) return t;
  if (n & (n - 1)) throw new Error('FFT size must be a power of two');
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n);
    sin[i] = Math.sin((2 * Math.PI * i) / n);
  }
  const rev = new Uint32Array(n);
  const bits = Math.log2(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
    rev[i] = r;
  }
  t = { cos, sin, rev };
  twiddleCache.set(n, t);
  return t;
}

/** 1D FFT. sign=-1 forward (e^{-ikx}), sign=+1 inverse (unnormalised). */
export function fft1d(re: Float64Array, im: Float64Array, sign: -1 | 1 = -1): void {
  const n = re.length;
  const { cos, sin, rev } = tables(n);
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = n / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * step], wi = sign * sin[k * step];
        const a = start + k, b = a + half;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
      }
    }
  }
}

/** 3D FFT of an n^3 grid stored x-fastest: index = x + n*(y + n*z). Inverse is normalised by 1/n^3. */
export function fft3d(re: Float64Array, im: Float64Array, n: number, sign: -1 | 1 = -1): void {
  const lr = new Float64Array(n), li = new Float64Array(n);
  const n2 = n * n;
  // x lines (contiguous)
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++) {
      const o = n * (y + n * z);
      lr.set(re.subarray(o, o + n)); li.set(im.subarray(o, o + n));
      fft1d(lr, li, sign);
      re.set(lr, o); im.set(li, o);
    }
  // y lines
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++) {
      const o = x + n2 * z;
      for (let y = 0; y < n; y++) { lr[y] = re[o + n * y]; li[y] = im[o + n * y]; }
      fft1d(lr, li, sign);
      for (let y = 0; y < n; y++) { re[o + n * y] = lr[y]; im[o + n * y] = li[y]; }
    }
  // z lines
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const o = x + n * y;
      for (let z = 0; z < n; z++) { lr[z] = re[o + n2 * z]; li[z] = im[o + n2 * z]; }
      fft1d(lr, li, sign);
      for (let z = 0; z < n; z++) { re[o + n2 * z] = lr[z]; im[o + n2 * z] = li[z]; }
    }
  if (sign === 1) {
    const s = 1 / (n * n * n);
    for (let i = 0; i < re.length; i++) { re[i] *= s; im[i] *= s; }
  }
}

/** Naive DFT, for tests only. */
export function dft1d(re: Float64Array, im: Float64Array, sign: -1 | 1 = -1) {
  const n = re.length;
  const or = new Float64Array(n), oi = new Float64Array(n);
  for (let k = 0; k < n; k++)
    for (let j = 0; j < n; j++) {
      const ang = (sign * 2 * Math.PI * j * k) / n;
      or[k] += re[j] * Math.cos(ang) - im[j] * Math.sin(ang);
      oi[k] += re[j] * Math.sin(ang) + im[j] * Math.cos(ang);
    }
  return { re: or, im: oi };
}
