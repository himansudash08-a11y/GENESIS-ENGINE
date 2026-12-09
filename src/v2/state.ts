/** Pure state helpers for Phase 2: undo/redo, save slots, JSON validation, timeline axis, camera spline. */
import { SimParams, paramsFromHash, paramsToHash, DEFAULT_PARAMS } from '../physics/params';
import { SIM_A_MIN, SIM_A_MAX } from './science/epochs';

// ------------------------------------------------------------------ undo / redo
export interface Change { kind: 'live' | 'rebuild'; before: Partial<SimParams>; after: Partial<SimParams>; t: number }

export class UndoStack {
  private past: Change[] = [];
  private future: Change[] = [];
  constructor(private limit = 100, private mergeMs = 800) {}
  /** Record a change; consecutive live changes of the same keys within mergeMs are merged (one slider drag = one undo). */
  push(c: Change) {
    const last = this.past[this.past.length - 1];
    const sameKeys = (a: object, b: object) => Object.keys(a).sort().join() === Object.keys(b).sort().join();
    if (last && c.kind === 'live' && last.kind === 'live' && c.t - last.t < this.mergeMs && sameKeys(last.after, c.after)) {
      last.after = c.after; last.t = c.t;
    } else {
      this.past.push(c);
      if (this.past.length > this.limit) this.past.shift();
    }
    this.future = [];
  }
  undo(): Change | null { const c = this.past.pop(); if (c) this.future.push(c); return c ?? null; }
  redo(): Change | null { const c = this.future.pop(); if (c) this.past.push(c); return c ?? null; }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  get size() { return this.past.length; }
}

/** Subset of `from` restricted to the keys of `keys`. */
export function pick(from: SimParams, keys: Partial<SimParams>): Partial<SimParams> {
  const o: Partial<SimParams> = {};
  for (const k of Object.keys(keys) as (keyof SimParams)[]) (o as any)[k] = from[k];
  return o;
}

// ------------------------------------------------------------------ params sanitising (shared with save slots + scenarios)
/** Accept any object, return valid SimParams (unknown keys dropped, ranges clamped by the same parser the URL uses). */
export function sanitizeParams(obj: unknown): SimParams {
  const merged: SimParams = { ...DEFAULT_PARAMS };
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (!(k in DEFAULT_PARAMS) && k !== 'w') continue;
      if (k === 'seed' && typeof v === 'string') merged.seed = v;
      else if (k === 'dm' && (v === 'cdm' || v === 'wdm' || v === 'mond')) merged.dm = v;
      else if (typeof v === 'number' && Number.isFinite(v)) (merged as any)[k] = v;
    }
  }
  const p = paramsFromHash(paramsToHash(merged));
  // physically sensible guards (the sliders' own ranges)
  p.Om = clamp(p.Om, 0.01, 3); p.Ob = clamp(p.Ob, 0.001, p.Om); p.OL = clamp(p.OL, -2, 5); p.H0 = clamp(p.H0, 30, 120);
  p.sigma8 = clamp(p.sigma8, 0.05, 3); p.ns = clamp(p.ns, 0.7, 1.3); p.wdmKeV = clamp(p.wdmKeV, 0.01, 50); p.mondA0 = clamp(p.mondA0, 1e-6, 100);
  return p;
}
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

// ------------------------------------------------------------------ save slots
export interface CameraState { pos: [number, number, number]; target: [number, number, number]; fov: number }
export interface SaveSlot { v: 1; kind: 'genesis-save'; name: string; created: string; params: SimParams; a: number; camera?: CameraState; note?: string }

export function makeSlot(name: string, params: SimParams, a: number, camera?: CameraState, now = new Date()): SaveSlot {
  return { v: 1, kind: 'genesis-save', name: name.slice(0, 60) || 'Untitled universe', created: now.toISOString(), params: { ...params, grid: undefined } as SimParams, a, camera };
}

/** Parse a save file (single slot or {slots:[…]}). Throws a friendly Error on invalid input. */
export function parseSaves(json: string): SaveSlot[] {
  let o: any;
  try { o = JSON.parse(json); } catch { throw new Error('This file is not valid JSON.'); }
  const arr: any[] = Array.isArray(o) ? o : Array.isArray(o?.slots) ? o.slots : [o];
  const out: SaveSlot[] = [];
  for (const s of arr) {
    if (!s || typeof s !== 'object' || !s.params) continue;
    const a = typeof s.a === 'number' && Number.isFinite(s.a) ? clamp(s.a, SIM_A_MIN, SIM_A_MAX) : SIM_A_MIN;
    const cam = s.camera && Array.isArray(s.camera.pos) && Array.isArray(s.camera.target) && s.camera.pos.length === 3 ? { pos: s.camera.pos.map(Number) as any, target: s.camera.target.map(Number) as any, fov: clamp(Number(s.camera.fov) || 55, 10, 120) } : undefined;
    out.push({ v: 1, kind: 'genesis-save', name: String(s.name ?? 'Imported universe').slice(0, 60), created: String(s.created ?? new Date(0).toISOString()), params: sanitizeParams(s.params), a, camera: cam });
  }
  if (!out.length) throw new Error('No universes found in this file.');
  return out;
}

// ------------------------------------------------------------------ timeline axis
/**
 * Map a scale factor to a 0..1 position on the timeline bar. Out-of-simulation epochs (inflation, first atoms,
 * heat death) get fixed slots at the ends; the simulated range [0.02, 3] is logarithmic in between.
 */
export const TL = { inflation: 0.02, atoms: 0.09, simStart: 0.16, simEnd: 0.9, heat: 0.975 };
export function aToX(a: number): number {
  if (a <= SIM_A_MIN) return TL.simStart;
  if (a >= SIM_A_MAX) return TL.simEnd;
  return TL.simStart + ((Math.log(a) - Math.log(SIM_A_MIN)) / (Math.log(SIM_A_MAX) - Math.log(SIM_A_MIN))) * (TL.simEnd - TL.simStart);
}
export function xToA(x: number): number {
  const f = clamp((x - TL.simStart) / (TL.simEnd - TL.simStart), 0, 1);
  return Math.exp(Math.log(SIM_A_MIN) + f * (Math.log(SIM_A_MAX) - Math.log(SIM_A_MIN)));
}

// ------------------------------------------------------------------ camera spline
export type V3 = [number, number, number];
/** Centripetal-free uniform Catmull–Rom through points p (≥ 2), u in [0,1]. Passes exactly through every waypoint. */
export function catmullRom(p: V3[], u: number): V3 {
  if (p.length === 1) return [...p[0]] as V3;
  const n = p.length - 1;
  const x = clamp(u, 0, 1) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const t = x - i;
  const P0 = p[Math.max(0, i - 1)], P1 = p[i], P2 = p[i + 1], P3 = p[Math.min(n, i + 2)];
  const t2 = t * t, t3 = t2 * t;
  return [0, 1, 2].map((k) => 0.5 * (2 * P1[k] + (-P0[k] + P2[k]) * t + (2 * P0[k] - 5 * P1[k] + 4 * P2[k] - P3[k]) * t2 + (-P0[k] + 3 * P1[k] - 3 * P2[k] + P3[k]) * t3)) as V3;
}
export const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
