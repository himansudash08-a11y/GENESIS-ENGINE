/**
 * Powers-of-Ten scale ladder. REAL sizes (rounded); the simulation box is 100 Mpc/h comoving.
 */
export const MPC_M = 3.0857e22, LY_M = 9.4607e15;

export interface Rung { id: string; name: string; sizeMpc: number; note: string; inSim: boolean }
export const LADDER: Rung[] = [
  { id: 'observable', name: 'Observable universe', sizeMpc: 28500, note: 'Diameter ≈ 93 billion light-years (comoving).', inSim: false },
  { id: 'box', name: 'This simulation box', sizeMpc: 148, note: '100 Mpc/h ≈ 148 Mpc ≈ 480 million light-years across (for h = 0.677).', inSim: true },
  { id: 'web', name: 'Cosmic-web filament / void', sizeMpc: 30, note: 'Voids span tens of Mpc; filaments link clusters.', inSim: true },
  { id: 'cluster', name: 'Galaxy cluster', sizeMpc: 4, note: 'A rich cluster (like Coma) is a few Mpc across and holds thousands of galaxies.', inSim: true },
  { id: 'group', name: 'Galaxy group (Local Group)', sizeMpc: 3, note: 'The Local Group: Milky Way, Andromeda and ~80 small galaxies.', inSim: true },
  { id: 'resolution', name: 'Simulation force resolution', sizeMpc: 2.3, note: 'Below about 1.5 Mpc/h this simulation cannot resolve structure.', inSim: true },
  { id: 'halo', name: 'Milky Way dark-matter halo', sizeMpc: 0.4, note: 'Virial diameter ≈ 400 kpc. Below the resolution here.', inSim: false },
  { id: 'galaxy', name: 'Milky Way disk', sizeMpc: 0.03, note: 'Stellar disk ≈ 30 kpc ≈ 100,000 light-years across.', inSim: false },
];

/** Visible width (in the units of the scene) at the camera's target distance for vertical FOV (deg) and aspect. */
export const visibleWidth = (distance: number, fovDeg: number, aspect: number) => 2 * distance * Math.tan((fovDeg * Math.PI) / 360) * aspect;
/** Camera distance needed to frame a width W. */
export const distanceFor = (W: number, fovDeg: number, aspect: number) => W / (2 * Math.tan((fovDeg * Math.PI) / 360) * aspect);

/** Scene units are Mpc/h. */
export const sceneToMpc = (u: number, h: number) => u / h;
export const mpcToLy = (mpc: number) => (mpc * MPC_M) / LY_M;

export function formatLength(mpc: number): string {
  const ly = mpcToLy(mpc);
  const f = (x: number) => (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toPrecision(2));
  const lyS = ly >= 1e9 ? `${f(ly / 1e9)} billion ly` : ly >= 1e6 ? `${f(ly / 1e6)} million ly` : ly >= 1e3 ? `${f(ly / 1e3)} thousand ly` : `${f(ly)} ly`;
  const mS = mpc >= 1 ? `${f(mpc)} Mpc` : `${f(mpc * 1000)} kpc`;
  return `${mS} · ${lyS}`;
}

/** The rung closest (in log) to a width. */
export function nearestRung(mpc: number): Rung {
  return LADDER.reduce((b, r) => (Math.abs(Math.log(r.sizeMpc / mpc)) < Math.abs(Math.log(b.sizeMpc / mpc)) ? r : b));
}
