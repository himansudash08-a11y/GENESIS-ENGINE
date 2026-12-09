import { App } from '../app';
import { Panel, el, button, slider, approx, lineChart, sci, toast } from '../ui/ui';
import { FACTORS, defaultSettings, monteCarlo, stellarMass, MW_STELLAR, OBSERVABLE_OVER_BOX, MCResult } from '../science/drake';
import { RNG } from '../physics/rng';

export function greatSilence(app: App) {
  const P = new Panel('silence', 'The Great Silence', 'right');
  const s = defaultSettings();
  let res: MCResult | null = null;
  let realisation = 0;
  const out = el('dl', { class: 'kv', 'aria-live': 'polite' });
  const hist = el('canvas', { class: 'chart', role: 'img', 'aria-label': 'Distribution of the number of civilisations per galaxy across Monte Carlo draws' });
  const map = el('canvas', { class: 'chart', style: 'height:220px', role: 'img', 'aria-label': 'Fermi map: projected halos with civilisations marked in green' });
  const showCivs = el('input', { type: 'checkbox', checked: true, id: 'civ3d' });

  const ctrls = el('div');
  let group = '';
  const refs: [string, ReturnType<typeof slider>, ReturnType<typeof slider>][] = [];
  for (const f of FACTORS) {
    if (f.filter !== group) { group = f.filter; ctrls.append(el('h3', {}, group)); }
    const c = slider({ label: f.label + (f.unit ? ` (${f.unit})` : ''), min: f.min, max: f.max, step: 0.1, value: f.center, fmt: (v) => '10^' + v.toFixed(1), onInput: (v) => { s[f.key].center = v; run(); }, note: f.note });
    const w = slider({ label: '  uncertainty (orders of magnitude)', min: 0, max: Math.min(20, f.max - f.min), step: 0.5, value: f.width, fmt: (v) => '±' + (v / 2).toFixed(1) + ' dex', onInput: (v) => { s[f.key].width = v; run(); } });
    w.root.style.marginTop = '-4px';
    ctrls.append(c.root, w.root);
    refs.push([f.key, c, w]);
  }

  function galaxiesFromHalos(): number {
    const h = app.params.H0 / 100;
    return app.halos.reduce((t, x) => t + stellarMass(x.mass, h) / MW_STELLAR, 0);
  }

  function run() {
    const gal = galaxiesFromHalos();
    res = monteCarlo(s, 4000, app.params.seed + ':drake', Math.max(gal, 1e-9));
    out.innerHTML = '';
    const row = (k: string, v: string, cls = '') => out.append(el('dt', {}, k), el('dd', { class: cls }, v));
    row('Median N per Milky Way', sci(res.medianN, 1));
    row('Mean N per Milky Way', sci(res.meanN, 1));
    row('P(alone in our galaxy)', (100 * res.pAloneGalaxy).toFixed(1) + '%');
    row('P(no one else in this box)', gal > 0 ? (100 * res.pAloneBox).toFixed(1) + `% (${sci(gal, 1)} MW-equivalents)` : 'find halos first (H)');
    row('P(alone in observable universe)', gal > 0 ? (100 * res.pAloneObservable).toFixed(1) + '%' : '—');
    // histogram of log10 N
    const lo = -30, hi = 8, nb = 76;
    const counts = new Array(nb).fill(0);
    for (const v of res.logN) { const b = Math.floor(((v - lo) / (hi - lo)) * nb); if (b >= 0 && b < nb) counts[b]++; }
    const xs = counts.map((_, i) => lo + ((i + 0.5) * (hi - lo)) / nb);
    lineChart(hist, [{ x: xs, y: counts.map((c) => c / res!.logN.length), color: '#6ef0a0', label: 'share of draws' }], { xLabel: 'log₁₀ N (civilisations per galaxy)', yLabel: 'fraction', yMin: 0, marker: 0 });
    placeCivs();
  }

  /** One random realisation: Poisson-sample civilisations into each halo using one Monte Carlo draw. */
  function placeCivs() {
    if (!res) return;
    const rng = new RNG(`${app.params.seed}:civ:${realisation}`);
    const d = Math.floor(rng.next() * res.logN.length);
    const Ngal = Math.pow(10, res.logN[d]);
    const h = app.params.H0 / 100;
    const civs: { x: number; y: number; z: number; age: number }[] = [];
    for (const halo of app.halos) {
      const k = rng.poisson((Ngal * stellarMass(halo.mass, h)) / MW_STELLAR);
      for (let i = 0; i < Math.min(k, 50) && civs.length < 3000; i++)
        civs.push({ x: halo.cx + rng.gauss() * halo.rms * 0.6, y: halo.cy + rng.gauss() * halo.rms * 0.6, z: halo.cz + rng.gauss() * halo.rms * 0.6, age: rng.next() });
    }
    app.view.setCivs(showCivs.checked && P.visible ? civs : []);
    drawMap(civs, Ngal);
  }

  function drawMap(civs: { x: number; y: number }[], Ngal: number) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = map.clientWidth || 330, H = map.clientHeight || 220;
    map.width = W * dpr; map.height = H * dpr;
    const c = map.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#050916'; c.fillRect(0, 0, W, H);
    const S = Math.min(W, H) - 20, ox = (W - S) / 2, oy = 10;
    c.strokeStyle = '#26314d'; c.strokeRect(ox, oy, S, S);
    for (const h of app.halos) {
      const r = Math.max(1, Math.cbrt(h.n) * 0.5);
      c.fillStyle = '#5a6a95'; c.beginPath(); c.arc(ox + h.cx * S, oy + h.cy * S, r, 0, 7); c.fill();
    }
    c.fillStyle = '#6ef0a0';
    for (const v of civs) { c.beginPath(); c.arc(ox + (v.x - Math.floor(v.x)) * S, oy + (v.y - Math.floor(v.y)) * S, 2.2, 0, 7); c.fill(); }
    // "you are here" stand-in: smallest found halo (Local-Group-like masses are below resolution)
    const lg = app.halos[app.halos.length - 1];
    if (lg) { c.strokeStyle = '#ffb45c'; c.beginPath(); c.arc(ox + lg.cx * S, oy + lg.cy * S, 6, 0, 7); c.stroke(); c.fillStyle = '#ffb45c'; c.font = '10px system-ui'; c.fillText('us (stand-in)', ox + lg.cx * S + 8, oy + lg.cy * S + 3); }
    c.fillStyle = '#c8d3ea'; c.font = '11px system-ui';
    c.fillText(`one realisation: N = ${sci(Ngal, 1)} per galaxy → ${civs.length}${civs.length >= 3000 ? '+' : ''} civilisations shown`, 8, H - 4);
    if (!app.halos.length) c.fillText('No halos yet: play the simulation and press H.', ox + 10, oy + 20);
  }

  P.body.append(
    el('div', { class: 'science' }, el('p', {}, 'If the galaxy is old and vast, where is everybody? Set your beliefs about each step from dead rock to a radio-loud civilisation. Wide uncertainty is the honest default.')),
    out, hist,
    el('h3', {}, 'Fermi Map (projection of this simulated box)'), map,
    el('div', { class: 'row' }, button('🎲 Another realisation', () => { realisation++; placeCivs(); }), el('label', {}, showCivs, ' show in 3D')),
    approx('Each halo is given 1% of its mass in stars, and civilisations scale with stellar mass relative to the Milky Way (6×10¹⁰ M☉). Steady state: no cosmic time evolution, no light-travel delay. The "observable universe" figure just multiplies the box by ' + sci(OBSERVABLE_OVER_BOX, 1) + '. Distributions are log-uniform; default ranges are our own, loosely inspired by Sandberg, Drexler & Ord (2018).'),
    ctrls,
    el('div', { class: 'row' }, button('Reset to defaults', () => { Object.assign(s, defaultSettings()); refs.forEach(([k, c, w]) => { c.set(s[k].center); w.set(s[k].width); }); toast('Drake settings reset.'); run(); })),
    el('h3', {}, 'The real science'),
    el('div', { class: 'science' },
      el('p', {}, 'Frank Drake wrote his equation in 1961 to organise the questions, not to answer them. Today the astronomical factors are well measured: planets are common. The biological factors are unknown, possibly by dozens of orders of magnitude.'),
      el('p', {}, 'Sandberg, Drexler & Ord (2018) showed that once you take that uncertainty seriously, a large probability of being alone follows naturally, and the "paradox" largely dissolves. A "Great Filter" (Hanson 1996) is any step that almost nobody passes. Whether it lies behind us or ahead of us is unknown.'),
    ),
  );
  showCivs.addEventListener('change', placeCivs);
  app.on('halos', () => { if (P.visible) run(); });
  const show = P.show.bind(P);
  P.show = () => { show(); if (!app.halos.length) app.findHalos(); run(); };
  const hide = P.hide.bind(P);
  P.hide = () => { hide(); app.view.setCivs([]); };
  return P;
}
