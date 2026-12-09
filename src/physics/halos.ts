/**
 * Friends-of-friends halo finder (Davis et al. 1985), linking length b = 0.2 × mean interparticle spacing.
 * Periodic box [0,1)^3. Cell-list + union-find. Groups with >= minMembers particles are halos.
 */
import { BOX_MPC_H } from './params';

export interface Halo {
  id: number;
  n: number; // member particles
  cx: number; cy: number; cz: number; // centre of mass, code units
  vx: number; vy: number; vz: number; // mean momentum
  rms: number; // rms radius, code units (comoving)
  rmax: number;
}

export interface FoFResult { halos: Halo[]; members: Int32Array[]; groupOf: Int32Array }

export function friendsOfFriends(pos: Float32Array, mom: Float32Array | null, b = 0.2, minMembers = 20): FoFResult {
  const n = pos.length / 3;
  const ll = b / Math.cbrt(n);
  const ll2 = ll * ll;
  const M = Math.max(4, Math.min(128, Math.floor(1 / ll)));
  const M3 = M * M * M;
  const cellOf = new Int32Array(n);
  const count = new Int32Array(M3 + 1);
  for (let p = 0; p < n; p++) {
    const i = Math.min(M - 1, Math.floor(pos[3 * p] * M)), j = Math.min(M - 1, Math.floor(pos[3 * p + 1] * M)), k = Math.min(M - 1, Math.floor(pos[3 * p + 2] * M));
    const c = i + M * (j + M * k);
    cellOf[p] = c; count[c + 1]++;
  }
  for (let c = 0; c < M3; c++) count[c + 1] += count[c];
  const start = count.slice();
  const order = new Int32Array(n);
  const fill = count.slice();
  for (let p = 0; p < n; p++) order[fill[cellOf[p]]++] = p;

  const parent = new Int32Array(n);
  for (let p = 0; p < n; p++) parent[p] = p;
  const find = (x: number) => {
    while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  };
  const d = (u: number) => (u > 0.5 ? u - 1 : u < -0.5 ? u + 1 : u);
  for (let k = 0; k < M; k++)
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const c = i + M * (j + M * k);
        const s0 = start[c], e0 = start[c + 1];
        if (s0 === e0) continue;
        // half of the 27 neighbours (13) + self to visit each pair once
        for (let nb = 13; nb < 27; nb++) {
          const di = (nb % 3) - 1, dj = (Math.floor(nb / 3) % 3) - 1, dk = Math.floor(nb / 9) - 1;
          const c2 = ((i + di + M) % M) + M * (((j + dj + M) % M) + M * ((k + dk + M) % M));
          const s1 = start[c2], e1 = start[c2 + 1];
          for (let a = s0; a < e0; a++) {
            const p = order[a];
            const px = pos[3 * p], py = pos[3 * p + 1], pz = pos[3 * p + 2];
            for (let bb = nb === 13 ? a + 1 : s1; bb < e1; bb++) {
              const q = order[bb];
              const dx = d(pos[3 * q] - px), dy = d(pos[3 * q + 1] - py), dz = d(pos[3 * q + 2] - pz);
              if (dx * dx + dy * dy + dz * dz < ll2) {
                const rp = find(p), rq = find(q);
                if (rp !== rq) parent[rp] = rq;
              }
            }
          }
        }
      }
  const size = new Int32Array(n);
  for (let p = 0; p < n; p++) size[find(p)]++;
  const groupOf = new Int32Array(n).fill(-1);
  const roots: number[] = [];
  for (let p = 0; p < n; p++) if (parent[p] === p && size[p] >= minMembers) roots.push(p);
  roots.sort((x, y) => size[y] - size[x]);
  const rootId = new Map<number, number>();
  roots.forEach((r, i) => rootId.set(r, i));
  const members: Int32Array[] = roots.map((r) => new Int32Array(size[r]));
  const fillc = new Int32Array(roots.length);
  for (let p = 0; p < n; p++) {
    const id = rootId.get(find(p));
    if (id === undefined) continue;
    groupOf[p] = id;
    members[id][fillc[id]++] = p;
  }
  const halos: Halo[] = members.map((m, id) => {
    const r0 = m[0];
    const ox = pos[3 * r0], oy = pos[3 * r0 + 1], oz = pos[3 * r0 + 2];
    let sx = 0, sy = 0, sz = 0, vx = 0, vy = 0, vz = 0;
    for (const p of m) {
      sx += d(pos[3 * p] - ox); sy += d(pos[3 * p + 1] - oy); sz += d(pos[3 * p + 2] - oz);
      if (mom) { vx += mom[3 * p]; vy += mom[3 * p + 1]; vz += mom[3 * p + 2]; }
    }
    const k = m.length;
    const cx = wrap1(ox + sx / k), cy = wrap1(oy + sy / k), cz = wrap1(oz + sz / k);
    let r2 = 0, rmax = 0;
    for (const p of m) {
      const dx = d(pos[3 * p] - cx), dy = d(pos[3 * p + 1] - cy), dz = d(pos[3 * p + 2] - cz);
      const rr = dx * dx + dy * dy + dz * dz;
      r2 += rr; if (rr > rmax) rmax = rr;
    }
    return { id, n: k, cx, cy, cz, vx: vx / k, vy: vy / k, vz: vz / k, rms: Math.sqrt(r2 / k), rmax: Math.sqrt(rmax) };
  });
  return { halos, members, groupOf };
}

function wrap1(x: number) { return x - Math.floor(x); }

/** Particle mass in Msun/h for total matter density Om and n particles in the (100 Mpc/h)^3 box. */
export function particleMass(Om: number, n: number): number {
  return (2.775e11 * Om * BOX_MPC_H ** 3) / n;
}

export interface RotationCurve { r: number[]; v: number[]; label: string }

/**
 * Circular velocity v_c(r) = sqrt(G M(<r) / r) from the particles around a halo centre (spherical average).
 * r in physical kpc (a × comoving), v in km/s. Resolution floor: ~1 PM cell (1.56 Mpc/h comoving).
 */
export function rotationCurve(pos: Float32Array, cx: number, cy: number, cz: number, a: number, h: number, mPart: number, rMaxCode: number, bins = 24): RotationCurve {
  const n = pos.length / 3;
  const d = (u: number) => (u > 0.5 ? u - 1 : u < -0.5 ? u + 1 : u);
  const counts = new Float64Array(bins);
  const rmin = 0.25 / 64, rmax = Math.max(rMaxCode * 2, rmin * 4);
  const lr0 = Math.log(rmin), lr1 = Math.log(rmax);
  let inner = 0;
  for (let p = 0; p < n; p++) {
    const dx = d(pos[3 * p] - cx), dy = d(pos[3 * p + 1] - cy), dz = d(pos[3 * p + 2] - cz);
    const r2 = dx * dx + dy * dy + dz * dz;
    if (r2 > rmax * rmax) continue;
    const r = Math.sqrt(r2);
    if (r < rmin) { inner++; continue; }
    const b = Math.min(bins - 1, Math.floor(((Math.log(r) - lr0) / (lr1 - lr0)) * bins));
    counts[b]++;
  }
  const G = 4.30091e-6; // kpc (km/s)^2 / Msun
  const rs: number[] = [], vs: number[] = [];
  let cum = inner;
  for (let b = 0; b < bins; b++) {
    cum += counts[b];
    const rCode = Math.exp(lr0 + ((b + 1) / bins) * (lr1 - lr0));
    const rKpc = (rCode * BOX_MPC_H * 1000 * a) / h;
    const M = (cum * mPart) / h;
    rs.push(rKpc); vs.push(Math.sqrt((G * M) / rKpc));
  }
  return { r: rs, v: vs, label: 'simulated (all matter, spherical average)' };
}
