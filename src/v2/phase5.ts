import { el, button, slider, Panel, toast } from '../ui/ui';
import type { V2Ctx } from './index';
import { tag, block, download } from './ui2';
import { getLang } from './i18n';
import { MUSEUM, Exhibit, sigma8SameEarly, SAME_EARLY } from './content/museum';
import { evaluate, OURS } from '../science/finetune';
import { DEFAULT_PARAMS, SimParams } from '../physics/params';
import { E } from '../physics/cosmology';
import { decelerationQ } from './science/epochs';
import { musicPlan, pickNote, midiToHz, encodeGif, GifFrame } from './media';
import { recordCanvas } from './phase2';
import { RNG } from '../physics/rng';

export function installPhase5(ctx: V2Ctx) {
  museum(ctx);
  multiverse4(ctx);
  recorder(ctx);
  music(ctx);
  pwa(ctx);
}

// ------------------------------------------------------------------ Universe Museum
function museum({ v2 }: V2Ctx) {
  const { app } = v2;
  const P = new Panel('v2-museum', 'Universe Museum', 'center');
  const grid = el('div', { class: 'v2-museum' });
  const detail = el('div', { class: 'v2-exhibit', 'aria-live': 'polite' });
  let dimmed: number | null = null;
  const restoreLook = () => { if (dimmed !== null) { app.view.material.uniforms.uBright.value = dimmed; dimmed = null; } };
  const open = (x: Exhibit) => {
    restoreLook();
    const p = exhibitParams(x, app.params.seed);
    app.rebuild(p);
    const once = () => { app.off('ready', once); app.setPlaying(true); };
    app.on('ready', once);
    if (x.look === 'dim') { dimmed = app.view.material.uniforms.uBright.value; app.view.material.uniforms.uBright.value = dimmed! * 0.22; }
    const hi = getLang() === 'hi';
    detail.innerHTML = '';
    const ft = x.constants ? evaluate({ ...OURS, ...x.constants }) : null;
    detail.append(
      el('h3', {}, `${x.icon} ${hi ? x.hi : x.name} `, tag(x.trust)),
      el('p', {}, el('b', {}, 'What it is: '), x.what),
      el('p', {}, el('b', {}, 'What to watch: '), x.watch),
      SAME_EARLY.has(x.id) ? el('p', { class: 'v2-muted' }, `σ₈ set to ${p.sigma8.toFixed(2)} so the early-universe ripples match ours (as the CMB would fix them): σ₈ × ratio of linear growth factors. `, tag('MODEL')) : '',
      ft ? el('ul', {}, ...ft.checks.slice(0, 3).map((c) => el('li', { class: c.ok ? 'ok' : 'bad' }, `${c.ok ? '✔' : '✘'} ${c.label}: ${c.value}`))) : '',
      el('p', { class: 'v2-muted' }, el('b', {}, 'Honestly: '), x.honest),
      el('div', { class: 'v2-row' }, button('Close and watch', () => P.hide(), { cls: 'btn primary' }), button('↺ Back to our universe', () => open(MUSEUM[0]))),
    );
    v2.track('museum', x.id);
    v2.announce(`${x.name} loaded.`);
  };
  MUSEUM.forEach((x, i) => {
    const b = button('', () => open(x), { cls: 'btn v2-exhibit-btn', title: x.what });
    b.append(el('span', { class: 'ico' }, x.icon), el('b', {}, `${i + 1}. ${x.name}`), el('small', {}, x.what.split('. ')[0] + '.'), tag(x.trust));
    grid.append(b);
  });
  app.on('rebuild', () => { /* any other rebuild ends the "dim" look */ setTimeout(() => { if (dimmed !== null && !detail.textContent?.includes('ignite')) restoreLook(); }, 0); });
  P.body.append(
    el('p', {}, `${MUSEUM.length} universes, one click each. Every exhibit keeps your current seed, so the same initial ripples grow under different laws. Each one says plainly what is measured, what is a model and what is pure “what if”.`),
    grid, detail,
  );
  const hide = P.hide.bind(P);
  P.hide = () => hide();
  v2.explore({ id: 'museum', icon: '🏛', label: () => (getLang() === 'hi' ? 'ब्रह्मांड संग्रहालय' : `Universe Museum (${MUSEUM.length})`), group: 'Content & sharing', open: () => P.show() });
  v2.addCommand({ id: 'museum', label: `🏛 Universe Museum: ${MUSEUM.length} one-click universes`, cat: 'panel', keywords: 'presets gallery examples', run: () => P.show() });
  MUSEUM.forEach((x) => v2.addCommand({ id: 'museum.' + x.id, label: `🏛 ${x.name}`, cat: 'preset', keywords: 'preset museum ' + x.what, run: () => { P.show(); open(x); } }));
}

/** Full parameters for an exhibit, with σ8 derived from "same early ripples" where that is the fair comparison. */
export function exhibitParams(x: Exhibit, seed: string): SimParams {
  const p = { ...DEFAULT_PARAMS, seed, ...x.params } as SimParams;
  if (SAME_EARLY.has(x.id)) p.sigma8 = Math.round(sigma8SameEarly(p) * 1000) / 1000;
  if (p.w === -1) delete p.w;
  return p;
}

// ------------------------------------------------------------------ multiverse: up to 4 universes in lock-step
function multiverse4({ v2 }: V2Ctx) {
  const { app } = v2;
  const P = new Panel('v2-mv4', 'Multiverse (up to 4)', 'center');
  const choices: [string, string, Partial<SimParams>][] = [
    ['this', 'This universe (current settings)', {}],
    ...MUSEUM.map((m) => [m.id, m.name, m.params] as [string, string, Partial<SimParams>]),
  ];
  const sels = [0, 1, 2, 3].map((i) => {
    const s = el('select', { 'aria-label': `Universe ${i + 1}` }, ...(i >= 2 ? [el('option', { value: '' }, '(none)')] : []), ...choices.map(([id, n]) => el('option', { value: id }, n)));
    s.value = ['this', 'no-dm', 'de3', 'wdm'][i];
    return s;
  });
  const grid = el('div', { class: 'v2-mv4' });
  const status = el('div', { class: 'note', 'aria-live': 'polite' });
  let w: Worker | null = null, cells: { cv: HTMLCanvasElement; cap: HTMLElement }[] = [];
  const draw = (cv: HTMLCanvasElement, img: Float32Array) => {
    const n = Math.sqrt(img.length);
    cv.width = n; cv.height = n;
    const c = cv.getContext('2d')!, d = c.createImageData(n, n);
    const sm = blur(blur(img, n), n);
    let mean = 0; for (const v of sm) mean += v; mean /= sm.length;
    for (let i = 0; i < sm.length; i++) {
      const t = Math.min(1, Math.max(0, (Math.log10((sm[i] + 0.05 * mean) / mean) + 0.7) / 2.2));
      d.data.set([255 * Math.min(1, t * 1.6), 255 * Math.max(0, t * 1.3 - 0.35), 255 * Math.max(0.25 * (1 - t), t * t), 255], 4 * i);
    }
    c.putImageData(d, 0, 0);
  };
  const start = () => {
    w?.terminate();
    const picked = sels.map((s) => s.value).filter(Boolean);
    const params = picked.map((id) => ({ ...(id === 'this' ? app.params : exhibitParams(MUSEUM.find((m) => m.id === id)!, app.params.seed)), seed: app.params.seed, nPart: app.testMode ? 12 : picked.length > 2 ? 32 : 40, ...(app.testMode ? { grid: 16 } : { grid: 32 }) }) as SimParams);
    grid.innerHTML = ''; grid.dataset.n = String(params.length);
    cells = params.map((_, i) => {
      const cv = el('canvas', { role: 'img', 'aria-label': `Universe ${i + 1}: projected density` }), cap = el('div', { class: 'note' }, choices.find((c) => c[0] === picked[i])![1]);
      grid.append(el('div', {}, cv, cap));
      return { cv, cap };
    });
    w = new Worker(new URL('./mv4.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e) => {
      const { a, imgs, sig, halted, done } = e.data as { a: number; imgs: Float32Array[]; sig: number[]; halted: boolean[]; done: boolean };
      imgs.forEach((img, i) => { draw(cells[i].cv, img); cells[i].cap.textContent = `${choices.find((c) => c[0] === picked[i])![1]} · σδ ${sig[i].toFixed(2)}${halted[i] ? ' · halted (turnaround)' : ''}`; });
      status.textContent = `All universes at the same moment: a = ${a.toFixed(3)}, z = ${(1 / a - 1).toFixed(2)}${done ? ' · done' : ''}`;
    };
    w.postMessage({ type: 'start', params, dlna: 0.06, aMax: +aMaxSel.value });
    v2.track('multiverse');
  };
  const aMaxSel = el('select', { 'aria-label': 'Run until' }, el('option', { value: '1' }, 'today (a = 1)'), el('option', { value: '3' }, 'far future (a = 3)'));
  P.body.append(
    tag('MODEL', 'Same seed, same physics code; lower resolution than the main view.'),
    el('div', { class: 'v2-row', style: 'flex-wrap:wrap' }, ...sels.map((s, i) => el('label', {}, `${i + 1}: `, s))),
    el('div', { class: 'v2-row' }, el('label', {}, 'Run until ', aMaxSel), button('▶ Run all from the Big Bang', start, { cls: 'btn primary' }), button('❚❚ Pause', () => w?.postMessage({ type: 'pause' })), button('▶ Resume', () => w?.postMessage({ type: 'resume' }))),
    status, grid,
    block('Synchronised time', 'MODEL', el('p', {}, 'Every universe takes exactly the same step in ln a, so all panels show the same cosmic moment (same scale factor) even though their clocks in years differ. Each universe uses the same seed, so differences come only from the laws you chose. 32³–40³ particles each, projected through the full depth.')),
  );
  const hide = P.hide.bind(P);
  P.hide = () => { hide(); w?.terminate(); w = null; };
  v2.explore({ id: 'mv4', icon: '🪟', label: () => 'Multiverse (up to 4)', group: 'Content & sharing', open: () => P.show() });
  v2.addCommand({ id: 'mv4', label: '🪟 Multiverse: up to 4 universes side by side', cat: 'panel', keywords: 'compare side by side split', run: () => P.show() });
}

/** 3×3 box blur on a periodic n×n image. */
export function blur(img: Float32Array, n: number): Float32Array {
  const out = new Float32Array(img.length);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let s = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += img[((x + dx + n) % n) + n * ((y + dy + n) % n)];
    out[x + n * y] = s / 9;
  }
  return out;
}

// ------------------------------------------------------------------ recording (WebM video + GIF)
function recorder({ v2 }: V2Ctx) {
  const { app } = v2;
  const bar = el('div', { id: 'v2-rec', role: 'status', hidden: true });
  document.body.append(bar);
  let gif: { frames: GifFrame[]; w: number; h: number; every: number; k: number; max: number; cv: HTMLCanvasElement } | null = null;
  const P = new Panel('v2-recorder', 'Record video or GIF', 'right');
  let secs = 8;
  const startGif = () => {
    if (gif) return;
    const src = app.view.renderer.domElement;
    const W = 480, H = Math.round((480 * src.height) / src.width);
    const cv = el('canvas', { width: W, height: H });
    gif = { frames: [], w: W, h: H, every: 4, k: 0, max: Math.round(secs * 15), cv };
    bar.hidden = false; bar.textContent = '● Recording GIF…';
    if (!app.playing) app.setPlaying(true);
  };
  app.on('frame', () => {
    if (!gif) return;
    if (gif.k++ % gif.every) return;
    const c = gif.cv.getContext('2d', { willReadFrequently: true })!;
    c.drawImage(app.view.renderer.domElement, 0, 0, gif.w, gif.h);
    gif.frames.push({ rgba: c.getImageData(0, 0, gif.w, gif.h).data, delayCs: 7 });
    bar.textContent = `● Recording GIF… ${gif.frames.length}/${gif.max}`;
    if (gif.frames.length >= gif.max) {
      const g = gif; gif = null; bar.textContent = 'Encoding GIF…';
      setTimeout(() => {
        const bytes = encodeGif(g.frames, g.w, g.h);
        download(`genesis-${app.params.seed}.gif`, new Blob([bytes as BlobPart], { type: 'image/gif' }));
        bar.hidden = true; toast(`GIF saved (${(bytes.length / 1e6).toFixed(1)} MB).`);
      }, 30);
    }
  });
  const startVideo = () => {
    bar.hidden = false; bar.textContent = '● Recording video…';
    if (!app.playing) app.setPlaying(true);
    if (!recordCanvas(app.view.renderer.domElement, secs * 1000, `genesis-${app.params.seed}`, () => (bar.hidden = true))) bar.hidden = true;
    v2.track('video');
  };
  P.body.append(
    el('p', {}, 'Records exactly what the 3D view shows, while time runs. Fly the camera during recording, or combine with a cinematic camera path.'),
    slider({ label: 'Length', min: 2, max: 30, step: 1, value: secs, fmt: (v) => v + ' s', onInput: (v) => (secs = v) }).root,
    el('div', { class: 'v2-row' }, button('🎬 Record video (WebM)', startVideo, { cls: 'btn primary' }), button('🖼 Record GIF (480 px, 15 fps)', startGif)),
    el('p', { class: 'v2-muted' }, 'Video uses your browser\'s MediaRecorder (WebM; MP4 on Safari). GIFs are encoded in the page with a 256-colour palette and dithering. Nothing is uploaded.'),
  );
  v2.explore({ id: 'recorder', icon: '🎬', label: () => 'Record video / GIF', group: 'Content & sharing', open: () => P.show() });
  v2.addCommand({ id: 'recorder', label: '🎬 Record a video or GIF of the view', cat: 'panel', keywords: 'capture movie animation export', run: () => P.show() });
}

// ------------------------------------------------------------------ procedural music
function music({ v2 }: V2Ctx) {
  const { app, settings } = v2;
  let ac: AudioContext | null = null, master: GainNode | null = null, pad: OscillatorNode[] = [], padGain: GainNode | null = null, timer = 0, step = 0;
  const rng = new RNG('music');
  let prevSigma = 0, prevA = 0.02, growth = 0;
  app.on('state', (s: { a: number; sigma: number }) => {
    const dl = Math.log(s.a / prevA);
    if (dl > 1e-6) growth = 0.7 * growth + 0.3 * Math.max(0, (s.sigma - prevSigma) / dl) / Math.max(0.05, s.sigma);
    prevSigma = s.sigma; prevA = s.a;
  });
  const plan = () => {
    const p = app.params, a = app.state.a;
    const c = { H0: p.H0, Om: p.dm === 'mond' ? p.Ob : p.Om, OL: p.OL, w: p.w, Ok: app.state.Ok };
    const h = E(a, c), q = decelerationQ(a, c);
    return musicPlan({ a, sigma: app.state.sigma, growth, hubble: h, accel: q < 0, halos: app.halos.length });
  };
  const reverb = (ctx: AudioContext) => {
    const len = ctx.sampleRate * 2.5, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (rng.next() * 2 - 1) * Math.pow(1 - i / len, 3); }
    const cv = ctx.createConvolver(); cv.buffer = b; return cv;
  };
  const start = () => {
    if (ac) return;
    try { ac = new AudioContext(); } catch { toast('Audio is not available in this browser.'); settings.set('musicOn', false); return; }
    master = ac.createGain(); master.gain.value = settings.get('musicVolume') * 0.5;
    const rv = reverb(ac), wet = ac.createGain(); wet.gain.value = 0.5;
    master.connect(ac.destination); master.connect(rv); rv.connect(wet); wet.connect(ac.destination);
    padGain = ac.createGain(); padGain.gain.value = 0; padGain.connect(master);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(padGain);
    pad = [0, 7, 12].map((iv) => { const o = ac!.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiToHz(38 + iv); o.detune.value = (rng.next() - 0.5) * 12; o.connect(lp); o.start(); return o; });
    const loop = () => {
      if (!ac || !master) return;
      const pl = plan(), t = ac.currentTime;
      padGain!.gain.setTargetAtTime(pl.padLevel * 0.18, t, 1.5);
      pad.forEach((o, i) => o.frequency.setTargetAtTime(midiToHz(pl.root - 12 + [0, pl.scale[2], 12][i]), t, 2));
      lp.frequency.setTargetAtTime(400 + 2400 * pl.padLevel, t, 2);
      if (app.playing && rng.next() < pl.noteProb) note(midiToHz(pickNote(pl, rng.next())), 0.22, 1.8);
      if (step % 8 === 0) note(midiToHz(pl.root - 12), pl.bassLevel * 0.35, 2.5, 'sine');
      step++;
      timer = window.setTimeout(loop, 60000 / pl.bpm / 2);
    };
    loop();
    toast('🎵 Music on: tempo follows the expansion rate, mood turns minor when expansion accelerates, more notes when structure grows fast.', 6000);
  };
  const note = (f: number, vol: number, dur: number, type: OscillatorType = 'triangle') => {
    if (!ac || !master) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.value = f; o.connect(g); g.connect(master);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
  };
  const stop = () => { clearTimeout(timer); pad.forEach((o) => o.stop()); pad = []; ac?.close(); ac = null; master = null; };
  settings.on((s) => {
    if (s.musicOn && !ac) start(); else if (!s.musicOn && ac) stop();
    if (master && ac) master.gain.setTargetAtTime(s.musicVolume * 0.5, ac.currentTime, 0.1);
  });
  // a small volume/mute control in the HUD (new element, hidden until music is first turned on)
  const ctl = el('div', { id: 'v2-music', role: 'group', 'aria-label': 'Music' });
  const mute = button('🎵', () => settings.set('musicOn', !settings.get('musicOn')), { title: 'Procedural music on/off (Shift+M)' });
  const vol = el('input', { type: 'range', min: 0, max: 1, step: 0.05, 'aria-label': 'Music volume' });
  vol.value = String(settings.get('musicVolume'));
  vol.addEventListener('input', () => settings.set('musicVolume', +vol.value));
  ctl.append(mute, vol);
  document.body.append(ctl);
  const sync = () => { const on = settings.get('musicOn'); mute.textContent = on ? '🎵' : '🔇'; mute.setAttribute('aria-pressed', String(on)); ctl.classList.toggle('on', on); vol.value = String(settings.get('musicVolume')); };
  settings.on(sync); sync();
  window.addEventListener('keydown', (e) => { if (e.key === 'M' && e.shiftKey && !(e.target instanceof HTMLInputElement && e.target.type === 'text') && !(e.target instanceof HTMLTextAreaElement)) settings.set('musicOn', !settings.get('musicOn')); });
  v2.addCommand({ id: 'music', label: '🎵 Procedural music on/off', cat: 'setting', key: 'Shift+M', keywords: 'sound audio sonification song', run: () => settings.set('musicOn', !settings.get('musicOn')) });
}

// ------------------------------------------------------------------ PWA (installable, offline)
function pwa({ v2 }: V2Ctx) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || v2.app.testMode) return;
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { /* offline support unavailable: the app still works online */ });
  let deferred: any = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferred = e;
    v2.addCommand({ id: 'install', label: '📲 Install Genesis Engine as an app (works offline)', cat: 'action', keywords: 'pwa offline install app', run: () => { deferred?.prompt(); deferred = null; } });
    v2.explore({ id: 'install', icon: '📲', label: () => 'Install as app', group: 'App', open: () => { deferred?.prompt(); deferred = null; } });
  });
}
