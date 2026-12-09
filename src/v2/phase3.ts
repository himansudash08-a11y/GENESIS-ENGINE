import { el, button, slider, Panel, lineChart, toast, Series } from '../ui/ui';
import type { V2Ctx } from './index';
import { tag, block, canvas2d } from './ui2';
import { cicDelta, measurePk, linearPk, massFunctionST, cumulativeCounts, distanceModulus } from './science/spectra';
import { fateOf, futureHistory, unbindBeforeRip, FateParams } from './science/fate';
import { LADDER, visibleWidth, distanceFor, formatLength, nearestRung } from './science/powers';
import { scaleFactorHistory, comovingDistanceMpc, hubbleTimeGyr, CosmoParams } from '../physics/cosmology';
import { makeInitialConditions } from '../physics/ic';
import { fft3d } from '../physics/fft';
import { BOX_MPC_H, GRID, SimParams } from '../physics/params';
import { diskV, nfwV } from '../science/galaxy';
import { seekTo } from './seek';
import { sigma8SameEarly } from './content/museum';
import { installPhase3b } from './phase3b';

export function installPhase3(ctx: V2Ctx) {
  graphs(ctx);
  fatePanel(ctx);
  cmbFromBox(ctx);
  powersOfTen(ctx);
  installPhase3b(ctx);
}

const cosmoOf = (p: SimParams, OkFrozen?: number): CosmoParams => ({ H0: p.H0, Om: p.dm === 'mond' ? p.Ob : p.Om, OL: p.OL, w: p.w, ...(OkFrozen !== undefined ? { Ok: OkFrozen } : {}) });
const PLANCK: SimParams = { seed: 'x', H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, sigma8: 0.811, ns: 0.965, dm: 'cdm', wdmKeV: 1, mondA0: 1, nPart: 60, aStart: 0.02 } as SimParams;
const log10 = Math.log10;

/** Read the positions the renderer currently holds (code units, [0,1)). */
export function currentPositions(ctx: V2Ctx): Float32Array | null {
  const pts = ctx.v2.app.view.points;
  return pts ? (pts.geometry.getAttribute('position').array as Float32Array) : null;
}

// ------------------------------------------------------------------ live graphs
function graphs(ctx: V2Ctx) {
  const { v2 } = ctx;
  const { app } = v2;
  const P = new Panel('v2-graphs', 'Live graphs', 'right');
  type Tab = 'pk' | 'at' | 'hubble' | 'rot' | 'hmf';
  let tab: Tab = 'pk';
  const tabs: [Tab, string][] = [['pk', 'Power spectrum'], ['at', 'a(t)'], ['hubble', 'Hubble diagram'], ['rot', 'Rotation curves'], ['hmf', 'Halo mass function']];
  const bar = el('div', { class: 'v2-tabs', role: 'tablist', 'aria-label': 'Graph' });
  const cv = el('canvas', { class: 'chart', style: 'height:240px', role: 'img' });
  const cv2 = el('canvas', { class: 'chart', style: 'height:200px', role: 'img', hidden: true });
  const head = el('div', {}), note = el('div', { class: 'note', 'aria-live': 'polite' }), expl = el('div', { class: 'science' });
  tabs.forEach(([id, name]) => {
    const b = button(name, () => { tab = id; draw(true); }, { cls: 'btn' });
    b.setAttribute('role', 'tab'); b.dataset.tab = id;
    bar.append(b);
  });
  let rot: { r: number[]; v: number[] } | null = null;
  let last = 0;
  const draw = (force = false) => {
    if (!P.visible) return;
    const now = performance.now();
    if (!force && now - last < 900) return;
    last = now;
    bar.querySelectorAll('button').forEach((b) => { const on = (b as HTMLElement).dataset.tab === tab; b.classList.toggle('primary', on); b.setAttribute('aria-selected', String(on)); });
    cv2.hidden = tab !== 'rot';
    head.innerHTML = '';
    const p = app.params, a = app.state.a;
    if (tab === 'pk') {
      head.append(tag('MODEL', 'Measured from the particles; dashed line is linear theory.'));
      const pos = currentPositions(ctx);
      if (!pos) { note.textContent = 'Waiting for particles…'; return; }
      const n = Math.min(64, (p.grid ?? GRID) >= 32 ? 64 : 16);
      const r = measurePk(cicDelta(pos, n), n, BOX_MPC_H, pos.length / 3, 14);
      const kl = Array.from({ length: 40 }, (_, i) => r.k[0] * Math.pow(r.k[r.k.length - 1] / r.k[0], i / 39));
      lineChart(cv, [
        { x: r.k, y: r.P.map(log10), color: '#66e0ff', label: 'measured (this box)' },
        { x: kl, y: kl.map((k) => log10(linearPk(k, p, a))), color: '#ffb45c', label: 'linear theory (same a)', dash: [5, 4] },
      ], { xLabel: 'k (h/Mpc)', yLabel: 'log₁₀ P(k) [(Mpc/h)³]', xLog: true, yMin: Math.min(...r.P.map(log10)) - 0.5 });
      cv.setAttribute('aria-label', `Matter power spectrum at z = ${(1 / a - 1).toFixed(2)}`);
      const hi = r.P[r.P.length - 1] / linearPk(r.k[r.k.length - 1], p, a);
      note.textContent = `z = ${(1 / a - 1).toFixed(2)}. On small scales (right) the measured power is ${hi.toFixed(1)}× linear theory: ` + (hi > 1.3 ? 'gravity has gone nonlinear and built halos.' : hi < 0.7 ? 'below theory, because the particle grid and force resolution cannot follow such small scales (a resolution limit, not physics).' : 'still close to linear growth.');
      expl.textContent = 'P(k) measures how much structure there is on each scale (small k = big scales). Early on the measured curve follows linear theory; as halos form, small scales grow much faster. Shot noise is subtracted and the CIC window deconvolved. Low-k points are noisy: the box holds only a few such waves (cosmic variance).';
    } else if (tab === 'at') {
      head.append(tag('MODEL', 'Friedmann equation for the current parameters.'));
      const cur = scaleFactorHistory(cosmoOf(p, app.state.Ok), 3), pl = scaleFactorHistory(cosmoOf(PLANCK), 3), eds = scaleFactorHistory({ H0: p.H0, Om: 1, OL: 0 }, 3);
      lineChart(cv, [
        { x: cur.t, y: cur.a, color: '#66e0ff', label: 'this universe' },
        { x: pl.t, y: pl.a, color: '#8b98bb', label: 'Planck 2018 ΛCDM', dash: [4, 3] },
        { x: eds.t, y: eds.a, color: '#ff7a7a', label: 'matter only (Ωm=1)', dash: [2, 3] },
      ], { xLabel: 'cosmic time (Gyr)', yLabel: 'scale factor a', yMin: 0, marker: app.state.tGyr });
      note.textContent = `Now: a = ${a.toFixed(3)}, t = ${app.state.tGyr.toFixed(2)} Gyr. Curving upward = accelerating expansion.`;
      expl.textContent = 'a(t) is the size of the universe relative to today. Matter makes the curve bend down (deceleration); dark energy makes it bend up (acceleration). The dashed line marks the moment the simulation is showing.';
    } else if (tab === 'hubble') {
      head.append(tag('MODEL', 'Theory curves only; no supernova data points are shown.'));
      const zs = Array.from({ length: 60 }, (_, i) => 0.01 * Math.pow(250, i / 59));
      const mu = (c: CosmoParams) => zs.map((z) => { const Ok = c.Ok ?? 1 - c.Om - c.OL; const Dc = comovingDistanceMpc(z, c, 400); const dh = 299792.458 / c.H0; const Dm = Math.abs(Ok) < 1e-6 ? Dc : Ok > 0 ? (dh / Math.sqrt(Ok)) * Math.sinh((Math.sqrt(Ok) * Dc) / dh) : (dh / Math.sqrt(-Ok)) * Math.sin((Math.sqrt(-Ok) * Dc) / dh); return distanceModulus((1 + z) * Dm); });
      const empty = mu({ H0: p.H0, Om: 0, OL: 0, Ok: 1 });
      const cur = mu(cosmoOf(p, app.state.Ok)), pl = mu({ ...cosmoOf(PLANCK), H0: p.H0 }), eds = mu({ H0: p.H0, Om: 1, OL: 0 });
      lineChart(cv, [
        { x: zs, y: cur.map((m, i) => m - empty[i]), color: '#66e0ff', label: 'this universe' },
        { x: zs, y: pl.map((m, i) => m - empty[i]), color: '#8b98bb', label: 'ΛCDM (Planck Ωs)', dash: [4, 3] },
        { x: zs, y: eds.map((m, i) => m - empty[i]), color: '#ff7a7a', label: 'matter only', dash: [2, 3] },
        { x: zs, y: zs.map(() => 0), color: '#555f7a', label: 'empty, coasting' },
      ], { xLabel: 'redshift z', yLabel: 'Δμ vs empty (mag)', xLog: true, yMin: -0.8, yMax: 0.4 });
      note.textContent = `Positive Δμ means supernovae look fainter (farther) than in an empty universe: that is how accelerating expansion was discovered in 1998 (Riess et al.; Perlmutter et al.).`;
      expl.textContent = 'The Hubble diagram plots distance (via brightness of standard candles) against redshift. Shown relative to an empty, coasting universe so the small differences are visible. H₀ cancels in this form; it sets only the overall distance scale (see the Hubble Tension mission).';
    } else if (tab === 'rot') {
      head.append(tag('MODEL'), ' ', tag('REAL', 'Eilers et al. 2019 linear fit to Milky Way data, 5–25 kpc.'));
      const fb = p.Ob / p.Om;
      if (rot) lineChart(cv, [
        { x: rot.r, y: rot.v, color: '#66e0ff', label: 'simulated halo (all matter)' },
        { x: rot.r, y: rot.v.map((v) => v * Math.sqrt(fb)), color: '#ffb45c', label: 'its visible share only', dash: [4, 3] },
      ], { xLabel: 'radius (kpc)', yLabel: 'v (km/s)', xLog: true, yMin: 0 });
      else { const { c, W, H } = canvas2d(cv, 240); c.fillStyle = '#8fa0c0'; c.font = '13px system-ui'; c.fillText('Find halos (H) and click one to see its simulated curve.', 12, H / 2); void W; }
      const rs = Array.from({ length: 50 }, (_, i) => 0.5 + i * 0.6);
      const disk = rs.map((r) => diskV(r, 6e10, 3)), halo = rs.map((r) => nfwV(r, 1.2e12, 10));
      lineChart(cv2, [
        { x: rs.filter((r) => r >= 5 && r <= 25), y: rs.filter((r) => r >= 5 && r <= 25).map((r) => 229 - 1.7 * (r - 8.122)), color: '#ffffff', label: 'Milky Way, measured (fit)', band: rs.filter((r) => r >= 5 && r <= 25).map(() => 10) },
        { x: rs, y: disk, color: '#ffb45c', label: 'stars + gas only (model)', dash: [4, 3] },
        { x: rs, y: rs.map((_, i) => Math.hypot(disk[i], halo[i])), color: '#66e0ff', label: '+ dark-matter halo (model)' },
      ], { xLabel: 'radius (kpc)', yLabel: 'v (km/s)', yMin: 0, yMax: 300 });
      cv2.setAttribute('aria-label', 'Milky Way rotation curve: measured fit versus models with and without dark matter');
      note.textContent = 'Top: a halo from this simulation (group/cluster scale; individual galaxies are below the resolution). Bottom: the Milky Way. The measured curve stays flat out to 25 kpc while visible matter alone predicts a fall.';
      expl.textContent = 'Milky Way data: Eilers, Hogg, Rix & Ness (2019), v(R) ≈ 229 − 1.7 (R − 8.1) km/s from 5 to 25 kpc (a published fit to Gaia + APOGEE stars; ±10 km/s band shown for illustration). The models use a 6×10¹⁰ M☉ exponential disk and a 1.2×10¹² M☉ NFW halo (concentration 10). Values chosen to be typical, not fitted.';
    } else {
      head.append(tag('MODEL', 'Sheth–Tormen (1999) prediction vs friends-of-friends halos in this box.'));
      const masses = app.halos.map((x) => x.mass).sort((a, b) => a - b);
      const th = Array.from({ length: 16 }, (_, i) => 1e12 * Math.pow(10, i * 0.2));
      const st = massFunctionST(th, p, a);
      const series: Series[] = [{ x: th, y: st.map((v) => log10(Math.max(v, 1e-12))), color: '#ffb45c', label: 'Sheth–Tormen theory', dash: [5, 4] }];
      if (masses.length) {
        const cnt = cumulativeCounts(masses, th);
        const xs = th.filter((_, i) => cnt[i] > 0), ys = cnt.filter((c) => c > 0).map(log10);
        series.unshift({ x: xs, y: ys, color: '#66e0ff', label: `this box (${masses.length} halos)` });
      }
      lineChart(cv, series, { xLabel: 'halo mass (M☉/h)', yLabel: 'log₁₀ n(>M) [(h/Mpc)³]', xLog: true, yMin: -7 });
      const mMin = masses[0];
      note.textContent = masses.length ? `Halos below ~${mMin ? mMin.toExponential(0) : ''} M☉/h are not resolved (fewer than 20 particles), so the box falls below theory on the left.` : 'Press H (Find halos) to measure this box. Theory curve shown for the current time.';
      expl.textContent = 'The halo mass function counts how many dark-matter halos exist above each mass per volume. It is extremely sensitive to Ωm and σ₈, which is why cluster counts are used to measure them. One box of 100 Mpc/h contains only a handful of massive clusters, so the right end is noisy.';
    }
  };
  P.body.append(bar, head, cv, cv2, note, expl);
  const show = P.show.bind(P);
  P.show = () => { show(); setTimeout(() => draw(true), 0); };
  app.on('state', () => draw());
  app.on('halos', () => draw(true));
  app.on('rotcurve', (m: { r: number[]; v: number[] }) => { rot = m; if (tab === 'rot') draw(true); });
  app.on('rebuild', () => { rot = null; draw(true); });
  v2.explore({ id: 'graphs', icon: '📈', label: () => 'Live graphs', group: 'Science views', open: () => P.show() });
  v2.addCommand({ id: 'graphs', label: '📈 Live graphs: P(k), a(t), Hubble diagram, rotation curves, mass function', cat: 'panel', keywords: 'chart plot power spectrum', run: () => P.show() });
}

// ------------------------------------------------------------------ dark-energy fate
function fatePanel({ v2 }: V2Ctx) {
  const { app } = v2;
  const P = new Panel('v2-fate', 'Fate of the universe', 'right');
  type F = 'heat' | 'rip' | 'crunch';
  let choice: F = 'heat', w = -1.5, OLc = -0.5;
  const cv = el('canvas', { class: 'chart', style: 'height:200px', role: 'img', 'aria-label': 'Scale factor into the future for each fate' });
  const out = el('div', { 'aria-live': 'polite' });
  const opts = el('div', { class: 'v2-row', role: 'radiogroup', 'aria-label': 'Dark energy fate' });
  const ctrl = el('div');
  const choices: [F, string, string][] = [
    ['heat', '🧊 Heat Death', 'Dark energy stays constant (w = −1, a cosmological constant). Expansion accelerates for ever; galaxies drift out of sight, stars burn out, everything cools.'],
    ['rip', '💥 Big Rip', '“Phantom” dark energy (w < −1) grows denser as space expands. Eventually it tears apart clusters, galaxies, planets and finally atoms in a finite time.'],
    ['crunch', '🔥 Big Crunch', 'Negative dark energy (Λ < 0) eventually pulls everything back: expansion halts, reverses, and the universe collapses.'],
  ];
  const params = (): FateParams & { label: string } => {
    const Om = app.params.dm === 'mond' ? app.params.Ob : app.params.Om;
    if (choice === 'heat') return { Om, OL: Math.max(0.05, app.params.OL), w: -1, Ok: 1 - Om - Math.max(0.05, app.params.OL), label: 'Heat Death' };
    if (choice === 'rip') return { Om, OL: Math.max(0.05, app.params.OL), w, Ok: 1 - Om - Math.max(0.05, app.params.OL), label: 'Big Rip' };
    return { Om, OL: OLc, w: -1, Ok: 1 - Om - OLc, label: 'Big Crunch' };
  };
  const render = () => {
    opts.innerHTML = ''; ctrl.innerHTML = '';
    choices.forEach(([id, name, d]) => {
      const b = button(name, () => { choice = id; render(); }, { cls: 'btn' + (id === choice ? ' primary' : ''), title: d });
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(id === choice));
      opts.append(b);
    });
    if (choice === 'rip') ctrl.append(slider({ label: 'Equation of state w (phantom < −1)', min: -2.5, max: -1.05, step: 0.01, value: w, fmt: (v) => v.toFixed(2), onInput: (v) => { w = v; update(); } }).root);
    if (choice === 'crunch') ctrl.append(slider({ label: 'Λ (negative = attractive)', min: -1.5, max: -0.05, step: 0.01, value: OLc, fmt: (v) => v.toFixed(2), onInput: (v) => { OLc = v; update(); } }).root);
    update();
  };
  const update = () => {
    const p = params(), tH = hubbleTimeGyr(app.params.H0);
    const f = fateOf(p);
    const series = (['heat', 'rip', 'crunch'] as F[]).map((id) => {
      const q: FateParams = id === 'heat' ? { Om: p.Om, OL: 0.69, w: -1 } : id === 'rip' ? { Om: p.Om, OL: 0.69, w: choice === 'rip' ? w : -1.5 } : { Om: p.Om, OL: choice === 'crunch' ? OLc : -0.5, w: -1 };
      const hst = futureHistory(q, 4, 400);
      return { x: hst.t.map((t) => t * tH), y: hst.a.map((a) => Math.min(a, 12)), color: id === 'heat' ? '#66e0ff' : id === 'rip' ? '#ff7a7a' : '#ffb45c', label: id === 'heat' ? 'Heat Death' : id === 'rip' ? 'Big Rip' : 'Big Crunch', dash: id === choice ? undefined : [4, 3] } as Series;
    });
    lineChart(cv, series, { xLabel: 'time since Big Bang (Gyr)', yLabel: 'size a (now = 1)', yMin: 0, yMax: 8, marker: f.age * tH });
    out.innerHTML = '';
    const age = (f.age * tH).toFixed(1);
    out.append(el('p', {}, el('b', {}, choices.find((c) => c[0] === choice)![1]), ` · age today ≈ ${age} Gyr`));
    if (f.fate === 'big-rip' && f.tEnd) {
      const tr = f.tEnd * tH;
      const items: [string, number][] = [['Galaxy clusters', 1], ['The Milky Way', 0.225], ['The Solar System', 1 / 1e9], ['Earth', 84 / (60 * 24 * 365.25 * 1e9)], ['Atoms', 1.5e-16 / 3.156e16]];
      const fmt = (gyr: number) => gyr > 0.1 ? `${(gyr * 1000).toFixed(0)} million years` : gyr * 1e9 > 1 ? `${(gyr * 1e9).toFixed(1)} years` : gyr * 3.156e16 > 60 ? `${(gyr * 3.156e16 / 60).toFixed(0)} minutes` : gyr * 3.156e16 > 1 ? `${(gyr * 3.156e16).toFixed(0)} seconds` : `${(gyr * 3.156e16).toExponential(0)} s`;
      out.append(el('p', {}, `The Big Rip arrives ${tr.toFixed(1)} billion years from now.`), el('ul', {}, ...items.map(([n, P]) => el('li', {}, `${n} torn apart ≈ ${fmt(unbindBeforeRip(P, w))} before the end`))));
    } else if (f.fate === 'big-crunch' && f.tEnd) {
      out.append(el('p', {}, `Expansion stops at a ≈ ${f.aMax!.toFixed(2)} (the universe ${f.aMax!.toFixed(2)}× its present size), then reverses. Big Crunch ≈ ${(f.tEnd * tH).toFixed(1)} billion years from now.`));
    } else {
      out.append(el('p', {}, 'No end in finite time. In ~100 billion years only our merged Local Group is visible; star formation ends in ~10¹⁴ years; black holes evaporate by ~10¹⁰⁰ years.'));
    }
  };
  const applyToSim = () => {
    const p = params();
    const change: Partial<SimParams> = choice === 'crunch' ? { OL: OLc, w: -1 } : choice === 'rip' ? { OL: p.OL, w } : { OL: p.OL, w: -1 };
    // keep the early-universe ripples fixed (as the CMB would), not today's σ8: rescale by the growth-factor ratio
    const base = { Om: p.Om, OL: app.params.OL, w: app.params.w };
    change.sigma8 = Math.round(app.params.sigma8 * (sigma8SameEarly({ Om: p.Om, OL: change.OL!, w: change.w }) / sigma8SameEarly(base)) * 1000) / 1000;
    app.rebuild(change);
    const once = () => { app.off('ready', once); app.setPlaying(true); };
    app.on('ready', once);
    toast(`σ₈ → ${change.sigma8} (same early ripples). ` + (choice === 'crunch' ? 'Rebuilt with negative Λ. Watch expansion slow; the simulation stops at turnaround.' : choice === 'rip' ? 'Rebuilt with phantom dark energy. Expansion runs away and structure growth freezes.' : 'Rebuilt with a cosmological constant.'), 6000);
    v2.track('fate', choice);
  };
  P.body.append(
    tag('MODEL', 'Friedmann equation with constant-w dark energy.'), opts, ctrl, cv, out,
    el('div', { class: 'v2-row' }, button('🌌 Rebuild the simulation with this fate', applyToSim, { cls: 'btn primary' }), button('⏩ Jump to the far future', () => seekTo(app, 3))),
    block('What the simulation can and cannot show', 'APPROXIMATION', el('p', {}, 'The box shows how expansion changes the growth of the cosmic web up to a = 3 (Big Crunch: until turnaround). The tearing apart of bound galaxies, stars and atoms in a Big Rip happens far below this simulation\'s resolution; those times come from Caldwell, Kamionkowski & Weinberg (2003): Δt ≈ P √(2|1+3w|)/(6π|1+w|), with P the orbital period of each system.')),
    el('p', { class: 'v2-muted' }, 'Observations (Planck + supernovae + BAO) give w ≈ −1.03 ± 0.03, consistent with a cosmological constant. DESI 2024–25 data hint at dark energy evolving over time; this is unresolved.'),
  );
  const show = P.show.bind(P);
  P.show = () => { show(); setTimeout(render, 0); };
  v2.explore({ id: 'fate', icon: '⌛', label: () => 'Fate of the universe', group: 'Science views', open: () => P.show() });
  v2.addCommand({ id: 'fate', label: '⌛ Fate of the universe: Heat Death, Big Rip, Big Crunch', cat: 'panel', keywords: 'dark energy w phantom end future', run: () => P.show() });
}

// ------------------------------------------------------------------ CMB from this box's initial fluctuations
/** Sachs–Wolfe map (ΔT/T = −Φ/3) of the initial potential, projected through the box. Returns n×n map in µK-like units. */
export function sachsWolfeMap(delta: Float64Array, n: number): Float64Array {
  const re = Float64Array.from(delta), im = new Float64Array(delta.length);
  fft3d(re, im, n, -1);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let l = 0; l < n; l++) {
    const fi = i <= n / 2 ? i : i - n, fj = j <= n / 2 ? j : j - n, fl = l <= n / 2 ? l : l - n;
    const k2 = fi * fi + fj * fj + fl * fl, idx = (i * n + j) * n + l;
    const g = k2 ? -1 / k2 : 0; // Φ ∝ −δ/k²
    re[idx] *= g; im[idx] *= g;
  }
  fft3d(re, im, n, 1);
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { let s = 0; for (let l = 0; l < n; l++) s += re[(i * n + j) * n + l]; out[i * n + j] = -s / 3; }
  return out;
}

function cmbFromBox({ v2 }: V2Ctx) {
  const { app } = v2;
  const P = new Panel('v2-cmbbox', 'CMB from this universe\'s seeds', 'right');
  const map = el('canvas', { style: 'width:100%;aspect-ratio:1;display:block;border-radius:6px;image-rendering:pixelated', role: 'img', 'aria-label': 'Sachs–Wolfe temperature map from this box\'s initial potential' });
  const spec = el('canvas', { class: 'chart', style: 'height:170px', role: 'img', 'aria-label': 'Angular power spectrum of the map' });
  const info = el('div', { class: 'note', 'aria-live': 'polite' });
  const compute = () => {
    info.textContent = 'Regenerating the initial fluctuations from the seed…';
    setTimeout(() => {
      const t0 = performance.now();
      const n = app.testMode ? 16 : 32;
      const ic = makeInitialConditions({ ...app.params, nPart: n, ...(app.testMode ? { grid: 16 } : {}) });
      const delta = cicDelta(ic.pos, n);
      const m = sachsWolfeMap(delta, n);
      let s2 = 0; for (const v of m) s2 += v * v;
      const rms = Math.sqrt(s2 / m.length) || 1;
      map.width = n; map.height = n;
      const c = map.getContext('2d')!, img = c.createImageData(n, n);
      for (let i = 0; i < m.length; i++) {
        const t = Math.max(-1, Math.min(1, m[i] / (2.5 * rms)));
        const r = t > 0 ? 255 : 255 * (1 + t * 0.85), g = t > 0 ? 255 * (1 - t * 0.6) : 255 * (1 + t * 0.6), b = t > 0 ? 255 * (1 - t * 0.9) : 255;
        const f = 0.55 + 0.45 * Math.abs(t);
        img.data.set([r * f, g * f, b * f, 255], 4 * i);
      }
      c.putImageData(img, 0, 0);
      // 2D power spectrum of the map vs the Sachs–Wolfe expectation C_ℓ ∝ P(k)/k⁴ (k = ℓ / D*)
      const re = Float64Array.from(m), im = new Float64Array(m.length);
      // 2D FFT via rows/cols using the 3D routine on a n×n×1 slab is not available; do separable 1D DFT-by-FFT
      const row = (arrR: Float64Array, arrI: Float64Array, stride: number, off: number) => {
        const rr = new Float64Array(n), ii = new Float64Array(n);
        for (let k = 0; k < n; k++) { rr[k] = arrR[off + k * stride]; ii[k] = arrI[off + k * stride]; }
        fft1dLocal(rr, ii);
        for (let k = 0; k < n; k++) { arrR[off + k * stride] = rr[k]; arrI[off + k * stride] = ii[k]; }
      };
      for (let i = 0; i < n; i++) row(re, im, 1, i * n);
      for (let j = 0; j < n; j++) row(re, im, n, j);
      const Dstar = 14000 * (app.params.H0 / 100); // comoving distance to last scattering ≈ 14 Gpc, in Mpc/h
      const ellF = (2 * Math.PI * Dstar) / BOX_MPC_H;
      const bins = new Map<number, [number, number]>();
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const fi = i <= n / 2 ? i : i - n, fj = j <= n / 2 ? j : j - n, kk = Math.hypot(fi, fj);
        if (!kk || kk >= n / 2) continue;
        const b = Math.round(kk);
        const e = bins.get(b) ?? [0, 0]; e[0] += re[i * n + j] ** 2 + im[i * n + j] ** 2; e[1]++; bins.set(b, e);
      }
      const ks = [...bins.keys()].sort((a, b) => a - b);
      const ell = ks.map((k) => k * ellF), Cl = ks.map((k) => bins.get(k)![0] / bins.get(k)![1]);
      const D = ell.map((l, i) => (l * (l + 1) * Cl[i]));
      // theory: projected Φ power ∝ P(k)/k⁴ at k = ℓ/D*, times ℓ(ℓ+1); normalise to measured at the first bin
      const th = ell.map((l) => { const k = l / Dstar; return (l * (l + 1) * linearPk(k, app.params, 1)) / k ** 4; });
      const norm = D[0] / th[0];
      lineChart(spec, [
        { x: ell, y: D.map((d) => d / D[0]), color: '#ffb45c', label: 'measured from this map' },
        { x: ell, y: th.map((d) => (d * norm) / D[0]), color: '#8b98bb', label: 'Sachs–Wolfe theory', dash: [4, 3] },
      ], { xLabel: 'multipole ℓ', yLabel: 'ℓ(ℓ+1)C_ℓ (relative)', xLog: true, yMin: 0 });
      const deg = (BOX_MPC_H / Dstar) * (180 / Math.PI);
      info.textContent = `Seed “${app.params.seed}”: the same random phases that grow into the cosmic web in the box. If this box sat at the last-scattering surface it would span ≈ ${deg.toFixed(2)}° of sky (ℓ ≈ ${ell[0].toFixed(0)}–${ell[ell.length - 1].toFixed(0)}). Computed in ${(performance.now() - t0).toFixed(0)} ms.`;
    }, 30);
  };
  P.body.append(
    tag('APPROXIMATION', 'Sachs–Wolfe effect only.'), map, info, spec,
    el('div', { class: 'v2-row' }, button('↻ Recompute for current seed', compute), button('Open the full-sky toy CMB viewer', () => v2.legacy.st.cmb.show())),
    block('How simplified is this?', 'APPROXIMATION', el('p', {}, 'Temperature here is only the gravitational (Sachs–Wolfe) part, ΔT/T = −Φ/3, of this box\'s initial potential, projected through the box. The real CMB at these small angles is dominated by acoustic oscillations and strongly damped (Silk damping), which this map ignores. It shows how the same seeds behind the cosmic web would imprint on the sky, not what Planck would see. Colours use a Planck-like blue–red map; units are relative.')),
  );
  const show = P.show.bind(P);
  P.show = () => { show(); compute(); };
  app.on('rebuild', () => P.visible && compute());
  v2.explore({ id: 'cmbbox', icon: '🌡', label: () => 'CMB from this universe\'s seeds', group: 'Science views', open: () => P.show() });
  v2.addCommand({ id: 'cmbbox', label: '🌡 CMB from this universe\'s initial fluctuations', cat: 'panel', keywords: 'microwave background sachs wolfe', run: () => P.show() });
}

/** In-place radix-2 FFT (n power of two). */
function fft1dLocal(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, ai = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k + len / 2] = re[i + k] - ar; im[i + k + len / 2] = im[i + k] - ai;
        re[i + k] += ar; im[i + k] += ai;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

// ------------------------------------------------------------------ Powers of Ten
function powersOfTen({ v2 }: V2Ctx) {
  const { app } = v2;
  const view = app.view;
  const box = el('div', { id: 'v2-pow', role: 'region', 'aria-label': 'Powers of Ten scale ruler', hidden: true });
  const scale = el('div', { class: 'pow-scale', 'aria-live': 'polite' });
  const ladder = el('ol', { class: 'pow-ladder' });
  const illus = el('canvas', { id: 'v2-pow-illus', hidden: true, role: 'img', 'aria-label': 'Illustration of a spiral galaxy (not simulated)' });
  const illusTag = el('div', { id: 'v2-pow-illus-tag', hidden: true }, tag('APPROXIMATION', 'Artist-style illustration: this scale is below the simulation\'s resolution.'), ' Illustration, not simulated: single galaxies are below this box\'s resolution.');
  document.body.append(box, illus, illusTag);
  const h = () => app.params.H0 / 100;
  const widthMpc = () => {
    const d = view.camera.position.distanceTo(view.controls.target);
    return visibleWidth(d, view.camera.fov, view.camera.aspect) / h();
  };
  let target: number | null = null, zoomed = false;
  LADDER.forEach((r) => {
    const b = button(`${r.name}`, () => goto(r.sizeMpc, r.inSim), { cls: 'btn', title: r.note });
    if (!r.inSim) b.classList.add('out');
    ladder.append(el('li', {}, b, el('small', { class: 'v2-muted' }, ' ' + formatLength(r.sizeMpc))));
  });
  const goto = (mpc: number, inSim: boolean) => {
    if (mpc > 200) { toast('The observable universe is ~190× wider than this box. The simulation is one small cube of it.', 5000); target = 300; showIllus(false); return; }
    if (!inSim) { target = 1.6; showIllus(true, mpc); return; }
    showIllus(false); target = mpc;
  };
  const showIllus = (on: boolean, mpc = 0.03) => {
    zoomed = on; illus.hidden = !on; illusTag.hidden = !on;
    if (on) drawGalaxy(illus, mpc);
  };
  app.on('frame', () => {
    if (box.hidden) return;
    if (target !== null) {
      const want = distanceFor(target * h(), view.camera.fov, view.camera.aspect);
      const d = view.camera.position.distanceTo(view.controls.target);
      const nd = d + (want - d) * 0.08;
      const dir = view.camera.position.clone().sub(view.controls.target).normalize();
      view.camera.position.copy(view.controls.target).add(dir.multiplyScalar(nd));
      if (Math.abs(nd - want) < 0.01 * want) target = null;
    }
    const w = widthMpc();
    scale.innerHTML = '';
    scale.append(el('b', {}, 'Screen width ≈ ' + (zoomed ? formatLength(0.03) : formatLength(w))), el('br'), el('span', { class: 'v2-muted' }, zoomed ? 'Milky Way scale (illustration)' : 'Nearest: ' + nearestRung(w).name));
  });
  box.append(el('h3', {}, '🔭 Powers of Ten ', tag('REAL', 'Sizes are real (rounded); the view below 2 Mpc is an illustration.')), scale, ladder, button('Close', () => { box.hidden = true; showIllus(false); }));
  const open = () => { box.hidden = false; v2.track('powers'); };
  v2.explore({ id: 'powers', icon: '🔭', label: () => 'Powers of Ten zoom', group: 'Science views', open });
  v2.addCommand({ id: 'powers', label: '🔭 Powers of Ten: from the cosmic web to one galaxy', cat: 'panel', keywords: 'scale zoom size ruler', run: open });
}

/** Procedural spiral galaxy illustration (logarithmic spiral arms + exponential disk), labelled as illustration. */
function drawGalaxy(cv: HTMLCanvasElement, mpc: number) {
  const W = (cv.width = 900), H = (cv.height = 900);
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  let s = 12345;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  c.globalCompositeOperation = 'lighter';
  const R = mpc > 0.1 ? 140 : 360;
  for (let i = 0; i < 60000; i++) {
    const r = -Math.log(1 - rnd() * 0.98) * R * 0.32;
    const arm = rnd() < 0.5 ? 0 : Math.PI;
    const th = arm + Math.log(1 + r / 30) * 2.4 + (rnd() - 0.5) * (0.9 - Math.min(0.6, r / R));
    const x = W / 2 + r * Math.cos(th), y = H / 2 + r * Math.sin(th) * 0.55;
    const core = Math.exp(-r / 40);
    c.fillStyle = `rgba(${200 + 55 * core | 0},${170 + 70 * core | 0},${255 - 90 * core | 0},${0.08 + 0.25 * core})`;
    c.fillRect(x, y, 1.6, 1.6);
  }
  c.globalCompositeOperation = 'source-over';
}
