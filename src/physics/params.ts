/** Shared simulation parameters (serialisable; also stored in the URL hash). */
export type DMModel = 'cdm' | 'wdm' | 'mond';

export interface SimParams {
  seed: string;
  H0: number; // km/s/Mpc
  Om: number; // total matter density (ignored by 'mond' which uses Ob only)
  Ob: number; // baryons
  OL: number; // dark energy
  sigma8: number; // fluctuation amplitude at z=0 (linear, 8 Mpc/h top hat)
  ns: number; // spectral index
  dm: DMModel;
  wdmKeV: number; // warm dark matter particle mass (thermal relic, keV)
  mondA0: number; // MOND acceleration scale in units of 1.2e-10 m/s^2
  nPart: number; // particles per side (nPart^3 particles)
  aStart: number;
  /** v2: PM mesh cells per side (default GRID = 64; ?test=1 uses 16). Not stored in the URL hash. */
  grid?: number;
  /** v2: dark-energy equation of state w (default −1 = cosmological constant). Written to the hash only when ≠ −1. */
  w?: number;
}

export const BOX_MPC_H = 100; // comoving box side, Mpc/h
export const GRID = 64; // PM mesh cells per side

export const DEFAULT_PARAMS: SimParams = {
  seed: 'genesis',
  H0: 67.7,
  Om: 0.31,
  Ob: 0.049,
  OL: 0.69,
  sigma8: 0.81,
  ns: 0.965,
  dm: 'cdm',
  wdmKeV: 0.3,
  mondA0: 1,
  nPart: 60,
  aStart: 0.02,
};

/** The matter density that actually gravitates in the simulation for a given model. */
export function effectiveOm(p: SimParams): number {
  return p.dm === 'mond' ? p.Ob : p.Om;
}

const KEYS: (keyof SimParams)[] = ['seed', 'H0', 'Om', 'Ob', 'OL', 'sigma8', 'ns', 'dm', 'wdmKeV', 'mondA0', 'nPart'];

export function paramsToHash(p: SimParams): string {
  const q = new URLSearchParams();
  for (const k of KEYS) q.set(k, String(p[k]));
  if (p.w !== undefined && p.w !== -1) q.set('w', String(p.w)); // v2, additive: old hashes are unchanged
  return '#' + q.toString();
}

export function paramsFromHash(hash: string): SimParams {
  const p: SimParams = { ...DEFAULT_PARAMS };
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  for (const k of KEYS) {
    const v = q.get(k);
    if (v === null) continue;
    if (k === 'seed') p.seed = v.slice(0, 64);
    else if (k === 'dm') { if (v === 'cdm' || v === 'wdm' || v === 'mond') p.dm = v; }
    else {
      const n = Number(v);
      if (Number.isFinite(n)) (p as any)[k] = n;
    }
  }
  const w = q.get('w');
  if (w !== null && Number.isFinite(Number(w))) p.w = Math.max(-3, Math.min(0, Number(w)));
  p.nPart = Math.max(16, Math.min(80, Math.round(p.nPart)));
  return p;
}
