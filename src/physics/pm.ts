/**
 * Particle-mesh N-body in comoving coordinates, time variable a, H0 = 1, box L = 1.
 *   dx/da = p / (a^3 E(a)),   dp/da = -∇φ / (a^2 E(a)),   ∇²φ = 1.5 Ωm δ
 * Kick-drift-kick leapfrog with exactly integrated drift/kick coefficients.
 * Mass assignment: cloud-in-cell (CIC) both ways; gradient: 2-point central difference.
 * With Newtonian gravity this scheme conserves total momentum to round-off (tested).
 * MOND option (toy, labelled): per-cell boost of the Newtonian field by the "RAR" interpolating
 * function ν(y) = 1/(1 - exp(-√y)), y = |g_N|/a0 — not a real field-theory MOND solver.
 */
import { fft3d } from './fft';
import { E, E2, CosmoParams } from './cosmology';
import { GRID, SimParams, effectiveOm } from './params';
import { makeInitialConditions, wrap } from './ic';

export interface Body { x: number; y: number; z: number; px: number; py: number; pz: number; m: number } // m in particle masses

export class PMSim {
  readonly N: number;
  n: number; // number of particles
  pos: Float32Array;
  mom: Float32Array;
  a: number;
  params: SimParams;
  bodies: Body[] = [];
  /** extra dark-energy density added by the "inject dark energy" tool */
  deltaOL = 0;
  /** spatial curvature, fixed when the universe is built; live changes to Ωm/ΩΛ do not change geometry */
  ok0: number;
  rho: Float64Array; // density contrast δ after last force calc
  private re: Float64Array;
  private im: Float64Array;
  private gx: Float64Array;
  private gy: Float64Array;
  private gz: Float64Array;
  private accX: Float32Array;
  private accY: Float32Array;
  private accZ: Float32Array;
  private green: Float64Array;
  private forcesAt = -1;
  sigmaDelta = 0;
  steps = 0;

  constructor(params: SimParams, ic?: { pos: Float32Array; mom: Float32Array; a: number } | null, onProgress?: (stage: string, frac: number) => void) {
    this.N = params.grid ?? GRID;
    this.params = { ...params };
    const init = ic ?? makeInitialConditions(params, onProgress);
    this.pos = init.pos; this.mom = init.mom; this.a = init.a;
    this.n = this.pos.length / 3;
    this.ok0 = 1 - effectiveOm(params) - params.OL;
    const N3 = this.N ** 3;
    this.rho = new Float64Array(N3);
    this.re = new Float64Array(N3); this.im = new Float64Array(N3);
    this.gx = new Float64Array(N3); this.gy = new Float64Array(N3); this.gz = new Float64Array(N3);
    this.accX = new Float32Array(this.n); this.accY = new Float32Array(this.n); this.accZ = new Float32Array(this.n);
    this.green = new Float64Array(N3);
    const N = this.N;
    for (let z = 0; z < N; z++)
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const kx = x <= N / 2 ? x : x - N, ky = y <= N / 2 ? y : y - N, kz = z <= N / 2 ? z : z - N;
          const k2 = (2 * Math.PI) ** 2 * (kx * kx + ky * ky + kz * kz);
          this.green[x + N * (y + N * z)] = k2 === 0 ? 0 : -1 / k2;
        }
  }

  cosmo(): CosmoParams {
    const Om = effectiveOm(this.params);
    return { H0: this.params.H0, Om, OL: this.params.OL + this.deltaOL, Ok: this.ok0, w: this.params.w };
  }

  /** CIC deposit of particles (+ bodies) into rho as density contrast. */
  deposit(): void {
    const N = this.N, rho = this.rho, pos = this.pos;
    rho.fill(0);
    const w0 = (N * N * N) / this.n;
    const dep = (x: number, y: number, z: number, m: number) => {
      const gx = x * N - 0.5, gy = y * N - 0.5, gz = z * N - 0.5;
      const i0 = Math.floor(gx), j0 = Math.floor(gy), k0 = Math.floor(gz);
      const fx = gx - i0, fy = gy - j0, fz = gz - k0;
      const i1 = (i0 + 1) % N, j1 = (j0 + 1) % N, k1 = (k0 + 1) % N;
      const ii = (i0 + N) % N, jj = (j0 + N) % N, kk = (k0 + N) % N;
      const tx = 1 - fx, ty = 1 - fy, tz = 1 - fz;
      const a = N * (jj + N * kk), b = N * (j1 + N * kk), c = N * (jj + N * k1), d = N * (j1 + N * k1);
      rho[ii + a] += m * tx * ty * tz; rho[i1 + a] += m * fx * ty * tz;
      rho[ii + b] += m * tx * fy * tz; rho[i1 + b] += m * fx * fy * tz;
      rho[ii + c] += m * tx * ty * fz; rho[i1 + c] += m * fx * ty * fz;
      rho[ii + d] += m * tx * fy * fz; rho[i1 + d] += m * fx * fy * fz;
    };
    for (let p = 0; p < this.n; p++) dep(pos[3 * p], pos[3 * p + 1], pos[3 * p + 2], w0);
    for (const b of this.bodies) dep(b.x, b.y, b.z, w0 * b.m);
    let s2 = 0;
    for (let i = 0; i < rho.length; i++) { rho[i] -= 1; s2 += rho[i] * rho[i]; }
    this.sigmaDelta = Math.sqrt(s2 / rho.length);
  }

  /** Solve Poisson and compute grid accelerations g = -∇φ, then interpolate to particles. */
  computeForces(): void {
    const N = this.N, N3 = N * N * N;
    this.deposit();
    const re = this.re, im = this.im;
    re.set(this.rho); im.fill(0);
    fft3d(re, im, N, -1);
    const fac = 1.5 * effectiveOm(this.params);
    for (let i = 0; i < N3; i++) { const g = this.green[i] * fac; re[i] *= g; im[i] *= g; }
    fft3d(re, im, N, 1); // re = φ
    const h2 = N / 2; // 1/(2Δx)
    const gx = this.gx, gy = this.gy, gz = this.gz;
    for (let z = 0; z < N; z++) {
      const zp = ((z + 1) % N) * N * N, zm = ((z - 1 + N) % N) * N * N, zo = z * N * N;
      for (let y = 0; y < N; y++) {
        const yp = ((y + 1) % N) * N, ym = ((y - 1 + N) % N) * N, yo = y * N;
        for (let x = 0; x < N; x++) {
          const xp = (x + 1) % N, xm = (x - 1 + N) % N;
          const i = x + yo + zo;
          gx[i] = -(re[xp + yo + zo] - re[xm + yo + zo]) * h2;
          gy[i] = -(re[x + yp + zo] - re[x + ym + zo]) * h2;
          gz[i] = -(re[x + yo + zp] - re[x + yo + zm]) * h2;
        }
      }
    }
    if (this.params.dm === 'mond') {
      // physical Newtonian acceleration |g|/a^2 in units of H0^2 L (L = 100 Mpc/h)
      const h = this.params.H0 / 100;
      const a0code = (1.2e-10 * this.params.mondA0) / (h * 3.241e-11);
      const inv = 1 / (this.a * this.a * a0code);
      for (let i = 0; i < N3; i++) {
        const g = Math.sqrt(gx[i] * gx[i] + gy[i] * gy[i] + gz[i] * gz[i]);
        const y = g * inv;
        if (y <= 0) continue;
        const nu = 1 / (1 - Math.exp(-Math.sqrt(y)));
        gx[i] *= nu; gy[i] *= nu; gz[i] *= nu;
      }
    }
    const pos = this.pos;
    for (let p = 0; p < this.n; p++) {
      const g = this.interp(pos[3 * p], pos[3 * p + 1], pos[3 * p + 2]);
      this.accX[p] = g[0]; this.accY[p] = g[1]; this.accZ[p] = g[2];
    }
    this.forcesAt = this.a;
  }

  private tmp = [0, 0, 0];
  /** CIC interpolation of the grid acceleration at (x,y,z). */
  interp(x: number, y: number, z: number): number[] {
    const N = this.N;
    const fxg = x * N - 0.5, fyg = y * N - 0.5, fzg = z * N - 0.5;
    const i0 = Math.floor(fxg), j0 = Math.floor(fyg), k0 = Math.floor(fzg);
    const fx = fxg - i0, fy = fyg - j0, fz = fzg - k0;
    const ii = (i0 + N) % N, jj = (j0 + N) % N, kk = (k0 + N) % N;
    const i1 = (i0 + 1) % N, j1 = (j0 + 1) % N, k1 = (k0 + 1) % N;
    const tx = 1 - fx, ty = 1 - fy, tz = 1 - fz;
    const idx = [ii + N * (jj + N * kk), i1 + N * (jj + N * kk), ii + N * (j1 + N * kk), i1 + N * (j1 + N * kk),
      ii + N * (jj + N * k1), i1 + N * (jj + N * k1), ii + N * (j1 + N * k1), i1 + N * (j1 + N * k1)];
    const w = [tx * ty * tz, fx * ty * tz, tx * fy * tz, fx * fy * tz, tx * ty * fz, fx * ty * fz, tx * fy * fz, fx * fy * fz];
    let ax = 0, ay = 0, az = 0;
    for (let c = 0; c < 8; c++) { ax += w[c] * this.gx[idx[c]]; ay += w[c] * this.gy[idx[c]]; az += w[c] * this.gz[idx[c]]; }
    const t = this.tmp; t[0] = ax; t[1] = ay; t[2] = az;
    return t;
  }

  /** δ at a particle position (CIC) — used for colouring. */
  densityAt(x: number, y: number, z: number): number {
    const N = this.N;
    const i = Math.floor(x * N) % N, j = Math.floor(y * N) % N, k = Math.floor(z * N) % N;
    return this.rho[i + N * (j + N * k)];
  }

  /** ∫ f(a) da by Simpson. */
  private integ(a0: number, a1: number, f: (a: number) => number): number {
    const n = 8, h = (a1 - a0) / n;
    let s = f(a0) + f(a1);
    for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a0 + i * h);
    return (s * h) / 3;
  }

  private kick(a0: number, a1: number) {
    const c = this.cosmo();
    const K = this.integ(a0, a1, (a) => 1 / (a * a * E(a, c)));
    const m = this.mom;
    for (let p = 0; p < this.n; p++) {
      m[3 * p] += K * this.accX[p]; m[3 * p + 1] += K * this.accY[p]; m[3 * p + 2] += K * this.accZ[p];
    }
    for (const b of this.bodies) {
      const g = this.interp(b.x, b.y, b.z);
      b.px += K * g[0]; b.py += K * g[1]; b.pz += K * g[2];
    }
  }

  private drift(a0: number, a1: number) {
    const c = this.cosmo();
    const D = this.integ(a0, a1, (a) => 1 / (a * a * a * E(a, c)));
    const x = this.pos, m = this.mom;
    for (let i = 0; i < x.length; i++) x[i] = wrap(x[i] + D * m[i]);
    for (const b of this.bodies) { b.x = wrap(b.x + D * b.px); b.y = wrap(b.y + D * b.py); b.z = wrap(b.z + D * b.pz); }
  }

  /** False if the universe reaches maximum expansion before a·e^dlna (recollapse; the a-based integrator stops there). */
  canStep(dlna: number): boolean {
    const c = this.cosmo(), a1 = this.a * Math.exp(dlna);
    for (let i = 1; i <= 8; i++) if (E2(this.a + ((a1 - this.a) * i) / 8, c) < 1e-3) return false;
    return true;
  }

  /** Advance by Δln a. */
  step(dlna: number): void {
    const a0 = this.a, a1 = a0 * Math.exp(dlna), am = Math.sqrt(a0 * a1);
    if (this.forcesAt !== a0) this.computeForces();
    this.kick(a0, am);
    this.drift(a0, a1);
    this.a = a1;
    this.computeForces();
    this.kick(am, a1);
    this.steps++;
  }

  totalMomentum(): [number, number, number] {
    let x = 0, y = 0, z = 0;
    for (let p = 0; p < this.n; p++) { x += this.mom[3 * p]; y += this.mom[3 * p + 1]; z += this.mom[3 * p + 2]; }
    return [x, y, z];
  }

  /** Invalidate cached forces (after parameter / body changes). */
  dirty() { this.forcesAt = -1; }
}
