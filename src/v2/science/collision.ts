/**
 * Restricted N-body galaxy collision in the spirit of Toomre & Toomre (1972).
 * APPROXIMATION: each galaxy is a softened point mass (Plummer) carrying a disk of massless test stars; the two
 * cores feel each other, the stars feel both cores but not each other. No dark-matter halo dynamics, gas or
 * dynamical friction, so the cores do not merge as quickly as real galaxies do. Units: G = 1, length = disk radius.
 */
import { RNG } from '../../physics/rng';

export interface CollisionSetup { massRatio: number; inclinationDeg: number; pericenter: number; nPerDisk: number; seed: string | number; retrograde?: boolean }

export class Collision {
  /** cores: [x,y,z,vx,vy,vz,m] */
  cores: number[][] = [];
  /** stars: x,y,z,vx,vy,vz packed; owner 0/1 */
  s: Float64Array;
  owner: Uint8Array;
  n: number;
  t = 0;
  eps = 0.15;
  constructor(public o: CollisionSetup) {
    const rng = new RNG(o.seed);
    const m1 = 1, m2 = o.massRatio;
    // parabolic encounter: start well apart, pericenter q
    const M = m1 + m2, r0 = 8, q = o.pericenter;
    // parabolic orbit in the x–y plane: v² = 2GM/r, angular momentum L = sqrt(2GMq)
    const v = Math.sqrt((2 * M) / r0), L = Math.sqrt(2 * M * q);
    const vt = L / r0, vr = -Math.sqrt(Math.max(0, v * v - vt * vt));
    // relative position/velocity of galaxy 2 w.r.t. 1
    const rel = [r0, 0, 0], relv = [vr, vt, 0];
    const f1 = m2 / M, f2 = m1 / M;
    this.cores = [
      [-f1 * rel[0], -f1 * rel[1], 0, -f1 * relv[0], -f1 * relv[1], 0, m1],
      [f2 * rel[0], f2 * rel[1], 0, f2 * relv[0], f2 * relv[1], 0, m2],
    ];
    this.n = 2 * o.nPerDisk;
    this.s = new Float64Array(this.n * 6);
    this.owner = new Uint8Array(this.n);
    const inc = (o.inclinationDeg * Math.PI) / 180;
    for (let g = 0; g < 2; g++) {
      const c = this.cores[g], m = c[6], scale = Math.sqrt(m); // bigger galaxies have bigger disks (r ∝ M^{1/2})
      for (let i = 0; i < o.nPerDisk; i++) {
        const idx = g * o.nPerDisk + i;
        const r = scale * (0.2 + 0.8 * Math.sqrt(rng.next())), th = rng.next() * 2 * Math.PI;
        const vc = Math.sqrt((m * r * r) / Math.pow(r * r + this.eps * this.eps, 1.5)) * (g === 1 && o.retrograde ? -1 : 1);
        let x = r * Math.cos(th), y = r * Math.sin(th), z = 0.02 * rng.gauss();
        let vx = -vc * Math.sin(th), vy = vc * Math.cos(th), vz = 0;
        if (g === 1) { // tilt disk 2 about the x-axis
          const y2 = y * Math.cos(inc) - z * Math.sin(inc), z2 = y * Math.sin(inc) + z * Math.cos(inc);
          const vy2 = vy * Math.cos(inc) - vz * Math.sin(inc), vz2 = vy * Math.sin(inc) + vz * Math.cos(inc);
          y = y2; z = z2; vy = vy2; vz = vz2;
        }
        this.s.set([c[0] + x, c[1] + y, c[2] + z, c[3] + vx, c[4] + vy, c[5] + vz], idx * 6);
        this.owner[idx] = g;
      }
    }
  }
  private accAt(x: number, y: number, z: number, out: number[], skip = -1) {
    out[0] = out[1] = out[2] = 0;
    for (let g = 0; g < 2; g++) {
      if (g === skip) continue;
      const c = this.cores[g];
      const dx = c[0] - x, dy = c[1] - y, dz = c[2] - z;
      const r2 = dx * dx + dy * dy + dz * dz + this.eps * this.eps, k = c[6] / (r2 * Math.sqrt(r2));
      out[0] += k * dx; out[1] += k * dy; out[2] += k * dz;
    }
  }
  /** Kick–drift–kick leapfrog step. */
  step(dt: number) {
    const a: number[] = [0, 0, 0];
    const kick = (h: number) => {
      for (let g = 0; g < 2; g++) { const c = this.cores[g]; this.accAt(c[0], c[1], c[2], a, g); c[3] += a[0] * h; c[4] += a[1] * h; c[5] += a[2] * h; }
      for (let i = 0; i < this.n; i++) { const p = 6 * i; this.accAt(this.s[p], this.s[p + 1], this.s[p + 2], a); this.s[p + 3] += a[0] * h; this.s[p + 4] += a[1] * h; this.s[p + 5] += a[2] * h; }
    };
    kick(dt / 2);
    for (const c of this.cores) { c[0] += c[3] * dt; c[1] += c[4] * dt; c[2] += c[5] * dt; }
    for (let i = 0; i < this.n; i++) { const p = 6 * i; this.s[p] += this.s[p + 3] * dt; this.s[p + 1] += this.s[p + 4] * dt; this.s[p + 2] += this.s[p + 5] * dt; }
    kick(dt / 2);
    this.t += dt;
  }
  /** Total energy of the two cores (stars are massless). */
  coreEnergy(): number {
    const [a, b] = this.cores;
    const ke = 0.5 * a[6] * (a[3] ** 2 + a[4] ** 2 + a[5] ** 2) + 0.5 * b[6] * (b[3] ** 2 + b[4] ** 2 + b[5] ** 2);
    const r = Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 + this.eps * this.eps);
    return ke - (a[6] * b[6]) / r;
  }
  /** Fraction of stars farther than `factor` × disk radius from both cores (tidal tails and bridges). */
  tidalFraction(factor = 2): number {
    let k = 0;
    for (let i = 0; i < this.n; i++) {
      const p = 6 * i;
      const far = this.cores.every((c) => Math.hypot(this.s[p] - c[0], this.s[p + 1] - c[1], this.s[p + 2] - c[2]) > factor * Math.sqrt(c[6]));
      if (far) k++;
    }
    return k / this.n;
  }
}
