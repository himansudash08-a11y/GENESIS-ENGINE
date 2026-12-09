/**
 * Phase 5 pure helpers: procedural music mapping and a small animated-GIF encoder (no dependencies).
 */

// ------------------------------------------------------------------ music
/** Major pentatonic and minor pentatonic scales (semitones). */
export const SCALES = { major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10] };
export const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export interface MusicState { a: number; sigma: number; growth: number; hubble: number; accel: boolean; halos: number }
export interface MusicPlan { bpm: number; scale: number[]; root: number; noteProb: number; octaves: number; padLevel: number; bassLevel: number }

/**
 * Map the simulation to music (an artistic mapping, documented in the UI):
 *  - tempo follows the expansion rate H(a)/H0 (60–132 bpm);
 *  - the mode turns minor once dark energy dominates (expansion accelerating);
 *  - note density follows the growth rate of clumpiness;
 *  - register widens and the pad brightens as structure (σδ) grows; more halos → more bass.
 */
export function musicPlan(s: MusicState): MusicPlan {
  const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
  const bpm = Math.round(clamp(60 + 18 * Math.log2(1 + s.hubble), 60, 132));
  const scale = s.accel ? SCALES.minor : SCALES.major;
  const root = 50 + Math.round(clamp(Math.log2(1 / s.a), 0, 5)) ; // earlier = higher root, D3..G3
  const noteProb = clamp(0.15 + 3 * s.growth, 0.12, 0.9);
  const octaves = clamp(1 + Math.round(s.sigma * 1.5), 1, 3);
  return { bpm, scale, root, noteProb, octaves, padLevel: clamp(0.25 + 0.5 * Math.tanh(s.sigma), 0.2, 0.75), bassLevel: clamp(0.2 + 0.08 * Math.sqrt(s.halos), 0.2, 0.8) };
}

/** Pick a note (MIDI) for step i from the plan with a deterministic random number r in [0,1). */
export function pickNote(plan: MusicPlan, r: number): number {
  const n = plan.scale.length * plan.octaves;
  const k = Math.floor(r * n);
  return plan.root + 12 + 12 * Math.floor(k / plan.scale.length) + plan.scale[k % plan.scale.length];
}

// ------------------------------------------------------------------ GIF encoder
/** 6×6×6 colour cube + 40 greys = 256-entry palette. */
export function webPalette(): Uint8Array {
  const p = new Uint8Array(256 * 3);
  let i = 0;
  for (let r = 0; r < 6; r++) for (let g = 0; g < 6; g++) for (let b = 0; b < 6; b++) { p[i++] = r * 51; p[i++] = g * 51; p[i++] = b * 51; }
  for (let k = 0; k < 40; k++) { const v = Math.round((k + 1) * 255 / 41); p[i++] = v; p[i++] = v; p[i++] = v; }
  return p;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Map RGBA pixels to palette indices with 4×4 ordered dithering. */
export function quantize(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = 4 * i;
    const d = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 51;
    const r = rgba[o], g = rgba[o + 1], b = rgba[o + 2];
    const q = (v: number) => Math.max(0, Math.min(5, Math.round((v + d) / 51)));
    // near-grey pixels → grey ramp for smoother dark skies
    if (Math.abs(r - g) < 10 && Math.abs(g - b) < 10) {
      const v = (r + g + b) / 3 + d * 0.15;
      const k = Math.round((v * 41) / 255) - 1;
      out[i] = k < 0 ? 0 : k >= 40 ? 215 : 216 + k;
    } else out[i] = q(r) * 36 + q(g) * 6 + q(b);
  }
  return out;
}

/** GIF LZW compression of palette indices (minimum code size 8). Returns raw code stream bytes (unchunked). */
export function lzw(indices: Uint8Array, minCode = 8): Uint8Array {
  const clear = 1 << minCode, eoi = clear + 1;
  const out: number[] = [];
  let cur = 0, nbits = 0;
  let size = minCode + 1;
  const emit = (code: number) => { cur |= code << nbits; nbits += size; while (nbits >= 8) { out.push(cur & 255); cur >>>= 8; nbits -= 8; } };
  let dict = new Map<number, number>();
  let next = eoi + 1;
  emit(clear);
  let prefix = indices.length ? indices[0] : 0;
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const hit = dict.get(key);
    if (hit !== undefined) { prefix = hit; continue; }
    emit(prefix);
    if (next < 4096) {
      dict.set(key, next++);
      if (next > (1 << size) && size < 12) size++;
    } else { emit(clear); dict = new Map(); next = eoi + 1; size = minCode + 1; }
    prefix = k;
  }
  if (indices.length) emit(prefix);
  emit(eoi);
  if (nbits > 0) out.push(cur & 255);
  return Uint8Array.from(out);
}

/** Reference GIF LZW decoder (used by the tests to check the encoder). */
export function unlzw(data: Uint8Array, minCode = 8): number[] {
  const clear = 1 << minCode, eoi = clear + 1;
  let size = minCode + 1, pos = 0;
  const read = () => { let v = 0; for (let b = 0; b < size; b++, pos++) v |= ((data[pos >> 3] >> (pos & 7)) & 1) << b; return v; };
  let dict: number[][] = [];
  const reset = () => { dict = Array.from({ length: eoi + 1 }, (_, i) => [i]); size = minCode + 1; };
  reset();
  const out: number[] = [];
  let prev: number[] | null = null;
  while (pos < data.length * 8) {
    const c = read();
    if (c === clear) { reset(); prev = null; continue; }
    if (c === eoi) break;
    let e: number[];
    if (c < dict.length) e = dict[c];
    else if (prev) e = [...prev, prev[0]];
    else throw new Error('bad code');
    out.push(...e);
    if (prev) { dict.push([...prev, e[0]]); if (dict.length >= (1 << size) && size < 12) size++; }
    prev = e;
  }
  return out;
}

export interface GifFrame { rgba: Uint8ClampedArray | Uint8Array; delayCs: number }
/** Encode an animated GIF (global 256-colour palette, loops for ever). */
export function encodeGif(frames: GifFrame[], w: number, h: number): Uint8Array {
  const bytes: number[] = [];
  const push = (...b: number[]) => bytes.push(...b);
  const word = (v: number) => push(v & 255, (v >> 8) & 255);
  push(...'GIF89a'.split('').map((c) => c.charCodeAt(0)));
  word(w); word(h);
  push(0xf7, 0, 0); // global colour table, 8 bits, 256 entries
  push(...webPalette());
  push(0x21, 0xff, 11, ...'NETSCAPE2.0'.split('').map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0); // loop for ever
  for (const f of frames) {
    push(0x21, 0xf9, 4, 0x04, f.delayCs & 255, (f.delayCs >> 8) & 255, 0, 0); // graphic control
    push(0x2c); word(0); word(0); word(w); word(h); push(0);
    push(8);
    const data = lzw(quantize(f.rgba, w, h));
    for (let i = 0; i < data.length; i += 255) { const n = Math.min(255, data.length - i); push(n); for (let k = 0; k < n; k++) bytes.push(data[i + k]); }
    push(0);
  }
  push(0x3b);
  return Uint8Array.from(bytes);
}
