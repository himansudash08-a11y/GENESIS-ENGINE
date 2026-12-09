import { App } from './app';
import { el, button, toast } from './ui/ui';
import { universePanel } from './features/universePanel';

let appOrNull: App | null = null;
try {
  appOrNull = new App(document.getElementById('view') as HTMLCanvasElement);
} catch (e) {
  // v2: friendly message when WebGL cannot start (previously a blank page)
  const box = document.getElementById('loading');
  if (box) { box.hidden = false; box.innerHTML = '<div class="load-card"><h2>3D graphics could not start</h2><p>Your browser could not start WebGL. Try another browser, enable hardware acceleration, or update your graphics drivers.</p><p class="note">' + String((e as Error)?.message ?? e).replace(/</g, '&lt;') + '</p></div>'; }
  throw e;
}
const app = appOrNull;
(window as any).genesis = app; // for debugging / automated screenshots

// ---------- top bar ----------
const bar = document.getElementById('topbar')!;
bar.append(el('h1', {}, 'GENESIS ENGINE ', el('span', {}, '· rewrite the universe')));
bar.append(el('div', { class: 'row', id: 'tools' }));

const universe = universePanel(app);
const uniBtn = button('⚙ Physics', () => universe.toggle(), { key: 'L', title: 'Laws of physics panel (L)' });
app.addTool(uniBtn);

// ---------- HUD ----------
const hud = document.getElementById('hud')!;
const playBtn = button('▶ Play', () => app.setPlaying(!app.playing), { cls: 'btn primary', key: 'Space', title: 'Play / pause (Space)' });
playBtn.id = 'controls';
const stepBtn = button('⏭ Step', () => app.requestStep(), { key: '.', title: 'Single step (.)' });
const speeds = [0.005, 0.01, 0.02, 0.035, 0.05];
const speedSel = el('select', { 'aria-label': 'Simulation speed (time step in ln a)', title: 'Speed: larger steps are faster but less accurate ( [ and ] )' },
  ...speeds.map((s, i) => el('option', { value: s }, ['¼×', '½×', '1×', '1.75×', '2.5×'][i])));
speedSel.value = String(app.dlna);
speedSel.addEventListener('change', () => (app.dlna = +speedSel.value));
const restart = button('⟲ Restart', () => app.rebuild(), { title: 'Restart this universe from the Big Bang (R)', key: 'R' });
const read = el('div', { class: 'readout', 'aria-live': 'off' });
hud.append(playBtn, stepBtn, el('label', {}, 'Speed ', speedSel), restart, read);
app.on('playing', (p: boolean) => { playBtn.textContent = p ? '⏸ Pause' : '▶ Play'; playBtn.setAttribute('aria-pressed', String(p)); });

function updateReadout() {
  const s = app.state;
  const z = 1 / s.a - 1;
  read.innerHTML = '';
  read.append(
    el('div', {}, el('span', {}, 'scale factor a '), el('b', {}, s.a.toFixed(3))),
    el('div', {}, el('span', {}, 'redshift z '), el('b', {}, z >= 0 ? z.toFixed(2) : `${z.toFixed(2)} (future)`)),
    el('div', {}, el('span', {}, 'cosmic time '), el('b', {}, s.tGyr.toFixed(2) + ' Gyr')),
    el('div', {}, el('span', {}, 'clumpiness σδ '), el('b', {}, s.sigma.toFixed(2))),
    el('div', {}, el('span', {}, 'step '), el('b', {}, `${s.steps} · ${app.stepMs.toFixed(0)} ms`)),
  );
}
app.on('state', updateReadout);
app.on('state', () => { const l = document.getElementById('loading'); if (l && !l.dataset.v2) l.hidden = true; });
app.on('ready', (m: any) => console.info(`Universe ready: ${m.n} particles in ${m.ms.toFixed(0)} ms`));

// ---------- keyboard ----------
const shortcuts = Object.assign(app.shortcuts, {
  ' ': () => app.setPlaying(!app.playing),
  '.': () => app.requestStep(),
  r: () => app.rebuild(),
  l: () => universe.toggle(),
  '[': () => { const i = Math.max(0, speeds.indexOf(app.dlna) - 1); app.dlna = speeds[i]; speedSel.value = String(speeds[i]); toast(`Speed ${speedSel.selectedOptions[0].text}`, 1200); },
  ']': () => { const i = Math.min(speeds.length - 1, speeds.indexOf(app.dlna) + 1); app.dlna = speeds[i]; speedSel.value = String(speeds[i]); toast(`Speed ${speedSel.selectedOptions[0].text}`, 1200); },
  o: () => { app.view.controls.autoRotate = !app.view.controls.autoRotate; },
} as Record<string, () => void>);
window.addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement;
  if (t instanceof HTMLInputElement && t.type === 'text') return;
  if (t instanceof HTMLSelectElement) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const f = shortcuts[e.key.toLowerCase()] ?? shortcuts[e.key];
  if (f) {
    if (e.key === ' ' && t instanceof HTMLButtonElement) return; // let buttons handle space
    e.preventDefault();
    f();
  }
});

// ---------- render loop ----------
let last = performance.now();
function loop(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  app.view.frame(dt);
  app.emit('frame', dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('hashchange', () => location.reload());

export { app };
import('./features/index').then((m) => m.installFeatures(app)).catch((e) => console.error(e));
app.rebuild();
universe.show();
