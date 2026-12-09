import { describe, it, expect } from 'vitest';
import { cicDelta, measurePk, linearPk, sigmaR, fST, massFunctionST, cumulativeCounts, distanceModulus } from '../src/v2/science/spectra';
import { fateOf, closedMatterLifetime, ripTime, ripTimeCaldwell, unbindBeforeRip, turnaroundA, ageAt } from '../src/v2/science/fate';
import { chirpMass, fOfTau, tauOfF, fdot, fISCO, ringdown, waveform } from '../src/v2/science/gw';
import { traceRay, deflection, weakDeflection, CRITICAL_B, diskTemperature } from '../src/v2/science/lensing';
import { msLuminosity, msLifetime, teff, msRadius, fate, hrState, bbColor, spectralClass, sampleIMF } from '../src/v2/science/stars';
import { habitableZone, tEq, radiusFromMass, assess, mainSequenceStar, generateSystem } from '../src/v2/science/planets';
import { Collision } from '../src/v2/science/collision';
import { visibleWidth, distanceFor, nearestRung, formatLength, mpcToLy } from '../src/v2/science/powers';
import { DEFAULT_PARAMS } from '../src/physics/params';
import { RNG } from '../src/physics/rng';

const P = { ...DEFAULT_PARAMS };

describe('spectra', () => {
  it('measurePk recovers the amplitude of a single plane wave', () => {
    const n = 16, A = 0.1, m = 2;
    const d = new Float64Array(n ** 3);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let l = 0; l < n; l++) d[(i * n + j) * n + l] = A * Math.cos((2 * Math.PI * m * i) / n);
    const r = measurePk(d, n, 100, 0, 8);
    // total variance = Σ P(k) / V = A²/2 → the two modes ±k each carry P = V A²/4 (before CIC deconvolution, which only boosts it)
    const peak = Math.max(...r.P);
    const k = r.k[r.P.indexOf(peak)];
    expect(k).toBeGreaterThan(0.8 * (2 * Math.PI * m) / 100);
    expect(k).toBeLessThan(1.25 * (2 * Math.PI * m) / 100);
    // Parseval: Σ P·modes / V = variance = A²/2 (CIC deconvolution boosts it by exactly 1/sinc⁴(πm/n))
    const variance = r.P.reduce((acc, Pk, i) => acc + Pk * r.modes[i], 0) / 1e6;
    const sinc = Math.sin((Math.PI * m) / n) / ((Math.PI * m) / n);
    expect(variance / (A * A / 2)).toBeCloseTo(1 / sinc ** 4, 6);
  });
  it('cicDelta of a uniform lattice is ~0', () => {
    const n = 8, pos: number[] = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let l = 0; l < n; l++) pos.push((i + 0.5) / n, (j + 0.5) / n, (l + 0.5) / n);
    const d = cicDelta(pos, n);
    expect(Math.max(...d.map(Math.abs))).toBeLessThan(1e-9);
  });
  it('σ(8 Mpc/h) equals σ8 by construction and σ(R) decreases with R', () => {
    expect(sigmaR(8, P)).toBeCloseTo(P.sigma8, 2);
    expect(sigmaR(4, P)).toBeGreaterThan(sigmaR(16, P));
    expect(linearPk(0.1, P, 0.5)).toBeLessThan(linearPk(0.1, P, 1));
  });
  it('Sheth–Tormen multiplicity integrates to ~1 and gives a sensible cluster abundance', () => {
    let s = 0; const dn = 0.001;
    for (let nu = dn / 2; nu < 12; nu += dn) s += fST(nu) * dn;
    expect(s).toBeGreaterThan(0.95); expect(s).toBeLessThan(1.05);
    const [n13, n14] = massFunctionST([1e13, 1e14], P);
    expect(n13).toBeGreaterThan(n14);
    expect(n14).toBeGreaterThan(5e-6); expect(n14).toBeLessThan(2e-4); // known order of magnitude, (h/Mpc)³
    expect(cumulativeCounts([1e13, 5e13, 2e14], [1e13, 1e14], 100)).toEqual([3e-6, 1e-6]);
  });
  it('distance modulus of 10 pc is 0 and of 1 Mpc is 25', () => {
    expect(distanceModulus(1e-5)).toBeCloseTo(0, 9);
    expect(distanceModulus(1)).toBeCloseTo(25, 9);
  });
});

describe('dark-energy fate', () => {
  it('closed matter-only universe crunches at the exact time π Ωm/(Ωm−1)^{3/2}', () => {
    const f = fateOf({ Om: 2, OL: 0, w: -1 });
    expect(f.fate).toBe('big-crunch');
    expect(f.aMax!).toBeCloseTo(2, 4);
    expect(f.age + f.tEnd!).toBeCloseTo(closedMatterLifetime(2), 2);
  });
  it('Planck ΛCDM: heat death, age ≈ 0.95/H0 (13.8 Gyr)', () => {
    const f = fateOf({ Om: 0.315, OL: 0.685, w: -1 });
    expect(f.fate).toBe('heat-death');
    expect(f.age * 977.8 / 67.4).toBeGreaterThan(13.6); expect(f.age * 977.8 / 67.4).toBeLessThan(14.0);
    expect(turnaroundA({ Om: 0.315, OL: 0.685, w: -1 })).toBeNull();
  });
  it('phantom energy rips; numeric rip time agrees with Caldwell et al. within 15%', () => {
    const p = { Om: 0.3, OL: 0.7, w: -1.5 };
    expect(fateOf(p).fate).toBe('big-rip');
    const tr = ripTime(p)!;
    expect(Math.abs(tr / ripTimeCaldwell(-1.5, 0.3) - 1)).toBeLessThan(0.15);
    expect(tr * 977.8 / 70).toBeGreaterThan(15); expect(tr * 977.8 / 70).toBeLessThan(30); // Caldwell: ~22 Gyr
    expect(unbindBeforeRip(200, -1.5)).toBeGreaterThan(50); expect(unbindBeforeRip(200, -1.5)).toBeLessThan(65); // Milky Way ~60 Myr
  });
  it('negative Λ always recollapses', () => {
    expect(fateOf({ Om: 0.31, OL: -0.5, w: -1 }).fate).toBe('big-crunch');
    expect(ageAt(1, { Om: 1, OL: 0, w: -1 })).toBeCloseTo(2 / 3, 3);
  });
});

describe('gravitational waves', () => {
  it('chirp mass of GW150914 (36+29 M☉) ≈ 28', () => {
    expect(chirpMass(36, 29)).toBeGreaterThan(27.5); expect(chirpMass(36, 29)).toBeLessThan(28.6);
  });
  it('f(τ) and τ(f) are inverses and consistent with df/dt', () => {
    const Mc = 28;
    expect(tauOfF(fOfTau(0.2, Mc), Mc)).toBeCloseTo(0.2, 9);
    const f = fOfTau(0.1, Mc), h = 1e-5;
    const num = (fOfTau(0.1 - h, Mc) - fOfTau(0.1 + h, Mc)) / (2 * h);
    expect(num / fdot(f, Mc)).toBeCloseTo(1, 4);
  });
  it('GW150914: ~0.2 s from 35 Hz to ISCO; ISCO ≈ 68 Hz; ringdown ≈ 250 Hz', () => {
    const t = tauOfF(35, chirpMass(36, 29)) - tauOfF(fISCO(65), chirpMass(36, 29));
    expect(t).toBeGreaterThan(0.1); expect(t).toBeLessThan(0.3);
    expect(fISCO(65)).toBeGreaterThan(60); expect(fISCO(65)).toBeLessThan(75);
    const rd = ringdown(36, 29);
    expect(rd.af).toBeGreaterThan(0.6); expect(rd.af).toBeLessThan(0.75); // measured 0.67
    expect(rd.f).toBeGreaterThan(220); expect(rd.f).toBeLessThan(300); // measured ~250 Hz
    const w = waveform(36, 29, 30, 8000);
    expect(w.h.length).toBeGreaterThan(1000);
    expect(Math.max(...w.f.slice(0, 100))).toBeLessThan(Math.max(...w.f));
  });
});

describe('Schwarzschild lensing', () => {
  it('rays just inside the critical impact parameter are captured, just outside escape', () => {
    expect(traceRay([-50, CRITICAL_B * 0.97, 0], [1, 0, 0], { step: 0.005, maxSteps: 400000 }).captured).toBe(true);
    expect(traceRay([-50, CRITICAL_B * 1.03, 0], [1, 0, 0], { step: 0.005, maxSteps: 400000 }).captured).toBe(false);
  });
  it('weak-field deflection approaches 2 r_s / b', () => {
    const b = 100;
    expect(deflection(b) / weakDeflection(b)).toBeGreaterThan(0.95);
    expect(deflection(b) / weakDeflection(b)).toBeLessThan(1.1);
    expect(deflection(10)).toBeGreaterThan(weakDeflection(10)); // strong field bends more
  });
  it('disk temperature peaks near 1.36 r_in and vanishes inside the ISCO', () => {
    expect(diskTemperature(2)).toBe(0);
    expect(diskTemperature((49 / 36) * 3)).toBeCloseTo(1, 6);
    expect(diskTemperature(10)).toBeLessThan(1);
  });
});

describe('stars', () => {
  it('the Sun comes out as the Sun', () => {
    expect(msLuminosity(1)).toBe(1); expect(msRadius(1)).toBe(1);
    expect(teff(1, 1)).toBe(5772); expect(msLifetime(1)).toBe(10);
    expect(spectralClass(5772)).toBe('G');
    expect(fate(1).remnant).toBe('white dwarf');
    expect(fate(15).remnant).toBe('neutron star'); expect(fate(40).remnant).toBe('black hole'); expect(fate(0.05).remnant).toMatch(/brown/);
  });
  it('massive stars die young, red dwarfs outlive the universe', () => {
    expect(msLifetime(20)).toBeLessThan(0.02);
    expect(msLifetime(0.2)).toBeGreaterThan(100);
    expect(hrState(1, 4.6).phase).toBe('ms');
    expect(hrState(5, 1).phase).toBe('wd');
    expect(hrState(20, 1).phase).toBe('ns');
  });
  it('blackbody colours: hot = blue-white, cool = red; IMF sample within bounds', () => {
    const [r1, , b1] = bbColor(3000), [r2, , b2] = bbColor(20000);
    expect(r1).toBeGreaterThan(b1); expect(b2).toBeGreaterThan(r2 - 60);
    const rng = new RNG('imf');
    let low = 0;
    for (let i = 0; i < 2000; i++) { const m = sampleIMF(rng); expect(m).toBeGreaterThanOrEqual(0.1); expect(m).toBeLessThanOrEqual(60); if (m < 1) low++; }
    expect(low / 2000).toBeGreaterThan(0.75); // Salpeter: most stars are small
  });
});

describe('planets', () => {
  it('Kopparapu HZ for the Sun ≈ 0.95–1.67 AU (conservative)', () => {
    const hz = habitableZone(1, 5780);
    expect(hz.consIn).toBeGreaterThan(0.93); expect(hz.consIn).toBeLessThan(0.97);
    expect(hz.consOut).toBeGreaterThan(1.65); expect(hz.consOut).toBeLessThan(1.70);
    expect(hz.optIn).toBeLessThan(hz.consIn); expect(hz.optOut).toBeGreaterThan(hz.consOut);
  });
  it('Earth is potentially habitable, Venus/Neptune-likes are not', () => {
    const sun = mainSequenceStar(1);
    expect(tEq(1, 1)).toBeGreaterThan(250); expect(tEq(1, 1)).toBeLessThan(260);
    expect(radiusFromMass(1)).toBeCloseTo(1, 6);
    expect(assess(sun, 1, 1).verdict).toBe('potentially habitable');
    expect(assess(sun, 0.72, 0.815).verdict).toBe('not habitable');
    expect(assess(sun, 1, 17).verdict).toBe('not habitable');
    expect(assess(mainSequenceStar(0.3), 0.1, 1).verdict).not.toBe('potentially habitable');
    expect(generateSystem(sun, 'x').length).toBeGreaterThan(0);
    expect(generateSystem(sun, 'x')).toEqual(generateSystem(sun, 'x'));
  });
});

describe('galaxy collision', () => {
  it('conserves the cores\' energy and keeps an isolated disk intact', () => {
    const c = new Collision({ massRatio: 1, inclinationDeg: 30, pericenter: 1.5, nPerDisk: 200, seed: 's' });
    const E0 = c.coreEnergy();
    for (let i = 0; i < 400; i++) c.step(0.01);
    expect(Math.abs(c.coreEnergy() / E0 - 1)).toBeLessThan(0.02);
    expect(c.tidalFraction()).toBeLessThan(0.05); // not yet interacting: disks are stable
    for (let i = 0; i < 2000; i++) c.step(0.01);
    expect(c.tidalFraction()).toBeGreaterThan(0.05); // after the passage: tails
  });
});

describe('powers of ten', () => {
  it('visible width and distance are inverses; ladder lookup and formatting', () => {
    expect(visibleWidth(distanceFor(50, 55, 1.6), 55, 1.6)).toBeCloseTo(50, 9);
    expect(nearestRung(150).id).toBe('box');
    expect(nearestRung(0.03).id).toBe('galaxy');
    expect(mpcToLy(1)).toBeGreaterThan(3.2e6); expect(mpcToLy(1)).toBeLessThan(3.3e6);
    expect(formatLength(0.03)).toMatch(/kpc/);
  });
});
