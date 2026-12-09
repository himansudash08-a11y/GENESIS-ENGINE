/**
 * Light bending around a non-rotating (Schwarzschild) black hole, in units where r_s = 1.
 * The photon orbit equation u'' + u = (3/2) r_s u² is reproduced exactly by the Cartesian "force"
 *   d²x/dλ² = −(3/2) h² x / |x|⁵,   h = |x × v|,
 * which is what the WebGL ray marcher uses (APPROXIMATION: no frame dragging, no time delay, the disk is
 * geometrically thin and its brightness/colour model is simplified).
 */
export type Vec = [number, number, number];

export interface RayResult { captured: boolean; minR: number; dir: Vec; diskHit: number | null; steps: number }

export const PHOTON_SPHERE = 1.5; // r_s
export const CRITICAL_B = (3 * Math.sqrt(3)) / 2; // 2.598 r_s
export const ISCO = 3; // r_s

/** March one ray from pos with direction dir (need not be normalised). Disk: plane y = 0, r in [rIn, rOut]. */
export function traceRay(pos: Vec, dir: Vec, o: { step?: number; maxSteps?: number; rIn?: number; rOut?: number } = {}): RayResult {
  const dt = o.step ?? 0.02, maxSteps = o.maxSteps ?? 20000, rIn = o.rIn ?? ISCO, rOut = o.rOut ?? 0;
  let [x, y, z] = pos;
  const nrm = Math.hypot(...dir);
  let [vx, vy, vz] = dir.map((d) => d / nrm) as Vec;
  const cx = y * vz - z * vy, cy = z * vx - x * vz, cz = x * vy - y * vx;
  const h2 = cx * cx + cy * cy + cz * cz;
  let minR = Infinity, disk: number | null = null;
  const r0 = Math.hypot(x, y, z);
  for (let i = 0; i < maxSteps; i++) {
    const r2 = x * x + y * y + z * z, r = Math.sqrt(r2);
    minR = Math.min(minR, r);
    if (r < 1) return { captured: true, minR, dir: [vx, vy, vz], diskHit: disk, steps: i };
    if (r > Math.max(r0 * 1.05, 60) && x * vx + y * vy + z * vz > 0) return { captured: false, minR, dir: [vx, vy, vz], diskHit: disk, steps: i };
    // adaptive step: smaller near the hole
    const h = dt * Math.max(0.5, Math.min(r, 20));
    // velocity-Verlet
    const acc = (px: number, py: number, pz: number): Vec => { const rr = Math.hypot(px, py, pz); const k = (-1.5 * h2) / rr ** 5; return [k * px, k * py, k * pz]; };
    const a1 = acc(x, y, z);
    const nx = x + vx * h + 0.5 * a1[0] * h * h, ny = y + vy * h + 0.5 * a1[1] * h * h, nz = z + vz * h + 0.5 * a1[2] * h * h;
    const a2 = acc(nx, ny, nz);
    vx += 0.5 * (a1[0] + a2[0]) * h; vy += 0.5 * (a1[1] + a2[1]) * h; vz += 0.5 * (a1[2] + a2[2]) * h;
    if (rOut > 0 && disk === null && y * ny <= 0 && y !== ny) {
      const f = y / (y - ny), hx = x + (nx - x) * f, hz = z + (nz - z) * f, hr = Math.hypot(hx, hz);
      if (hr >= rIn && hr <= rOut) disk = hr;
    }
    x = nx; y = ny; z = nz;
  }
  return { captured: false, minR, dir: [vx, vy, vz], diskHit: disk, steps: maxSteps };
}

/** Deflection angle (radians) of a ray with impact parameter b (r_s units) passing far from the hole. */
export function deflection(b: number): number {
  const r = traceRay([-200, b, 0], [1, 0, 0], { step: 0.01, maxSteps: 200000 });
  if (r.captured) return NaN;
  return Math.atan2(-r.dir[1], r.dir[0]);
}

/** Weak-field (Einstein) deflection 2 r_s / b, for comparison. */
export const weakDeflection = (b: number) => 2 / b;

/** Thin-disk (Novikov–Thorne-like, Newtonian) temperature profile, normalised to max 1. */
export function diskTemperature(r: number, rIn = ISCO): number {
  if (r < rIn) return 0;
  const T = Math.pow(r, -0.75) * Math.pow(1 - Math.sqrt(rIn / r), 0.25);
  const Tmax = Math.pow((49 / 36) * rIn, -0.75) * Math.pow(1 - Math.sqrt(36 / 49), 0.25); // peak at r = 49/36 rIn
  return T / Tmax;
}
