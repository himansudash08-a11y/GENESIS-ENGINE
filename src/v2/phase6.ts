import * as THREE from 'three';
import { el, button, Panel } from '../ui/ui';
import type { V2Ctx } from './index';
import { tag } from './ui2';
import { getLang, onLang } from './i18n';
import { translateTree } from './i18n/phrases';
import { gpuName, TIERS } from './quality';
import { ngpCounts } from './gpu';

export function installPhase6(ctx: V2Ctx) {
  domTranslator(ctx);
  webxr(ctx);
  perfPanel(ctx);
}

// ------------------------------------------------------------------ i18n for v2 labels (phrasebook)
function domTranslator({ v2 }: V2Ctx) {
  const scope = (n: Node | null): HTMLElement | null => {
    for (let e = n instanceof HTMLElement ? n : n?.parentElement ?? null; e; e = e.parentElement) if (e.id && (e.id.startsWith('v2-') || e.id === 'topbar' || e.id === 'hud')) return e;
    return null;
  };
  let busy = false;
  const all = () => { busy = true; document.querySelectorAll('[id^="v2-"], #topbar, #hud').forEach((e) => translateTree(e, getLang())); busy = false; };
  const mo = new MutationObserver((muts) => {
    if (busy || getLang() === 'en') return;
    busy = true;
    for (const m of muts) {
      if (m.type === 'characterData') { const s = scope(m.target); if (s) translateTree(m.target.parentNode ?? m.target, getLang()); continue; }
      m.addedNodes.forEach((n) => { if (scope(n)) translateTree(n, getLang()); });
    }
    busy = false;
  });
  mo.observe(document.body, { subtree: true, childList: true, characterData: true });
  onLang(all);
  if (getLang() !== 'en') all();
  void v2;
}

// ------------------------------------------------------------------ WebXR (optional, graceful fallback)
function webxr({ v2, setXR }: V2Ctx) {
  const { app } = v2;
  const view = app.view;
  const xr = (navigator as any).xr as { isSessionSupported(m: string): Promise<boolean>; requestSession(m: string, o?: unknown): Promise<any> } | undefined;
  const status = { vr: false, ar: false };
  let session: any = null;
  const saved = { scale: 1, pos: new THREE.Vector3(), pr: 1 };
  const enter = async (mode: 'immersive-vr' | 'immersive-ar') => {
    if (!xr || session) return;
    try {
      session = await xr.requestSession(mode, { optionalFeatures: ['local-floor'] });
    } catch (e) { alert('Could not start ' + (mode === 'immersive-vr' ? 'VR' : 'AR') + ': ' + (e as Error).message); return; }
    const r = view.renderer;
    saved.scale = view.scene.scale.x; saved.pos.copy(view.scene.position); saved.pr = r.getPixelRatio();
    // the 100 Mpc/h box becomes a 2 m cube floating in front of you
    view.scene.scale.setScalar(0.02); view.scene.position.set(0, 1.3, -1.8);
    r.xr.enabled = true;
    r.xr.setReferenceSpaceType('local-floor');
    await r.xr.setSession(session);
    r.setAnimationLoop(() => r.render(view.scene, view.camera));
    if (!app.playing) app.setPlaying(true);
    v2.track('xr');
    session.addEventListener('end', () => {
      r.setAnimationLoop(null); r.xr.enabled = false; session = null;
      view.scene.scale.setScalar(saved.scale); view.scene.position.copy(saved.pos); r.setPixelRatio(saved.pr); view.resize();
    });
  };
  if (xr) {
    xr.isSessionSupported('immersive-vr').then((ok) => (status.vr = ok)).catch(() => {});
    xr.isSessionSupported('immersive-ar').then((ok) => (status.ar = ok)).catch(() => {});
  }
  const factory = () => {
    const box = el('div', {});
    if (!xr || (!status.vr && !status.ar)) {
      box.append(el('p', { class: 'v2-muted' }, 'WebXR (VR/AR) is not available in this browser or on this device. It works in headsets such as Meta Quest (browser) and on Android phones with Chrome for AR. Everything else works without it.'));
      return box;
    }
    if (status.vr) box.append(button('🥽 Enter VR', () => enter('immersive-vr'), { cls: 'btn primary' }));
    if (status.ar) box.append(button('📱 View in AR (your room)', () => enter('immersive-ar'), { cls: 'btn' }));
    box.append(el('p', { class: 'v2-muted' }, 'The 300-million-light-year box is shown as a 2 m cube in front of you. Time keeps running. Use the headset\'s own exit gesture to leave.'));
    return box;
  };
  setXR(factory);
  v2.explore({ id: 'xr', icon: '🥽', label: () => 'View in VR / AR', group: 'App', open: () => P.show() });
  const P = new Panel('v2-xr', 'VR / AR', 'right');
  const show = P.show.bind(P);
  P.show = () => { P.body.innerHTML = ''; P.body.append(tag('MODEL', 'Same simulation, viewed in your headset.'), factory()); show(); };
  v2.addCommand({ id: 'xr', label: '🥽 View the cosmic web in VR / AR (WebXR)', cat: 'action', keywords: 'headset quest immersive virtual reality augmented', run: () => P.show() });
}

// ------------------------------------------------------------------ performance panel (+ optional WebGPU check behind ?webgpu=1)
function perfPanel({ v2, v2keys }: V2Ctx) {
  const { app, settings } = v2;
  const box = el('div', { id: 'v2-perf', role: 'region', 'aria-label': 'Performance', hidden: true });
  document.body.append(box);
  let fps = 60, frames = 0, acc = 0, minFps = Infinity;
  const hist: number[] = [];
  const spark = el('canvas', { width: 180, height: 34, 'aria-hidden': 'true' });
  const rows = el('dl', {});
  const gl = app.view.renderer.getContext();
  const gpu = gpuName(gl);
  const webgpuOn = new URLSearchParams(location.search).get('webgpu') === '1';
  const gpuOut = el('div', { class: 'v2-muted' });
  app.on('frame', (dt: number) => {
    frames++; acc += dt;
    if (acc < 0.5) return;
    fps = frames / acc; frames = 0; acc = 0;
    minFps = Math.min(minFps, fps);
    hist.push(fps); if (hist.length > 60) hist.shift();
    if (box.hidden) return;
    const n = app.view.points ? app.view.points.geometry.getAttribute('position').count : 0;
    const info = app.view.renderer.info.render;
    const mem = (performance as any).memory?.usedJSHeapSize;
    const q = settings.get('quality');
    const tier = q === 'auto' ? (v2 as any).detectedTier ?? 'auto' : q;
    rows.innerHTML = '';
    const row = (k: string, v: string, warn = false) => rows.append(el('dt', {}, k), el('dd', { class: warn ? 'bad' : '' }, v));
    row('Frames per second', `${fps.toFixed(0)} (min ${minFps.toFixed(0)})`, fps < 30);
    row('Particles', n.toLocaleString());
    row('Step time', `${app.stepMs.toFixed(0)} ms / step (worker)`, app.stepMs > 200);
    row('Draw calls', String(info.calls));
    row('Pixel ratio', app.view.renderer.getPixelRatio().toFixed(2));
    row('Quality tier', `${tier}${TIERS[tier as keyof typeof TIERS] ? ' · ' + TIERS[tier as keyof typeof TIERS].label : ''}`);
    row('GPU', gpu.slice(0, 48));
    if (mem) row('JS memory', `${(mem / 1e6).toFixed(0)} MB`);
    const c = spark.getContext('2d')!;
    c.clearRect(0, 0, 180, 34);
    c.strokeStyle = '#2a3550'; c.beginPath(); c.moveTo(0, 34 - 34 * (60 / 75)); c.lineTo(180, 34 - 34 * (60 / 75)); c.stroke();
    c.strokeStyle = '#66e0ff'; c.beginPath();
    hist.forEach((f, i) => { const x = (i / 59) * 180, y = 34 - 34 * Math.min(1, f / 75); i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.stroke();
  });
  const webgpuCheck = async () => {
    gpuOut.textContent = 'Running WebGPU check…';
    const pos = app.view.points?.geometry.getAttribute('position').array as Float32Array | undefined;
    if (!pos) { gpuOut.textContent = 'No particles yet.'; return; }
    gpuOut.textContent = await runWebGpuCheck(pos, 32);
  };
  box.append(
    el('h3', {}, '⏱ Performance ', button('×', () => (box.hidden = true), { title: 'Close performance panel', cls: 'close' })),
    rows, spark,
    el('p', { class: 'v2-muted' }, 'Lower the particle count or quality in Settings (,) if frames per second drop below 30.'),
    webgpuOn ? el('div', {}, el('b', {}, 'WebGPU (experimental, ?webgpu=1)'), el('p', { class: 'v2-muted' }, 'Deposits the current particles on a 32³ grid with a WebGPU compute shader and checks the result against the CPU. The simulation itself always runs on the CPU path.'), button('Run WebGPU check', webgpuCheck), gpuOut) : '',
  );
  const toggle = () => { box.hidden = !box.hidden; minFps = Infinity; };
  v2keys['`'] = toggle;
  v2.explore({ id: 'perf', icon: '⏱', label: () => 'Performance', group: 'App', open: toggle });
  v2.addCommand({ id: 'perf', label: '⏱ Performance panel (fps, particles, quality)', cat: 'panel', key: '`', keywords: 'fps speed slow lag benchmark gpu', run: toggle });
}

/** Optional WebGPU compute: NGP particle counts on a g³ grid, compared with the CPU result. Never used by the simulation. */
async function runWebGpuCheck(pos: Float32Array, g: number): Promise<string> {
  const gpuApi = (navigator as any).gpu;
  if (!gpuApi) return 'WebGPU is not available in this browser (try a recent Chrome or Edge). The default WebGL/CPU path is unaffected.';
  try {
    const adapter = await gpuApi.requestAdapter();
    if (!adapter) return 'No WebGPU adapter found.';
    const device = await adapter.requestDevice();
    const n = pos.length / 3;
    const B = (globalThis as any).GPUBufferUsage, M = (globalThis as any).GPUMapMode;
    const pBuf = device.createBuffer({ size: pos.byteLength, usage: B.STORAGE | B.COPY_DST });
    device.queue.writeBuffer(pBuf, 0, pos);
    const cBuf = device.createBuffer({ size: g ** 3 * 4, usage: B.STORAGE | B.COPY_SRC | B.COPY_DST });
    const rBuf = device.createBuffer({ size: g ** 3 * 4, usage: B.MAP_READ | B.COPY_DST });
    const code = `
@group(0) @binding(0) var<storage, read> p: array<f32>;
@group(0) @binding(1) var<storage, read_write> c: array<atomic<u32>>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let i = id.x; if (i >= ${n}u) { return; }
  let G = ${g}u;
  let x = min(u32(fract(p[3u*i]) * f32(G)), G - 1u);
  let y = min(u32(fract(p[3u*i+1u]) * f32(G)), G - 1u);
  let z = min(u32(fract(p[3u*i+2u]) * f32(G)), G - 1u);
  atomicAdd(&c[(x * G + y) * G + z], 1u);
}`;
    const pipe = device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code }), entryPoint: 'main' } });
    const bind = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: pBuf } }, { binding: 1, resource: { buffer: cBuf } }] });
    const t0 = performance.now();
    const enc = device.createCommandEncoder();
    const pass = enc.beginComputePass(); pass.setPipeline(pipe); pass.setBindGroup(0, bind); pass.dispatchWorkgroups(Math.ceil(n / 64)); pass.end();
    enc.copyBufferToBuffer(cBuf, 0, rBuf, 0, g ** 3 * 4);
    device.queue.submit([enc.finish()]);
    await rBuf.mapAsync(M.READ);
    const gpuCounts = new Uint32Array(rBuf.getMappedRange().slice(0));
    const tg = performance.now() - t0;
    rBuf.unmap();
    const t1 = performance.now();
    const cpu = ngpCounts(pos, g);
    const tc = performance.now() - t1;
    let diff = 0; for (let i = 0; i < cpu.length; i++) diff += Math.abs(cpu[i] - gpuCounts[i]);
    device.destroy?.();
    return diff === 0 ? `✔ GPU and CPU agree exactly for ${n.toLocaleString()} particles. GPU ${tg.toFixed(1)} ms (incl. transfer), CPU ${tc.toFixed(1)} ms.` : `✘ Mismatch: ${diff} particles assigned differently. Please report this browser/GPU.`;
  } catch (e) { return 'WebGPU check failed: ' + (e as Error).message; }
}
