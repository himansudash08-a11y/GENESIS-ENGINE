import { App } from '../app';
import { Panel, el, button, approx, lineChart, sci, toast, Series } from '../ui/ui';
import type { HaloInfo } from '../protocol';
import { BOX_MPC_H, DMModel } from '../physics/params';

/** MOND circular velocity from a Newtonian one: g = ν(gN/a0) gN, ν(y) = 1/(1−e^−√y). r in kpc, v in km/s. */
export function mondVelocity(rKpc: number, vN: number, a0Scale = 1): number {
  const kpc = 3.0857e19; // m
  const gN = (vN * 1000) ** 2 / (rKpc * kpc);
  const y = gN / (1.2e-10 * a0Scale);
  if (y <= 0) return 0;
  const nu = 1 / (1 - Math.exp(-Math.sqrt(y)));
  return Math.sqrt(nu * gN * rKpc * kpc) / 1000;
}

export function darkMatterLab(app: App) {
  const P = new Panel('dmlab', 'Dark Matter Lab', 'right');
  const I = new Panel('inspector', 'Halo Inspector', 'right', () => { app.selected = null; app.view.select(null); });
  const b = P.body;

  const models: [DMModel, string, string][] = [
    ['cdm', 'Cold', 'Slow, heavy particles: structure on all scales, many small halos.'],
    ['wdm', 'Warm', 'Lighter particles stream out of small dips: fewer small halos.'],
    ['mond', 'None + MOND', 'Only baryons; gravity modified at low acceleration.'],
  ];
  const modelRow = el('div', { class: 'row', role: 'group', 'aria-label': 'Dark matter model' });
  const modelBtns = models.map(([m, label, tip]) => {
    const bt = button(label, () => { app.rebuild({ dm: m }); app.setPlaying(true); toast(`Rebuilt with ${label} dark matter — watch the difference.`); }, { title: tip });
    modelRow.append(bt);
    return bt;
  });
  const syncModel = () => modelBtns.forEach((bt, i) => bt.setAttribute('aria-pressed', String(models[i][0] === app.params.dm)));
  syncModel();
  app.on('rebuild', syncModel);

  const auto = el('input', { type: 'checkbox', id: 'autohalo', checked: true });
  const stats = el('div', { class: 'note' }, 'No halos found yet. Press Play, then Find halos (H).');
  const mf = el('canvas', { class: 'chart', role: 'img', 'aria-label': 'Halo mass function: number of halos above mass M' });
  const list = el('ol', { class: 'halo-list', style: 'padding-left:20px;margin:4px 0' });
  const mfHistory: Record<string, Series> = {};

  b.append(
    el('h3', {}, 'Dark matter model'), modelRow,
    el('div', { class: 'science' },
      el('p', {}, 'About 85% of the matter in the real universe is invisible. Evidence: flat galaxy rotation curves, gravitational lensing, cluster dynamics, and the pattern of CMB fluctuations. Its nature is unknown.'),
    ),
    approx('All three models start from the same seed (same random phases), so differences you see are caused by the physics alone.'),
    el('h3', {}, 'Halo finder (friends-of-friends)'),
    el('div', { class: 'row' }, button('🔍 Find halos', () => app.findHalos(), { key: 'H', cls: 'btn primary', title: 'Run the halo finder now (H)' }), el('label', {}, auto, ' auto every 10 steps')),
    stats, mf, list,
    approx('FoF with linking length 0.2× mean spacing, ≥20 particles. Smallest resolvable halo ≈ 8×10¹² M☉/h (a galaxy group) — single Milky-Way-size galaxies are below this simulation\'s resolution.'),
  );

  app.on('state', () => { if (auto.checked && app.state.steps > 0 && app.state.steps % 10 === 0) app.findHalos(); });

  app.on('halos', (hs: HaloInfo[]) => {
    app.view.setHaloMarkers(hs);
    list.innerHTML = '';
    if (!hs.length) { stats.textContent = 'No halos yet (need ≥20 linked particles).'; return; }
    const tot = hs.reduce((s, h) => s + h.n, 0);
    stats.textContent = `${hs.length} halos at z = ${(1 / app.state.a - 1).toFixed(2)} · ${(100 * tot / (app.params.nPart ** 3)).toFixed(1)}% of particles in halos · largest ${sci(hs[0].mass, 1)} M☉/h`;
    hs.slice(0, 8).forEach((h, i) => {
      list.append(el('li', {}, button(`${sci(h.mass, 1)} M☉/h · ${h.n} particles`, () => inspect(h), { cls: 'btn', title: `Inspect halo ${i + 1}` })));
    });
    // cumulative mass function
    const ms = hs.map((h) => h.mass).sort((x, y) => y - x);
    const cur: Series = { x: ms, y: ms.map((_, i) => i + 1), color: { cdm: '#66e0ff', wdm: '#ffb45c', mond: '#c38bff' }[app.params.dm], label: `${app.params.dm.toUpperCase()} now` };
    mfHistory[app.params.dm] = { ...cur, label: `${app.params.dm.toUpperCase()} (last run)`, dash: [4, 3] };
    const others = Object.entries(mfHistory).filter(([k]) => k !== app.params.dm).map(([, s]) => s);
    lineChart(mf, [cur, ...others], { xLabel: 'halo mass M (M☉/h)', yLabel: 'N(>M)', xLog: true });
    if (app.selected) {
      // re-select nearest halo after re-finding
      const s = app.selected;
      const best = hs.reduce((bst, h) => { const d = Math.hypot(h.cx - s.cx, h.cy - s.cy, h.cz - s.cz); return d < bst.d ? { h, d } : bst; }, { h: hs[0], d: 1e9 });
      if (best.d < 0.03) { app.selected = best.h; app.view.select(best.h); requestCurve(best.h); }
    }
  });

  // ---------- inspector ----------
  const info = el('dl', { class: 'kv' });
  const rc = el('canvas', { class: 'chart', style: 'height:190px', role: 'img', 'aria-label': 'Rotation curve of the selected halo' });
  const rcNote = el('div', { class: 'note' });
  I.body.append(info, el('h3', {}, 'Rotation curve'), rc, rcNote,
    approx('v(r) = √(G M(<r)/r) from a spherical average of simulation particles. Inside ~1 mesh cell (≈1.5 Mpc/h comoving) gravity is softened, so the inner curve is not physical. "Visible matter only" assumes baryons trace the dark matter with the cosmic ratio Ωb/Ωm — in real galaxies baryons are more concentrated.'),
    el('div', { class: 'row' }, button('🎯 Fly to halo', () => app.selected && app.view.focus(app.selected.cx, app.selected.cy, app.selected.cz))),
  );

  function inspect(h: HaloInfo) {
    app.selected = h;
    app.view.select(h);
    const z = 1 / app.state.a - 1;
    const rKpc = (h.rms * BOX_MPC_H * 1000 * app.state.a) / (app.params.H0 / 100);
    info.innerHTML = '';
    const row = (k: string, v: string) => info.append(el('dt', {}, k), el('dd', {}, v));
    row('Mass', `${sci(h.mass, 2)} M☉/h  (${h.n} particles)`);
    row('RMS radius', `${(h.rms * BOX_MPC_H).toFixed(2)} Mpc/h comoving · ${rKpc.toFixed(0)} kpc physical`);
    row('Position', `(${(h.cx * BOX_MPC_H).toFixed(1)}, ${(h.cy * BOX_MPC_H).toFixed(1)}, ${(h.cz * BOX_MPC_H).toFixed(1)}) Mpc/h`);
    row('Bulk velocity', `${(Math.hypot(h.vx, h.vy, h.vz) / app.state.a * 1e4).toFixed(0)} km/s`);
    row('Seen at', `z = ${z.toFixed(2)}`);
    row('Class', h.mass > 1e14 ? 'galaxy cluster' : h.mass > 1e13 ? 'galaxy group' : 'group / massive galaxy host');
    I.show();
    requestCurve(h);
    app.emit('inspect', h);
  }
  function requestCurve(h: HaloInfo) { app.send({ type: 'rotcurve', id: h.id, cx: h.cx, cy: h.cy, cz: h.cz, rmax: h.rmax }); }

  app.on('rotcurve', (m: { r: number[]; v: number[] }) => {
    const fb = app.params.Ob / app.params.Om;
    const series: Series[] = [];
    if (app.params.dm === 'mond') {
      series.push({ x: m.r, y: m.v, color: '#8b98bb', label: 'Newtonian, baryons', dash: [4, 3] });
      series.push({ x: m.r, y: m.r.map((r, i) => mondVelocity(r, m.v[i], app.params.mondA0)), color: '#c38bff', label: 'with MOND boost' });
      rcNote.textContent = 'No dark matter: the boost at low acceleration keeps the curve high at large radius.';
    } else {
      series.push({ x: m.r, y: m.v, color: '#66e0ff', label: 'all matter (simulated)' });
      series.push({ x: m.r, y: m.v.map((v) => v * Math.sqrt(fb)), color: '#ffb45c', label: 'visible matter only', dash: [4, 3] });
      rcNote.textContent = `The gap between the curves is the "missing mass": visible matter alone (${(fb * 100).toFixed(0)}% of the total here) cannot hold this halo together.`;
    }
    lineChart(rc, series, { xLabel: 'radius (kpc, physical)', yLabel: 'v (km/s)', xLog: true, yMin: 0 });
  });

  // click-to-pick
  const cv = app.view.renderer.domElement;
  let down: [number, number] | null = null;
  cv.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
  cv.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    if (app.emitPick?.(e)) return;
    const i = app.view.pick(e.clientX, e.clientY, app.halos);
    if (i >= 0) inspect(app.halos[i]);
  });
  // keyboard: cycle halos with N
  let cyc = -1;
  const next = () => { if (!app.halos.length) { toast('No halos yet — press H to run the halo finder.'); return; } cyc = (cyc + 1) % Math.min(20, app.halos.length); inspect(app.halos[cyc]); app.view.focus(app.halos[cyc].cx, app.halos[cyc].cy, app.halos[cyc].cz); };
  return { panel: P, inspector: I, inspect, next };
}
