import type { SimParams } from './physics/params';
import type { Halo } from './physics/halos';

export interface HaloInfo extends Halo { mass: number }

export type ToWorker =
  | { type: 'init'; params: SimParams }
  | { type: 'step'; dlna: number; count: number; aMax: number }
  | { type: 'return'; pos: Float32Array; dens: Float32Array }
  | { type: 'setParams'; params: Partial<SimParams> }
  | { type: 'darkEnergy'; amount: number }
  | { type: 'blackHole'; x: number; y: number; z: number; mass: number }
  | { type: 'halos' }
  | { type: 'collide' }
  | { type: 'rotcurve'; id: number; cx: number; cy: number; cz: number; rmax: number };

export type FromWorker =
  | { type: 'ready'; n: number; ms: number }
  | { type: 'state'; pos: Float32Array; dens: Float32Array; a: number; sigma: number; steps: number; bodies: number[][]; E: number; deltaOL: number; Ok: number }
  | { type: 'timing'; ms: number }
  | { type: 'halos'; halos: HaloInfo[]; a: number }
  | { type: 'rotcurve'; id: number; r: number[]; v: number[] }
  | { type: 'notice'; text: string }
  | { type: 'halt' }
  | { type: 'progress'; stage: string; frac: number; n: number };
