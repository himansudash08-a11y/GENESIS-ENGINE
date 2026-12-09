import type { App } from '../app';
import { Panel, el, button, approx, lineChart, toast, slider } from '../ui/ui';
import { cmbDl, cmbMap } from '../science/cmb';
import { SimParams, DEFAULT_PARAMS, paramsToHash } from '../physics/params';

// ------------------------------------------------------------------ (a) CMB viewer
function cmbViewer(app: App) {
  const P = new Panel('cmb', 'Cosmic Microwave Background (toy)', 'right');
  const map = el('canvas', { style: 'width:100%;aspect-ratio:1;display:block;border-radius:6px;image-rendering:pixelated', role: 'img', 'aria-label': 'Simulated 20 by 20 degree patch of CMB temperature' });
  const spec = el('canvas', { class: 'chart', style: 'height:170px', role: 'img', 'aria-label': 'CMB angular power spectrum D_ell' });
  const info = el('div', { class: 'note', 'aria-live': 'polite' });
  let ob = app.params.Ob;
  const sOb = slider({ label: 'Ωb (baryons) — try 0.02 vs 0.08', min: 0.01, max: 0.15, step: 0.001, value: ob, fmt: (v) => v.toFixed(3), onInput: (v) => { ob = v; draw(); } });
  function draw() {
    const p = { H0: app.params.H0, Om: app.params.dm === 'mond' ? app.params.Ob : app.params.Om, Ob: ob, ns: app.params.ns, sigma8: app.params.sigma8 };
    const n = 256;
    const m = cmbMap(p, app.params.seed, n, 20);
    let s2 = 0; for (const v of m) s2 += v * v;
    const rms = Math.sqrt(s2 / m.length);
    map.width = n; map.height = n;
    const c = map.getContext('2d')!, img = c.createImageData(n, n);
    for (let i = 0; i < m.length; i++) {
      const t = Math.max(-1, Math.min(1, m[i] / (3 * rms)));
      // Planck-like diverging map: blue → white-ish → orange/red
      const r = t > 0 ? 255 : 255 * (1 + t * 0.85), g = t > 0 ? 255 * (1 - t * 0.6) : 255 * (1 + t * 0.6), b = t > 0 ? 255 * (1 - t * 0.9) : 255;
      img.data.set([r * (0.55 + 0.45 * Math.abs(t)), g * (0.55 + 0.45 * Math.abs(t)), b * (0.55 + 0.45 * Math.abs(t)), 255], 4 * i);
    }
    c.putImageData(img, 0, 0);
    const ells = Array.from({ length: 250 }, (_, i) => 2 + i * 8);
    const fid = { H0: 67.36, Om: 0.3153, Ob: 0.0493, ns: 0.965, sigma8: 0.81 };
    lineChart(spec, [
      { x: ells, y: ells.map((l) => cmbDl(l, p)), color: '#ffb45c', label: 'this universe (toy)' },
      { x: ells, y: ells.map((l) => cmbDl(l, fid)), color: '#8b98bb', label: 'toy at Planck params', dash: [4, 3] },
    ], { xLabel: 'multipole ℓ (≈ 180°/angle)', yLabel: 'D_ℓ (µK²)', yMin: 0 });
    let pk = 0, best = 0; for (const l of ells) { const d = cmbDl(l, p); if (l < 400 && d > best) { best = d; pk = l; } }
    info.textContent = `First acoustic peak at ℓ ≈ ${pk} (Planck measures ≈ 220). Map RMS ≈ ${rms.toFixed(0)} µK (real sky ≈ 100 µK).`;
  }
  P.body.append(map, info, spec, sOb.root,
    approx('Toy spectrum shaped by eye to resemble Planck\'s TT spectrum; not computed with a Boltzmann code. Peak spacing follows our θ* model (H₀, Ωm), odd/even peak heights follow Ωb h², tilt follows nₛ. Flat-sky 20°×20° Gaussian patch; no lensing, foregrounds or polarisation. The dashed curve is the same toy at Planck parameters — not data.'),
    el('div', { class: 'science' }, el('p', {}, 'The CMB is light released 380,000 years after the Big Bang. Its hot and cold spots are sound waves frozen in the early plasma. The angle of the first peak measures the geometry and expansion of the universe, and the ratio of odd to even peaks weighs the ordinary matter. These are the same seeds that grow into the cosmic web you see in the box.')));
  const show = P.show.bind(P);
  P.show = () => { show(); setTimeout(draw, 0); };
  app.on('params', () => P.visible && draw());
  app.on('rebuild', () => P.visible && draw());
  return P;
}

// ------------------------------------------------------------------ (b) multiverse comparison
function multiverse(app: App) {
  const P = new Panel('multiverse', 'Multiverse: side by side', 'center');
  const cvA = el('canvas', { style: 'width:100%;aspect-ratio:1;border-radius:6px;background:#000', role: 'img', 'aria-label': 'Universe A projected density' });
  const cvB = el('canvas', { style: 'width:100%;aspect-ratio:1;border-radius:6px;background:#000', role: 'img', 'aria-label': 'Universe B projected density' });
  const capA = el('div', { class: 'note' }), capB = el('div', { class: 'note' });
  const status = el('div', { class: 'note', 'aria-live': 'polite' });
  const variants: [string, Partial<SimParams>][] = [
    ['Warm dark matter (0.1 keV)', { dm: 'wdm', wdmKeV: 0.1 }], ['No dark matter + MOND', { dm: 'mond' }], ['Einstein–de Sitter (Ωm=1, ΩΛ=0)', { Om: 1, OL: 0 }],
    ['Dark-energy dominated (ΩΛ=2)', { OL: 2 }], ['Lumpier start (σ₈ = 1.5)', { sigma8: 1.5 }], ['Smoother start (σ₈ = 0.4)', { sigma8: 0.4 }], ['Blue tilt (nₛ = 1.15)', { ns: 1.15 }], ['Low matter (Ωm = 0.1)', { Om: 0.1, OL: 0.9 }],
  ];
  const sel = el('select', { 'aria-label': 'Universe B variant' }, ...variants.map(([n], i) => el('option', { value: i }, n)));
  let w: Worker | null = null;
  function draw(cv: HTMLCanvasElement, img: Float32Array) {
    const n = Math.sqrt(img.length);
    cv.width = n; cv.height = n;
    const c = cv.getContext('2d')!, d = c.createImageData(n, n);
    let mean = 0; for (const v of img) mean += v; mean /= img.length;
    for (let i = 0; i < img.length; i++) {
      const t = Math.min(1, Math.max(0, (Math.log10((img[i] + 0.3) / mean) + 0.6) / 2.2));
      d.data.set([255 * Math.min(1, t * 1.6), 255 * Math.max(0, t * 1.3 - 0.35), 255 * Math.max(0.25 * (1 - t), t * t * 1.0), 255], 4 * i);
    }
    c.putImageData(d, 0, 0);
  }
  function run() {
    w?.terminate();
    const base: SimParams = { ...app.params, nPart: 40 };
    const v = variants[+sel.value];
    const B: SimParams = { ...base, ...v[1] } as SimParams;
    capA.textContent = `A: this universe (${app.params.dm.toUpperCase()}, Ωm ${base.Om}, ΩΛ ${base.OL}, σ₈ ${base.sigma8})`;
    capB.textContent = `B: ${v[0]}`;
    w = new Worker(new URL('../multiverse.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e) => {
      const { a, imgs, sig } = e.data;
      draw(cvA, imgs[0]); draw(cvB, imgs[1]);
      status.textContent = `z = ${(1 / a - 1).toFixed(2)} · clumpiness σδ: A ${sig[0].toFixed(2)} vs B ${sig[1].toFixed(2)}${a >= 1 ? ' · done' : ''}`;
    };
    w.postMessage({ A: base, B });
  }
  P.body.append(
    el('div', { class: 'row' }, el('span', {}, 'Compare this universe with: '), sel, button('▶ Run both from the Big Bang', run, { cls: 'btn primary' })),
    el('div', { class: 'grid2' }, el('div', {}, cvA, capA), el('div', {}, cvB, capB)), status,
    approx('Both universes use the same seed (same initial random phases), 40³ particles each, projected through the full box depth. Lower resolution than the main view.'),
  );
  const hide = P.hide.bind(P);
  P.hide = () => { hide(); w?.terminate(); w = null; };
  return P;
}

// ------------------------------------------------------------------ (c) gallery
export const PRESETS: { name: string; blurb: string; p: Partial<SimParams> }[] = [
  { name: 'Our Universe', blurb: 'Planck 2018 ΛCDM. The benchmark.', p: {} },
  { name: 'Einstein–de Sitter', blurb: 'Ωm = 1, no dark energy: the textbook universe before 1998.', p: { Om: 1, OL: 0 } },
  { name: 'Closed & Doomed', blurb: 'ΩΛ = 3, Ωm = 0.31: strongly closed. Starting from a Big Bang it recollapses at a ≈ 0.13 before Λ can take over (the Λ-dominated branch of this model never had a Big Bang at all).', p: { Om: 0.31, OL: 3 } },
  { name: 'Big Crunch', blurb: 'Ωm = 2 and Λ < 0: expansion halts and reverses (watch a(t)).', p: { Om: 2, OL: -0.4 } },
  { name: 'Dark Energy Takeover', blurb: 'Flat, Ωm = 0.08, ΩΛ = 0.92: acceleration starts early and the web freezes young.', p: { Om: 0.08, Ob: 0.013, OL: 0.92 } },
  { name: 'Warm Dark Matter', blurb: '0.15 keV thermal relic: smooth filaments, few small halos.', p: { dm: 'wdm', wdmKeV: 0.15 } },
  { name: 'MOND Universe', blurb: 'No dark matter; baryons with boosted gravity (toy).', p: { dm: 'mond' } },
  { name: 'Lumpy Universe', blurb: 'σ₈ = 1.6: twice the initial ripple amplitude. Early clusters.', p: { sigma8: 1.6 } },
  { name: 'Smooth Universe', blurb: 'σ₈ = 0.3: barely any structure by today.', p: { sigma8: 0.3 } },
  { name: 'Blue-Tilted', blurb: 'nₛ = 1.2: extra small-scale power, a swarm of small halos.', p: { ns: 1.2 } },
  { name: 'SH0ES Universe', blurb: 'H₀ = 73: same physics with a faster clock, so the universe is younger.', p: { H0: 73.04 } },
  { name: 'Baryons Only', blurb: 'No dark matter, Newtonian gravity: where we would be without it.', p: { dm: 'mond', mondA0: 0.0001 } },
];

function gallery(app: App) {
  const P = new Panel('gallery', 'Gallery: 12 universes', 'center');
  const g = el('div', { class: 'gallery' });
  PRESETS.forEach((pr, i) => {
    g.append(button('', () => {
      const p: SimParams = { ...DEFAULT_PARAMS, seed: app.params.seed, ...pr.p } as SimParams;
      app.params = p;
      history.replaceState(null, '', paramsToHash(p));
      app.rebuild();
      app.setPlaying(true);
      P.hide();
      toast(`${pr.name}: ${pr.blurb}`, 6000);
    }, { cls: 'btn', title: pr.blurb }));
    const b = g.lastElementChild as HTMLElement;
    b.append(el('b', {}, `${i + 1}. ${pr.name}`), el('small', {}, pr.blurb));
  });
  P.body.append(el('p', { class: 'science' }, 'Each preset keeps your current seed, so the same initial ripples grow under different laws. These are scenarios, not claims about which universe is real.'), g);
  return P;
}

export function stretch(app: App) {
  const cmb = cmbViewer(app), mv = multiverse(app), gal = gallery(app);
  app.addTool(button('🌡 CMB', () => cmb.toggle(), { key: 'C', title: 'Cosmic microwave background viewer (C)' }));
  app.addTool(button('🪞 Multiverse', () => mv.toggle(), { key: 'U', title: 'Side-by-side universes (U)' }));
  app.addTool(button('🖼 Gallery', () => gal.toggle(), { key: 'Y', title: '12 preset universes (Y)' }));
  return { cmb, mv, gal, shortcuts: { c: () => cmb.toggle(), u: () => mv.toggle(), y: () => gal.toggle() } as Record<string, () => void> };
}
