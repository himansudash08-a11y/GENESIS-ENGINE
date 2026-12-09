import { App } from '../app';
import { Panel, el, button, slider, approx, lineChart, toast } from '../ui/ui';
import { GALAXIES, galaxyCurve, missingMassScore, GalaxyKnobs, GalaxyDM } from '../science/galaxy';
import { hubbleScore, PLANCK, SHOES, HubbleKnobs } from '../science/hubble';
import { evaluate, Constants, OURS } from '../science/finetune';

const best = (id: string) => +(localStorage.getItem('genesis.best.' + id) ?? 0);
const saveBest = (id: string, s: number) => { if (s > best(id)) localStorage.setItem('genesis.best.' + id, String(Math.round(s))); };
const logSlider = (label: string, lo: number, hi: number, v: number, on: (x: number) => void, note?: string) =>
  slider({ label, min: Math.log10(lo), max: Math.log10(hi), step: 0.01, value: Math.log10(v), fmt: (x) => '×' + fmtMult(10 ** x), onInput: (x) => on(10 ** x), note });
const fmtMult = (m: number) => (m >= 100 || m < 0.01 ? m.toExponential(1) : m.toPrecision(3));

export function missions(app: App) {
  const menu = new Panel('missions', 'Mystery Missions', 'center');
  const mm = missingMass(app);
  const ht = hubbleTension(app);
  const ft = fineTuning(app);
  const cards: [string, string, string, Panel][] = [
    ['missingmass', '🌀 The Missing Mass', 'Galaxies spin too fast for their visible matter. Choose what holds them together and tune it until rotation curves come out flat.', mm],
    ['hubble', '📏 The Hubble Tension', 'The early universe says the expansion rate is ~67 km/s/Mpc; the nearby universe says ~73. Can you reconcile them without cheating?', ht],
    ['finetune', '⚛ Fine-Tuning', 'Nudge the constants of nature. Find every way a universe can fail to make stars, carbon or chemistry.', ft],
  ];
  const list = el('div');
  const render = () => {
    list.innerHTML = '';
    for (const [id, title, desc, panel] of cards) {
      const b = button('Start mission', () => { menu.hide(); [mm, ht, ft].forEach((p) => p.hide()); panel.show(); }, { cls: 'btn primary' });
      list.append(el('div', { class: 'mission-card' }, el('h3', {}, title, el('span', { class: 'note', style: 'float:right' }, `best score ${best(id)}/100`)), el('p', { class: 'science' }, desc), b));
    }
  };
  render();
  menu.body.append(el('p', { class: 'science' }, 'Three open problems in real physics. Each mission explains what is actually known and scores how well your universe fits. Scores are game mechanics built on simplified models — every simplification is labelled.'), list);
  const show = menu.show.bind(menu);
  menu.show = () => { render(); show(); };
  return { menu, mm, ht, ft };
}

function scoreBox() {
  const s = el('div', { class: 'score', 'aria-live': 'polite' }, '0');
  return s;
}

// ---------------------------------------------------------------- Missing Mass
function missingMass(app: App): Panel {
  const P = new Panel('m-missingmass', 'Mission: The Missing Mass', 'right');
  const k: GalaxyKnobs = { dm: app.params.dm === 'mond' ? 'mond' : (app.params.dm as GalaxyDM), Om: app.params.Om, Ob: app.params.Ob, eps: 0.2, slope: 0, c: 10, a0: app.params.mondA0, wdmKeV: Math.max(app.params.wdmKeV, 0.5) };
  let gi = 1;
  const score = scoreBox();
  const breakdown = el('div', { class: 'note' });
  const cv = el('canvas', { class: 'chart', style: 'height:200px', role: 'img', 'aria-label': 'Galaxy rotation curve: model versus observed flat behaviour' });
  const galSel = el('select', { 'aria-label': 'Galaxy' }, ...GALAXIES.map((g, i) => el('option', { value: i }, g.name)));
  galSel.value = '1';
  galSel.addEventListener('change', () => { gi = +galSel.value; update(); });
  const dmSel = el('select', { 'aria-label': 'What holds galaxies together' },
    el('option', { value: 'cdm' }, 'Cold dark matter halo'), el('option', { value: 'wdm' }, 'Warm dark matter halo'),
    el('option', { value: 'none' }, 'Nothing (visible matter only)'), el('option', { value: 'mond' }, 'MOND (modified gravity)'));
  dmSel.value = k.dm;
  dmSel.addEventListener('change', () => { k.dm = dmSel.value as GalaxyDM; showKnobs(); update(); });
  const sOm = slider({ label: 'Ωm (total matter; Ωb = 0.049)', min: 0.06, max: 1, step: 0.01, value: k.Om, fmt: (v) => v.toFixed(2), onInput: (v) => { k.Om = v; update(); } });
  const sEps = slider({ label: 'Disk formation efficiency ε (Milky Way)', min: 0.02, max: 1, step: 0.01, value: k.eps, fmt: (v) => v.toFixed(2), onInput: (v) => { k.eps = v; update(); }, note: 'Fraction of a halo\'s baryons that end up in its disk.' });
  const sSl = slider({ label: 'Feedback slope (ε ∝ M_b^slope)', min: 0, max: 1, step: 0.01, value: k.slope, fmt: (v) => v.toFixed(2), onInput: (v) => { k.slope = v; update(); }, note: 'Supernova/black-hole feedback makes small galaxies less efficient.' });
  const sC = slider({ label: 'Halo concentration c', min: 3, max: 25, step: 0.5, value: k.c, fmt: (v) => v.toFixed(1), onInput: (v) => { k.c = v; update(); } });
  const sW = slider({ label: 'WDM mass (keV)', min: 0.3, max: 10, step: 0.1, value: k.wdmKeV, fmt: (v) => v.toFixed(1), onInput: (v) => { k.wdmKeV = v; update(); } });
  const sA = slider({ label: 'MOND a₀ (×1.2×10⁻¹⁰ m/s²)', min: 0.2, max: 4, step: 0.05, value: k.a0, fmt: (v) => v.toFixed(2), onInput: (v) => { k.a0 = v; update(); } });
  const halo = el('div', {}, sOm.root, sEps.root, sSl.root, sC.root, sW.root);
  const showKnobs = () => { halo.hidden = !(k.dm === 'cdm' || k.dm === 'wdm'); sW.root.hidden = k.dm !== 'wdm'; sA.root.hidden = k.dm !== 'mond'; };
  showKnobs();

  function update() {
    const g = GALAXIES[gi];
    const c = galaxyCurve(g, k);
    const series = [
      { x: c.r, y: c.target, color: '#ffffff', label: 'observed-like (flat, BTFR)', dash: [5, 4], band: c.target.map((v) => v * 0.12) },
      { x: c.r, y: c.vd, color: '#ffb45c', label: 'visible disk (Newton)' },
    ];
    if (k.dm === 'cdm' || k.dm === 'wdm') series.push({ x: c.r, y: c.vh, color: '#8b98bb', label: 'dark halo' });
    series.push({ x: c.r, y: c.vt, color: '#66e0ff', label: 'your model (total)' });
    lineChart(cv, series, { xLabel: 'radius (kpc)', yLabel: 'v (km/s)', yMin: 0 });
    const r = missingMassScore(k);
    score.textContent = `${r.total.toFixed(0)} / 100`;
    breakdown.innerHTML = '';
    breakdown.append(
      el('div', {}, `Galaxy fit: ${GALAXIES.map((gg, i) => `${gg.name.split(' ')[0]} ${r.gal[i].toFixed(0)}`).join(' · ')} → ${r.galaxyScore.toFixed(0)}`),
      el('div', { class: r.consistency.factor < 1 ? 'bad' : 'good' }, `Cosmic evidence ×${r.consistency.factor}: ${r.consistency.why}`),
    );
    saveBest('missingmass', r.total);
  }

  P.body.append(
    el('div', { class: 'row' }, el('span', {}, 'Score '), score), breakdown,
    el('div', { class: 'row' }, galSel), cv,
    el('h3', {}, 'What holds galaxies together?'), dmSel, halo, sA.root,
    el('div', { class: 'row' }, button('Apply this model to the 3D universe', () => {
      const dm = k.dm === 'none' ? 'mond' : k.dm;
      if (k.dm === 'none') { toast('"Nothing" has no 3D equivalent; showing baryons-only MOND instead. Set a₀ tiny for near-Newtonian.'); }
      app.rebuild({ dm, Om: k.Om, mondA0: k.a0, wdmKeV: k.wdmKeV }); app.setPlaying(true);
    })),
    approx('Galaxy-scale analytic model (the 3D sim cannot resolve single galaxies): exponential disk + NFW halo or MOND. Score: RMS deviation from the BTFR flat speed over 2–12 disk scale lengths, averaged over three galaxy sizes, times a factor for consistency with non-galaxy evidence. No adiabatic contraction, no gas disk, no bulge.'),
    el('h3', {}, 'The real science'),
    el('div', { class: 'science' },
      el('p', {}, 'In the 1970s Vera Rubin, Kent Ford and others measured how fast stars and gas orbit in spiral galaxies. Far from the centre, the speeds stay roughly constant instead of falling off as visible mass alone predicts. Many galaxies follow a tight empirical law, the baryonic Tully–Fisher relation: M_b ∝ v⁴.'),
      el('p', {}, 'Dark matter halos explain flat curves and also the CMB, lensing and the cosmic web. They need galaxy formation efficiency to depend on mass, which is the job of the "feedback slope". MOND predicts the Tully–Fisher law almost automatically, but it struggles with galaxy clusters and the CMB. Nobody has directly detected a dark matter particle. The question is open.'),
    ),
  );
  const show = P.show.bind(P);
  P.show = () => { show(); update(); };
  return P;
}

// ---------------------------------------------------------------- Hubble tension
function hubbleTension(app: App): Panel {
  const P = new Panel('m-hubble', 'Mission: The Hubble Tension', 'right');
  const k: HubbleKnobs = { Om: 0.315, fEDE: 0, ladderBias: 0 };
  const score = scoreBox();
  const out = el('dl', { class: 'kv' });
  const cv = el('canvas', { class: 'chart', style: 'height:170px', role: 'img', 'aria-label': 'Likelihood of H0 from the CMB and from the distance ladder' });
  const sF = slider({ label: 'Early dark energy: sound horizon shrink', min: 0, max: 0.12, step: 0.002, value: 0, fmt: (v) => (v * 100).toFixed(1) + '%', onInput: (v) => { k.fEDE = v; update(); }, note: 'Extra energy before recombination makes the sound horizon r_s smaller.' });
  const sB = slider({ label: 'Distance-ladder calibration error Δμ', min: -0.3, max: 0.15, step: 0.005, value: 0, fmt: (v) => (v >= 0 ? '+' : '') + v.toFixed(3) + ' mag', onInput: (v) => { k.ladderBias = v; update(); }, note: 'A hidden bias in Cepheid/supernova brightness calibration.' });
  const sOm = slider({ label: 'Ωm (late-time matter density)', min: 0.25, max: 0.38, step: 0.001, value: k.Om, fmt: (v) => v.toFixed(3), onInput: (v) => { k.Om = v; update(); } });
  let last = { h0cmb: 67.4, h0lad: 73 };
  function update() {
    const r = hubbleScore(k);
    last = r;
    score.textContent = `${r.total.toFixed(0)} / 100`;
    out.innerHTML = '';
    const row = (a: string, b: string, cls = '') => out.append(el('dt', {}, a), el('dd', { class: cls }, b));
    row('CMB-inferred H₀', `${r.h0cmb.toFixed(2)} ± ${PLANCK.sigma} km/s/Mpc`);
    row('Distance-ladder H₀', `${r.h0lad.toFixed(2)} ± ${SHOES.sigma} km/s/Mpc`);
    row('Tension', `${r.tension.toFixed(1)} σ`, r.tension > 3 ? 'bad' : r.tension < 1 ? 'good' : '');
    row('Plausibility cost', `EDE ${r.pEDE.toFixed(1)} · calibration ${r.pLad.toFixed(1)} · Ωm ${r.pOm.toFixed(1)}`);
    const xs = Array.from({ length: 200 }, (_, i) => 62 + i * 0.075);
    const g = (m: number, s: number) => xs.map((x) => Math.exp(-0.5 * ((x - m) / s) ** 2));
    lineChart(cv, [
      { x: xs, y: g(r.h0cmb, PLANCK.sigma), color: '#c38bff', label: 'early universe (CMB)' },
      { x: xs, y: g(r.h0lad, SHOES.sigma), color: '#ffb45c', label: 'late universe (ladder)' },
    ], { xLabel: 'H₀ (km/s/Mpc)', yLabel: 'likelihood', yMin: 0, yMax: 1.15, marker: app.params.H0 });
    saveBest('hubble', r.total);
  }
  P.body.append(
    el('div', { class: 'row' }, el('span', {}, 'Score '), score), out, cv,
    el('h3', {}, 'Try a fix'), sF.root, sB.root, sOm.root,
    el('div', { class: 'row' }, button('Adopt the compromise H₀ in the simulation', () => { const h = (last.h0cmb + last.h0lad) / 2; app.live({ H0: +h.toFixed(1) }); toast(`Simulation H₀ set to ${h.toFixed(1)} km/s/Mpc (changes the cosmic clock).`); update(); })),
    approx('θ* = r_s/D_M(z*) is calibrated to the Planck 2018 best fit (H₀ = 67.36, Ωm = 0.3153), so the standard model reproduces Planck by construction. r_s ∝ (Ωm h²)^−¼ × (1 − shrink) is a fitting approximation. The "plausibility costs" are our judgement-based penalties, not measurements. Score = 100·exp(−(tension² + costs)/10).'),
    el('h3', {}, 'The real science'),
    el('div', { class: 'science' },
      el('p', {}, 'Planck\'s CMB data with standard ΛCDM give H₀ = 67.4 ± 0.5 km/s/Mpc. The SH0ES distance ladder (Cepheids → type Ia supernovae) gives 73.0 ± 1.0. The two disagree at about 5σ.'),
      el('p', {}, 'Proposed explanations include new early-universe physics (for example early dark energy shrinking the sound horizon) or unrecognised measurement systematics. Some independent ladders (tip-of-the-red-giant-branch, JAGB) give values near 70. There is no consensus yet. Every known fix costs something elsewhere, which is why this score can\'t easily reach 100.'),
    ),
  );
  const show = P.show.bind(P);
  P.show = () => { show(); update(); };
  return P;
}

// ---------------------------------------------------------------- Fine tuning
function fineTuning(app: App): Panel {
  const P = new Panel('m-finetune', 'Mission: Fine-Tuning', 'right');
  const c: Constants = { ...OURS };
  const found = new Set<string>(JSON.parse(localStorage.getItem('genesis.ft.found') ?? '[]'));
  const score = scoreBox();
  const checks = el('ul', { style: 'list-style:none;padding:0;margin:6px 0' });
  const verdict = el('div', { 'aria-live': 'polite', style: 'font-weight:600' });
  const sliders = [
    logSlider('α — electromagnetism', 0.1, 300, 1, (v) => { c.alpha = v; update(); }),
    slider({ label: 'αs — strong nuclear force', min: 0.9, max: 1.1, step: 0.001, value: 1, fmt: (v) => '×' + v.toFixed(3), onInput: (v) => { c.alphaS = v; update(); }, note: 'Fine step: some effects appear at 0.5%.' }),
    logSlider('G — gravity', 0.01, 1e4, 1, (v) => { c.G = v; update(); }),
    logSlider('mₑ/mₚ — electron/proton mass ratio', 0.01, 1000, 1, (v) => { c.beta = v; update(); }),
    logSlider('Λ — cosmological constant', 0.001, 1e4, 1, (v) => { c.lambda = v; update(); }),
  ];
  function update() {
    const r = evaluate(c);
    checks.innerHTML = '';
    for (const k of r.checks) {
      if (!k.ok && !k.warn) found.add(k.id);
      checks.append(el('li', { style: 'margin:6px 0' },
        el('span', { class: k.ok ? 'good' : k.warn ? '' : 'bad', 'aria-label': k.ok ? 'pass' : 'fail' }, k.ok ? '✔ ' : k.warn ? '⚠ ' : '✘ '),
        el('b', {}, k.label), ` — ${k.value}`, found.has(k.id) ? el('span', { class: 'note' }, ' (failure found)') : null,
        el('div', { class: 'note' }, k.why, el('br'), el('i', {}, k.source))));
    }
    localStorage.setItem('genesis.ft.found', JSON.stringify([...found]));
    const nFail = 7;
    const s = Math.min(100, 12 * found.size + (r.habitable && found.size >= 4 ? 16 : 0));
    score.textContent = `${s} / 100`;
    verdict.textContent = r.habitable ? '🌱 Chemistry and long-lived stars are possible.' : !r.starsShine ? '🌑 No stars shine in this universe.' : '☠ Stars, but no chemistry as we know it.';
    verdict.className = r.habitable ? 'good' : 'bad';
    app.view.material.uniforms.uStar.value = r.starsShine ? 1 : 0.0;
    saveBest('finetune', s);
    progress.textContent = `Failure modes discovered: ${found.size}/${nFail}. Find at least 4, then return to a habitable universe for the bonus.`;
  }
  const progress = el('div', { class: 'note' });
  P.body.append(
    el('div', { class: 'row' }, el('span', {}, 'Score '), score), verdict, progress,
    ...sliders.map((s) => s.root),
    el('div', { class: 'row' },
      button('Reset to our universe', () => { Object.assign(c, OURS); sliders.forEach((s, i) => s.set(i === 1 ? 1 : 0)); update(); }),
      button('Apply Λ to the 3D sim', () => { const add = app.params.OL * (c.lambda - 1); app.send({ type: 'darkEnergy', amount: add - app.state.deltaOL }); app.setPlaying(true); toast(`Dark energy set to ${fmtMult(c.lambda)}× ours. Watch structure growth.`); })),
    checks,
    approx('A deliberately simplified stellar-ignition and chemistry model: power-law scalings normalised to our universe plus literature thresholds. Real conclusions depend on changing several constants at once, which can move these boundaries a lot (e.g. Adams 2019 review). In the 3D view, "no stars" removes the hot star-forming colours.'),
    el('h3', {}, 'The real science'),
    el('div', { class: 'science' },
      el('p', {}, 'Some properties of our universe seem sensitive to the values of the constants, such as the carbon-producing Hoyle resonance and the binding of deuterium. Other properties are surprisingly robust. Stars, for example, can exist for a wide range of constants.'),
      el('p', {}, 'Whether this "fine-tuning" needs an explanation is debated. Proposed answers include a multiverse with anthropic selection, a deeper theory that fixes the constants, or the view that it is a selection effect or not a real puzzle. Physics has no agreed answer.'),
    ),
  );
  const show = P.show.bind(P);
  P.show = () => { show(); update(); };
  const hide = P.hide.bind(P);
  P.hide = () => { hide(); app.view.material.uniforms.uStar.value = 1; };
  return P;
}
