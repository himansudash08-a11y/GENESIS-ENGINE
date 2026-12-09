import { App } from '../app';
import { Panel, slider, el, button, approx, lineChart } from '../ui/ui';
import { scaleFactorHistory } from '../physics/cosmology';
import { DEFAULT_PARAMS } from '../physics/params';

export function universePanel(app: App): Panel {
  const P = new Panel('universe', 'Laws of Physics', 'left');
  const b = P.body;
  const p = app.params;

  const seed = el('input', { type: 'text', value: p.seed, 'aria-label': 'Universe seed', size: 14 });
  const dm = el('select', { 'aria-label': 'Dark matter model' },
    el('option', { value: 'cdm' }, 'Cold dark matter (ΛCDM)'),
    el('option', { value: 'wdm' }, 'Warm dark matter'),
    el('option', { value: 'mond' }, 'No dark matter + MOND-style gravity'));
  dm.value = p.dm;

  const pending: Record<string, number | string> = {};
  const needsRebuild = el('div', { class: 'note', hidden: true }, '⟳ Changes below take effect when you rebuild.');
  const mark = (k: string, v: number | string) => { pending[k] = v; needsRebuild.hidden = false; };

  const sH0 = slider({ label: 'H₀ (km/s/Mpc)', min: 50, max: 90, step: 0.1, value: p.H0, fmt: (v) => v.toFixed(1), onInput: (v) => { app.live({ H0: v }); chart(); }, note: 'Live. Sets the clock (age in Gyr) and the MOND scale conversion.' });
  const sOm = slider({ label: 'Ωm (matter)', min: 0.05, max: 1, step: 0.01, value: p.Om, fmt: (v) => v.toFixed(2), onInput: (v) => { app.live({ Om: v }); chart(); }, note: 'Live: gravity of existing matter changes from now on (geometry kept).' });
  const sOL = slider({ label: 'ΩΛ (dark energy)', min: -0.5, max: 2, step: 0.01, value: p.OL, fmt: (v) => v.toFixed(2), onInput: (v) => { app.live({ OL: v }); chart(); }, note: 'Live. Curvature Ωk = 1 − Ωm − ΩΛ is set when you rebuild; live changes keep the geometry and change H(a) from now on.' });
  const sS8 = slider({ label: 'σ₈ (initial lumpiness)', min: 0.2, max: 2, step: 0.01, value: p.sigma8, fmt: (v) => v.toFixed(2), onInput: (v) => mark('sigma8', v) });
  const sNs = slider({ label: 'nₛ (spectral tilt)', min: 0.8, max: 1.2, step: 0.005, value: p.ns, fmt: (v) => v.toFixed(3), onInput: (v) => mark('ns', v) });
  const sW = slider({ label: 'WDM particle mass (keV)', min: 0.05, max: 3, step: 0.05, value: p.wdmKeV, fmt: (v) => v.toFixed(2), onInput: (v) => mark('wdmKeV', v) });
  const sA0 = slider({ label: 'MOND a₀ (×1.2×10⁻¹⁰ m/s²)', min: 0.1, max: 5, step: 0.1, value: p.mondA0, fmt: (v) => v.toFixed(1), onInput: (v) => app.live({ mondA0: v }) });
  const wdmBox = el('div', {}, sW.root, approx('Warm DM = CDM spectrum × Bode et al. (2001) cutoff; WDM velocities ignored.'));
  const mondBox = el('div', {}, sA0.root, approx('MOND here is a toy: Newtonian mesh field boosted cell-by-cell with ν(y)=1/(1−e^−√y). Only baryons (Ωb) gravitate. Same initial fluctuations as CDM (generous to MOND).'));
  const showModel = () => { wdmBox.hidden = dm.value !== 'wdm'; mondBox.hidden = dm.value !== 'mond'; };
  dm.addEventListener('change', () => { mark('dm', dm.value); showModel(); });
  seed.addEventListener('input', () => mark('seed', seed.value.trim() || 'genesis'));
  showModel();

  const cv = el('canvas', { class: 'chart', role: 'img', 'aria-label': 'Scale factor a versus cosmic time' });
  function chart() {
    const q = { H0: app.params.H0, Om: app.params.dm === 'mond' ? app.params.Ob : app.params.Om, OL: app.params.OL + app.state.deltaOL, Ok: app.state.Ok };
    const h = scaleFactorHistory(q, 3, 300);
    const flat = scaleFactorHistory({ H0: 67.7, Om: 0.31, OL: 0.69 }, 3, 300);
    lineChart(cv, [
      { x: h.t, y: h.a, color: '#66e0ff', label: 'this universe' },
      { x: flat.t, y: flat.a, color: '#8b98bb', label: 'Planck 2018 ΛCDM', dash: [4, 3] },
    ], { xLabel: 't (Gyr)', yLabel: 'a(t)', yMin: 0, yMax: 3, xMin: 0, xMax: Math.max(40, Math.min(80, h.t[h.t.length - 1])), marker: app.state.tGyr });
  }

  const rebuild = button('⟳ Rebuild from the Big Bang', () => {
    app.rebuild({ ...pending } as any);
    for (const k of Object.keys(pending)) delete pending[k];
    needsRebuild.hidden = true;
  }, { cls: 'btn primary', key: 'R', title: 'Re-generate initial conditions with these settings (R)' });
  const randomSeed = button('🎲 New seed', () => { seed.value = Math.random().toString(36).slice(2, 8); mark('seed', seed.value); }, { title: 'Random seed' });
  const reset = button('Planck defaults', () => {
    const d = DEFAULT_PARAMS;
    sH0.set(d.H0); sOm.set(d.Om); sOL.set(d.OL); sS8.set(d.sigma8); sNs.set(d.ns); sW.set(d.wdmKeV); sA0.set(d.mondA0); dm.value = d.dm; showModel();
    app.rebuild({ ...d, seed: app.params.seed });
  });

  b.append(
    el('div', { class: 'row' }, el('label', {}, 'Seed '), seed, randomSeed),
    el('div', { class: 'note' }, 'The seed and every setting live in the URL — share the link to share this exact universe.'),
    el('h3', {}, 'Expansion (Friedmann equation)'),
    sH0.root, sOm.root, sOL.root, cv,
    approx('a(t) integrates H² = H₀²(Ωr a⁻⁴ + Ωm a⁻³ + Ωk a⁻² + ΩΛ); ΩΛ is a true constant (w = −1). The N-body sim ignores radiation (Ωr ≈ 9×10⁻⁵, negligible after z≈50).'),
    el('h3', {}, 'Initial conditions'),
    sS8.root, sNs.root,
    approx('Gaussian random field with BBKS transfer function (no baryon wiggles), Zel\'dovich displacements at z = 49.'),
    el('h3', {}, 'Dark matter'),
    dm, wdmBox, mondBox,
    needsRebuild,
    el('div', { class: 'row' }, rebuild, reset),
    approx('Box: (100 Mpc/h)³ comoving, 60³ particles, 64³ force mesh → structure below ~1.5 Mpc/h (galaxy scale) is not resolved; each particle weighs ~4×10¹¹ M☉/h.'),
  );
  app.on('state', () => { if (P.visible && app.state.steps % 4 === 0) chart(); });
  app.on('rebuild', () => {
    const q = app.params;
    sH0.set(q.H0); sOm.set(q.Om); sOL.set(q.OL); sS8.set(q.sigma8); sNs.set(q.ns); sW.set(q.wdmKeV); sA0.set(q.mondA0); dm.value = q.dm; seed.value = q.seed; showModel();
    setTimeout(chart, 0);
  });
  app.on('params', () => { sH0.set(app.params.H0); sOm.set(app.params.Om); sOL.set(app.params.OL); sA0.set(app.params.mondA0); });
  const origShow = P.show.bind(P);
  P.show = () => { origShow(); chart(); };
  return P;
}
