import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { el, button, slider, Panel, toast } from '../ui/ui';
import type { V2Ctx } from './index';
import type { SimParams } from '../physics/params';
import { EPOCHS } from './science/epochs';
import { getLang, onLang } from './i18n';
import { UndoStack, pick, makeSlot, parseSaves, SaveSlot, aToX, TL, catmullRom, easeInOut, V3, CameraState } from './state';
import { seekTo } from './seek';
import { download } from './ui2';

export function installPhase2(ctx: V2Ctx) {
  timeline(ctx);
  undoRedo(ctx);
  saves(ctx);
  cameraPaths(ctx);
  photoMode(ctx);
}

// ------------------------------------------------------------------ cosmic timeline bar
function timeline({ v2, v2keys }: V2Ctx) {
  const { app, settings } = v2;
  const bar = el('div', { id: 'v2-timeline', role: 'toolbar', 'aria-label': 'Cosmic timeline: jump to an epoch' });
  const track = el('div', { class: 'tl-track' });
  const now = el('div', { class: 'tl-now', 'aria-hidden': 'true' });
  track.append(now);
  bar.append(track);
  document.body.append(bar);
  let card: HTMLElement | null = null;
  const fixedX: Record<string, number> = { inflation: TL.inflation, atoms: TL.atoms, heatdeath: TL.heat };
  const buttons: HTMLButtonElement[] = [];
  const render = () => {
    buttons.forEach((b) => b.remove()); buttons.length = 0;
    EPOCHS.forEach((ep, i) => {
      const x = fixedX[ep.id] ?? aToX(ep.a!);
      const name = getLang() === 'hi' ? ep.hi : ep.en;
      const b = el('button', { class: 'tl-ep' + (ep.inSim ? '' : ' out') + (['darkages', 'today', 'future'].includes(ep.id) ? ' key' : ''), style: `left:${(x * 100).toFixed(2)}%`, title: `${name} · ${ep.when}${ep.inSim ? '' : ' · outside the simulation (info)'} (${i + 1})`, 'aria-keyshortcuts': String(i + 1) }, name);
      b.addEventListener('click', () => choose(i));
      track.append(b);
      buttons.push(b);
    });
  };
  function choose(i: number) {
    const ep = EPOCHS[i];
    card?.remove();
    const name = getLang() === 'hi' ? ep.hi : ep.en;
    card = el('div', { class: 'tl-card', role: 'dialog', 'aria-label': name },
      el('h3', { style: 'margin:0 0 4px;color:var(--acc)' }, name, el('span', { class: 'v2-muted' }, ` · ${ep.when}`)),
      el('p', { style: 'margin:4px 0' }, getLang() === 'hi' ? ep.hi_d : ep.en_d),
      el('div', { class: 'v2-row' },
        ep.inSim ? button(`⏩ Go there (z = ${(1 / ep.a! - 1).toFixed(ep.a! > 0.5 ? 2 : 0)})`, () => { card?.remove(); seekTo(app, ep.a!); v2.track('epoch', ep.id); }, { cls: 'btn primary' }) : el('span', { class: 'v2-muted' }, 'ℹ This epoch is outside what the simulation computes.'),
        ep.id === 'atoms' ? button('Open CMB viewer', () => { card?.remove(); v2.legacy.st.cmb.show(); }) : '',
        button('Close', () => card?.remove())));
    document.body.append(card);
    (card.querySelector('button') as HTMLElement)?.focus();
    card.addEventListener('keydown', (e) => { if (e.key === 'Escape') card?.remove(); });
    v2.announce(name);
  }
  render();
  onLang(render);
  app.on('state', () => { now.style.left = (aToX(app.state.a) * 100).toFixed(2) + '%'; });
  settings.on((s) => { bar.hidden = !s.showTimeline; });
  EPOCHS.forEach((ep, i) => {
    v2keys[String(i + 1)] = () => choose(i);
    v2.addCommand({ id: 'epoch.' + ep.id, label: () => `⏳ ${getLang() === 'hi' ? ep.hi : ep.en} (${ep.when})`, cat: 'epoch', keywords: 'timeline time jump ' + ep.en, key: String(i + 1), run: () => choose(i) });
  });
}

// ------------------------------------------------------------------ undo / redo
function undoRedo({ v2 }: V2Ctx) {
  const app = v2.app;
  const stack = new UndoStack();
  const origLive = app.live.bind(app), origRebuild = app.rebuild.bind(app);
  let replaying = false;
  app.live = (p: Partial<SimParams>) => {
    if (!replaying) stack.push({ kind: 'live', before: pick(app.params, p), after: { ...p }, t: performance.now() });
    origLive(p);
  };
  app.rebuild = (p?: Partial<SimParams>) => {
    if (!replaying && p && Object.keys(p).length) stack.push({ kind: 'rebuild', before: { ...app.params }, after: { ...app.params, ...p }, t: performance.now() });
    origRebuild(p);
  };
  const apply = (c: ReturnType<UndoStack['undo']>, dir: 'undo' | 'redo') => {
    if (!c) { toast(dir === 'undo' ? 'Nothing to undo.' : 'Nothing to redo.', 1200); return; }
    replaying = true;
    const p = dir === 'undo' ? c.before : c.after;
    try { c.kind === 'live' ? app.live(p) : app.rebuild(p); } finally { replaying = false; }
    app.emit('rebuild-ui', p);
    toast(`${dir === 'undo' ? '↶ Undid' : '↷ Redid'}: ${Object.keys(c.after).filter((k) => k !== 'seed' || c.kind === 'rebuild').slice(0, 4).join(', ')}`, 1500);
    // keep legacy sliders in sync (they listen to 'params' / 'rebuild')
    app.emit('params', app.params);
  };
  window.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
    const tg = e.target as HTMLElement;
    if (tg instanceof HTMLInputElement && tg.type === 'text') return;
    if (tg instanceof HTMLTextAreaElement) return;
    e.preventDefault();
    apply(e.shiftKey ? stack.redo() : stack.undo(), e.shiftKey ? 'redo' : 'undo');
  });
  v2.addCommand({ id: 'undo', label: '↶ Undo parameter change', cat: 'action', key: 'Ctrl+Z', keywords: 'history back', run: () => apply(stack.undo(), 'undo') });
  v2.addCommand({ id: 'redo', label: '↷ Redo parameter change', cat: 'action', key: 'Ctrl+Shift+Z', keywords: 'history forward', run: () => apply(stack.redo(), 'redo') });
}

// ------------------------------------------------------------------ save slots, JSON, copy link
const SLOTS = 'genesis.v2.slots';
function loadSlots(): SaveSlot[] { try { return parseSaves(localStorage.getItem(SLOTS) ?? '[]'); } catch { return []; } }
function storeSlots(s: SaveSlot[]) { localStorage.setItem(SLOTS, JSON.stringify(s)); }

export function cameraState(app: V2Ctx['v2']['app']): CameraState {
  const c = app.view.camera, t = app.view.controls.target;
  return { pos: [c.position.x, c.position.y, c.position.z], target: [t.x, t.y, t.z], fov: c.fov };
}
export function setCamera(app: V2Ctx['v2']['app'], s: CameraState) {
  app.view.camera.position.set(...s.pos); app.view.controls.target.set(...s.target);
  app.view.camera.fov = s.fov; app.view.camera.updateProjectionMatrix(); app.view.controls.update();
}

function saves({ v2 }: V2Ctx) {
  const { app } = v2;
  const P = new Panel('v2-saves', 'Saves & sharing', 'right');
  const name = el('input', { type: 'text', placeholder: 'Name this universe…', 'aria-label': 'Save name', maxlength: 60, style: 'flex:1' });
  const list = el('ul', { class: 'v2-list' });
  const file = el('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Import a universe JSON file', hidden: true });
  const render = () => {
    const slots = loadSlots();
    list.innerHTML = '';
    if (!slots.length) list.append(el('li', { class: 'v2-muted' }, 'No saved universes yet.'));
    slots.forEach((s, i) => list.append(el('li', {},
      el('span', {}, el('b', {}, s.name), el('br'), el('small', { class: 'v2-muted' }, `${s.params.seed} · z = ${(1 / s.a - 1).toFixed(2)} · ${s.params.dm.toUpperCase()} · ${new Date(s.created).toLocaleString()}`)),
      el('span', { class: 'v2-row' },
        button('Load', () => restore(s), { title: `Load “${s.name}”` }),
        button('⤓', () => download(`${s.name.replace(/\W+/g, '_')}.genesis.json`, JSON.stringify(s, null, 2), 'application/json'), { title: 'Export this save as JSON' }),
        button('✕', () => { const all = loadSlots(); all.splice(i, 1); storeSlots(all); render(); }, { title: `Delete “${s.name}”` })))));
  };
  const restore = (s: SaveSlot) => {
    toast(`Loading “${s.name}”…`, 1500);
    app.params = { ...s.params };
    app.syncHash();
    const once = () => { app.off('ready', once); seekTo(app, s.a, { quiet: true, onDone: () => { if (s.camera) setCamera(app, s.camera); toast(`Loaded “${s.name}”.`, 1500); } }); };
    app.on('ready', once);
    app.rebuild();
    v2.track('load');
  };
  const save = () => {
    const slots = loadSlots();
    slots.unshift(makeSlot(name.value.trim() || `Universe ${slots.length + 1}`, app.params, app.state.a, cameraState(app)));
    storeSlots(slots.slice(0, 30));
    name.value = '';
    render();
    toast('Saved in this browser.', 1500);
    v2.track('save');
  };
  file.addEventListener('change', async () => {
    const f = file.files?.[0]; if (!f) return;
    try {
      const imported = parseSaves(await f.text());
      storeSlots([...imported, ...loadSlots()].slice(0, 30));
      render();
      toast(`Imported ${imported.length} universe(s).`);
    } catch (e) { toast('Import failed: ' + (e as Error).message, 5000); }
    file.value = '';
  });
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(location.href); toast('Link copied. Anyone who opens it gets this exact universe.'); }
    catch { prompt('Copy this link:', location.href); }
    v2.track('share');
  };
  P.body.append(
    el('div', { class: 'v2-row' }, name, button('💾 Save', save, { cls: 'btn primary' })),
    el('p', { class: 'v2-muted' }, 'Saves keep the settings, the moment in time (scale factor a) and the camera. Black holes and injected dark energy are not saved; time is re-simulated from the seed.'),
    list,
    el('div', { class: 'v2-row' },
      button('⤓ Export all (JSON)', () => download('genesis-universes.json', JSON.stringify({ kind: 'genesis-saves', v: 1, slots: loadSlots() }, null, 2), 'application/json')),
      button('⤒ Import JSON', () => file.click()), file),
    el('div', { class: 'v2-row' }, button('🔗 Copy link to this universe', copyLink, { cls: 'btn primary' })),
  );
  const show = P.show.bind(P);
  P.show = () => { render(); show(); };
  v2.explore({ id: 'saves', icon: '💾', label: () => 'Saves & sharing', group: 'Time & state', open: () => P.show() });
  v2.addCommand({ id: 'save.quick', label: '💾 Quick-save this universe', cat: 'action', keywords: 'save slot', run: save });
  v2.addCommand({ id: 'copylink', label: '🔗 Copy link to this universe', cat: 'action', keywords: 'share url', run: copyLink });
}

// ------------------------------------------------------------------ cinematic camera paths + video
const PATHS = 'genesis.v2.camPath';
export function recordCanvas(canvas: HTMLCanvasElement, ms: number, name: string, onDone?: () => void): boolean {
  const stream = (canvas as any).captureStream?.(60) as MediaStream | undefined;
  if (!stream || typeof MediaRecorder === 'undefined') { toast('Video recording is not supported in this browser.', 4000); return false; }
  const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 12e6 } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = () => { download(`${name}.${type.includes('mp4') ? 'mp4' : 'webm'}`, new Blob(chunks, { type: type || 'video/webm' })); toast('Video saved.'); onDone?.(); };
  rec.start(250);
  setTimeout(() => rec.state !== 'inactive' && rec.stop(), ms);
  return true;
}

function cameraPaths({ v2 }: V2Ctx) {
  const { app } = v2;
  const P = new Panel('v2-campath', 'Cinematic camera', 'right');
  let way: CameraState[] = (() => { try { return JSON.parse(localStorage.getItem(PATHS) ?? '[]'); } catch { return []; } })();
  let dur = 12;
  let playing: { t0: number; rec: boolean } | null = null;
  const list = el('ol', { style: 'padding-left:20px' });
  const persist = () => localStorage.setItem(PATHS, JSON.stringify(way));
  const render = () => {
    list.innerHTML = '';
    if (!way.length) list.append(el('li', { class: 'v2-muted' }, 'No waypoints. Move the camera, then press “Add waypoint”.'));
    way.forEach((w, i) => list.append(el('li', {}, `(${w.pos.map((x) => x.toFixed(0)).join(', ')}) `, button('👁', () => setCamera(app, w), { title: `Jump to waypoint ${i + 1}` }), ' ', button('✕', () => { way.splice(i, 1); persist(); render(); }, { title: `Delete waypoint ${i + 1}` }))));
  };
  const play = (rec: boolean) => {
    if (way.length < 2) { toast('Add at least two waypoints.'); return; }
    app.view.controls.autoRotate = false;
    app.view.controls.enabled = false;
    playing = { t0: performance.now(), rec };
    if (rec) recordCanvas(app.view.renderer.domElement, dur * 1000 + 300, `genesis-flight-${app.params.seed}`);
    v2.track('campath');
  };
  app.on('frame', () => {
    if (!playing) return;
    const u = Math.min(1, (performance.now() - playing.t0) / (dur * 1000));
    const e = easeInOut(u);
    const pos = catmullRom(way.map((w) => w.pos) as V3[], e), tgt = catmullRom(way.map((w) => w.target) as V3[], e);
    const fov = way[0].fov + (way[way.length - 1].fov - way[0].fov) * e;
    app.view.camera.position.set(...pos); app.view.controls.target.set(...tgt);
    app.view.camera.fov = fov; app.view.camera.updateProjectionMatrix();
    app.view.camera.lookAt(new THREE.Vector3(...tgt));
    if (u >= 1) { playing = null; app.view.controls.enabled = true; }
  });
  P.body.append(
    el('p', { class: 'v2-muted' }, 'Record waypoints as you fly around, then play them back as a smooth flight (Catmull–Rom spline, eased). Combine with Play to watch structure grow during the flight.'),
    el('div', { class: 'v2-row' }, button('📍 Add waypoint', () => { way.push(cameraState(app)); persist(); render(); }, { cls: 'btn primary' }), button('Clear', () => { way = []; persist(); render(); })),
    list,
    slider({ label: 'Flight duration (s)', min: 3, max: 60, step: 1, value: dur, fmt: (v) => v + ' s', onInput: (v) => (dur = v) }).root,
    el('div', { class: 'v2-row' }, button('▶ Play flight', () => play(false)), button('⏺ Record flight as video', () => play(true), { cls: 'btn danger' }), button('■ Stop', () => { playing = null; app.view.controls.enabled = true; })),
    el('p', { class: 'v2-muted' }, 'Video is recorded in your browser as WebM (MP4 on Safari). Nothing is uploaded.'),
  );
  render();
  v2.explore({ id: 'campath', icon: '🎥', label: () => 'Cinematic camera', group: 'Time & state', open: () => P.show() });
}

// ------------------------------------------------------------------ photo mode (UI hidden, bloom, exposure, FOV, 2× PNG)
function photoMode({ v2, v2keys }: V2Ctx) {
  const { app } = v2;
  const view = app.view;
  let on = false;
  let composer: EffectComposer | null = null, bloom: UnrealBloomPass | null = null;
  const saved = { bright: 0, size: 0, fov: 55, autoRotate: false };
  const s = { bloom: 0.8, exposure: 1, size: 1, fov: 55 };
  const bar = el('div', { id: 'v2-photo-bar', role: 'toolbar', 'aria-label': 'Photo mode', hidden: true });
  document.body.append(bar);
  const ensureComposer = () => {
    if (composer) return;
    const size = view.renderer.getSize(new THREE.Vector2());
    composer = new EffectComposer(view.renderer);
    composer.addPass(new RenderPass(view.scene, view.camera));
    bloom = new UnrealBloomPass(size, s.bloom, 0.6, 0.15);
    composer.addPass(bloom);
  };
  const applyLook = () => {
    view.material.uniforms.uBright.value = saved.bright * s.exposure;
    view.material.uniforms.uSize.value = saved.size * s.size;
    view.camera.fov = s.fov; view.camera.updateProjectionMatrix();
    if (bloom) bloom.strength = s.bloom;
  };
  const sizeComposer = () => { if (!composer) return; const sz = view.renderer.getSize(new THREE.Vector2()); composer.setPixelRatio(view.renderer.getPixelRatio()); composer.setSize(sz.x, sz.y); };
  app.on('frame', () => { if (on && composer && s.bloom > 0) composer.render(); });
  window.addEventListener('resize', sizeComposer);
  const savePNG = () => {
    const pr = view.renderer.getPixelRatio();
    view.renderer.setPixelRatio(pr * 2); view.resize(); sizeComposer();
    if (composer && s.bloom > 0) composer.render(); else view.renderer.render(view.scene, view.camera);
    const url = view.renderer.domElement.toDataURL('image/png');
    view.renderer.setPixelRatio(pr); view.resize(); sizeComposer();
    const a = el('a', { href: url, download: `genesis-photo-${app.params.seed}.png` }); document.body.append(a); a.click(); a.remove();
    toast('Saved PNG at 2× resolution.');
    v2.track('photo');
  };
  const enter = () => {
    if (on) return;
    on = true;
    saved.bright = view.material.uniforms.uBright.value; saved.size = view.material.uniforms.uSize.value; saved.fov = view.camera.fov; saved.autoRotate = view.controls.autoRotate;
    s.fov = saved.fov;
    ensureComposer(); sizeComposer();
    document.body.classList.add('v2-photo');
    bar.hidden = false;
    bar.innerHTML = '';
    bar.append(
      el('b', {}, '📸 Photo'),
      slider({ label: 'Bloom', min: 0, max: 3, step: 0.05, value: s.bloom, fmt: (v) => v.toFixed(2), onInput: (v) => { s.bloom = v; applyLook(); } }).root,
      slider({ label: 'Exposure', min: 0.2, max: 3, step: 0.05, value: s.exposure, fmt: (v) => v.toFixed(2), onInput: (v) => { s.exposure = v; applyLook(); } }).root,
      slider({ label: 'Point size', min: 0.4, max: 3, step: 0.05, value: s.size, fmt: (v) => v.toFixed(2), onInput: (v) => { s.size = v; applyLook(); } }).root,
      slider({ label: 'Field of view', min: 15, max: 110, step: 1, value: s.fov, fmt: (v) => v + '°', onInput: (v) => { s.fov = v; applyLook(); } }).root,
      button('💾 Save PNG (2×)', savePNG, { cls: 'btn primary' }),
      button('✕ Exit (Esc)', exit),
    );
    applyLook();
    (bar.querySelector('input') as HTMLElement).focus();
    v2.announce('Photo mode. Interface hidden. Press Escape to exit.');
  };
  const exit = () => {
    if (!on) return;
    on = false;
    view.material.uniforms.uBright.value = saved.bright; view.material.uniforms.uSize.value = saved.size;
    view.camera.fov = saved.fov; view.camera.updateProjectionMatrix(); view.controls.autoRotate = saved.autoRotate;
    document.body.classList.remove('v2-photo');
    bar.hidden = true;
  };
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && on) exit();
    if (e.key === 'P' && e.shiftKey && !(e.target instanceof HTMLInputElement && e.target.type === 'text')) { e.preventDefault(); on ? exit() : enter(); }
  });
  void v2keys;
  v2.explore({ id: 'photo', icon: '📸', label: () => 'Photo mode', group: 'Time & state', open: enter });
  v2.addCommand({ id: 'photo', label: '📸 Photo mode (hide UI, bloom, 2× PNG)', cat: 'action', key: 'Shift+P', keywords: 'picture wallpaper screenshot bloom', run: enter });
}
