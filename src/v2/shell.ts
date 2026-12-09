import { el, button, toast } from '../ui/ui';
import type { V2 } from './context';
import { t, setLang, onLang, getLang } from './i18n';
import { detectTier, gpuName, TIERS, Tier } from './quality';
import { PaletteName } from './settings';
import { GLOSSARY } from './content/glossary';

/** Keep panels below a wrapped toolbar. */
export function toolbarHeight() {
  const bar = document.getElementById('topbar')!;
  const set = () => document.documentElement.style.setProperty('--toolbar-h', Math.max(48, Math.ceil(bar.getBoundingClientRect().height)) + 'px');
  new ResizeObserver(set).observe(bar);
  set();
}

/** Loading overlay driven by worker progress messages. */
export function loading(v2: V2) {
  const box = document.getElementById('loading');
  if (!box) return;
  box.dataset.v2 = '1';
  const bar = box.querySelector('.load-bar i') as HTMLElement | null;
  const stage = box.querySelector('.load-stage') as HTMLElement | null;
  const title = box.querySelector('h2') as HTMLElement | null;
  const show = (frac: number, s: string) => {
    if (bar) bar.style.width = Math.round(frac * 100) + '%';
    if (stage) stage.textContent = s;
    if (title) title.textContent = t('load.title');
  };
  const stageText = (st: string, n: number) => t('load.stage.' + st, { n: n.toLocaleString() });
  const hide = () => { if (box.hidden) return; show(1, t('load.stage.render')); box.classList.add('fade'); setTimeout(() => { box.hidden = true; box.classList.remove('fade'); }, 650); };
  v2.app.on('progress', (m: { stage: string; frac: number; n: number }) => {
    if (v2.app.state.steps === 0 && v2.app.state.sigma === 0) { box.hidden = false; box.classList.remove('fade'); }
    show(m.frac, stageText(m.stage, m.n));
  });
  v2.app.on('state', hide);
  if (v2.app.view.points) hide(); else if (v2.app.lastProgress) show(v2.app.lastProgress.frac, stageText(v2.app.lastProgress.stage, v2.app.lastProgress.n));
  // a rebuild shows the overlay again only if it takes a noticeable time (big universes)
  v2.app.on('rebuild', () => {
    const steps0 = v2.app.state.steps;
    setTimeout(() => { if (v2.app.state.steps === steps0 && !v2.app.view.points) { box.hidden = false; show(0.05, t('load.stage.boot')); } }, 600);
  });
}

/** Friendly error overlay for uncaught errors, worker crashes and out-of-memory. */
export function friendlyErrors(v2: V2) {
  const seen = new Set<string>();
  const showErr = (kind: 'worker' | 'memory' | 'generic', msg = '') => {
    const key = kind + msg;
    if (seen.has(key)) return;
    seen.add(key);
    const card = el('div', { class: 'tl-card', role: 'alertdialog', 'aria-label': t('err.title'), style: 'border-color: var(--bad); bottom: auto; top: 30vh' },
      el('h3', { style: 'margin:0 0 6px;color:var(--bad)' }, '⚠ ' + t('err.title')),
      el('p', {}, kind === 'generic' ? t('err.generic', { msg: msg.slice(0, 160) }) : t('err.' + kind)),
      el('div', { class: 'v2-row' }, button(t('err.dismiss'), () => card.remove(), { cls: 'btn primary' }), button(t('err.reload'), () => location.reload())));
    document.body.append(card);
    (card.querySelector('button') as HTMLElement).focus();
  };
  window.addEventListener('error', (e) => {
    const m = String(e.message || e.error || '');
    if (/ResizeObserver loop/.test(m)) return; // benign browser noise
    showErr(/memory|allocation/i.test(m) ? 'memory' : 'generic', m);
  });
  window.addEventListener('unhandledrejection', (e) => showErr('generic', String((e.reason as Error)?.message ?? e.reason)));
  v2.app.on('workerError', (e: ErrorEvent) => showErr(/memory|allocation/i.test(String(e?.message)) ? 'memory' : 'worker'));
}

/** Screen-reader live region. */
export function liveRegion(): (s: string) => void {
  const r = el('div', { id: 'v2-live', 'aria-live': 'polite', role: 'status', style: 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)' });
  document.body.append(r);
  return (s: string) => { r.textContent = ''; setTimeout(() => (r.textContent = s), 50); };
}

/** Tooltips: keyboard-focus tooltips for every control + descriptive tips for physics sliders. */
export function tooltips() {
  const tip = el('div', { id: 'v2-tip', role: 'tooltip', hidden: true });
  document.body.append(tip);
  const glossaryHint: [RegExp, string][] = [[/H₀|Hubble/i, 'hubble'], [/Ωm|matter/i, 'omegam'], [/ΩΛ|dark energy/i, 'omegal'], [/σ₈|lumpiness/i, 'sigma8'], [/nₛ|tilt/i, 'ns'], [/WDM|warm/i, 'wdm'], [/MOND|a₀/i, 'mond']];
  const describe = (e: HTMLElement): string => {
    if (e.dataset.tip) return e.dataset.tip;
    const label = e.getAttribute('title') || e.getAttribute('aria-label') || (e.id && document.querySelector(`label[for="${e.id}"]`)?.textContent) || e.textContent || '';
    let extra = '';
    if (e instanceof HTMLInputElement && e.type === 'range') {
      const g = glossaryHint.find(([re]) => re.test(label));
      const term = g && GLOSSARY.find((x) => x.id === g[1]);
      if (term) extra = ' — ' + (getLang() === 'hi' ? term.hi[1] : term.en[1]);
      const note = e.parentElement?.querySelector('.note')?.textContent;
      if (!extra && note) extra = ' — ' + note;
    }
    return (label.trim() + extra).slice(0, 320);
  };
  const place = (target: HTMLElement) => {
    const text = describe(target);
    if (!text) return;
    tip.textContent = text;
    tip.hidden = false;
    const r = target.getBoundingClientRect();
    const tw = Math.min(300, tip.offsetWidth || 300);
    tip.style.left = Math.max(6, Math.min(innerWidth - tw - 6, r.left)) + 'px';
    tip.style.top = (r.bottom + 6 + 60 > innerHeight ? r.top - (tip.offsetHeight || 40) - 6 : r.bottom + 6) + 'px';
  };
  const isControl = (n: EventTarget | null): n is HTMLElement => n instanceof HTMLElement && /^(BUTTON|INPUT|SELECT)$/.test(n.tagName);
  // polish: show focus tooltips only while the user is navigating by keyboard (not when a panel moves focus on open)
  let kbd = false;
  document.addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) kbd = true; }, true);
  document.addEventListener('pointerdown', () => (kbd = false), true);
  document.addEventListener('focusin', (e) => { if (kbd && isControl(e.target) && (e.target as HTMLElement).matches(':focus-visible')) place(e.target); });
  document.addEventListener('focusout', () => (tip.hidden = true));
  // mouse: only for controls that have no native title (avoids double tooltips)
  document.addEventListener('mouseover', (e) => {
    const c = (e.target as HTMLElement)?.closest?.('button,input,select') as HTMLElement | null;
    if (c && !c.getAttribute('title')) place(c); else tip.hidden = true;
  });
  document.addEventListener('scroll', () => (tip.hidden = true), true);
}

/** Apply palette / contrast / motion / text / touch / quality settings. */
export function applySettings(v2: V2) {
  const app = v2.app;
  const mobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
  const gl = app.view.renderer.getContext();
  const detected: Tier = detectTier({ cores: navigator.hardwareConcurrency || 4, memoryGB: (navigator as any).deviceMemory ?? null, mobile, gpu: gpuName(gl), dpr: devicePixelRatio || 1 });
  (v2 as any).detectedTier = detected;
  const palIndex: Record<PaletteName, number> = { classic: 0, viridis: 1, cividis: 2, mono: 3 };
  const autoRotateDefault = app.view.controls.autoRotate;
  v2.settings.on((s, k) => {
    document.body.classList.toggle('v2-hc', s.highContrast);
    document.body.classList.toggle('v2-large', s.largeText);
    document.body.classList.toggle('v2-reduced', s.reducedMotion);
    document.body.classList.toggle('v2-touch', s.touchLayout === 'on' || (s.touchLayout === 'auto' && mobile));
    app.view.material.uniforms.uPalette.value = palIndex[s.palette] ?? 0;
    if (k === null || k === 'reducedMotion') {
      app.view.controls.autoRotate = s.reducedMotion ? false : autoRotateDefault;
      app.view.controls.enableDamping = !s.reducedMotion;
    }
    if (k === null || k === 'quality') {
      const tier = s.quality === 'auto' ? detected : s.quality;
      const eff = TIERS[tier];
      const pr = Math.min(devicePixelRatio || 1, eff.pixelRatioCap);
      app.view.renderer.setPixelRatio(pr);
      app.view.material.uniforms.uPixelRatio.value = pr * eff.pointScale;
      app.view.resize();
    }
    if (k === null || k === 'lang') setLang(s.lang);
  });
}

/** Translate the pre-v2 toolbar/HUD labels when a non-English language is selected (restores originals for English). */
export function translateLegacy() {
  const map: [RegExp, string][] = [[/Physics$/, 'tool.physics'], [/Dark Matter Lab/, 'tool.dmlab'], [/Missions/, 'tool.missions'], [/Great Silence/, 'tool.silence'], [/God Tools/, 'tool.god'], [/Tour$/, 'tool.tour'], [/CMB$/, 'tool.cmb'], [/Multiverse$/, 'tool.multiverse'], [/Gallery$/, 'tool.gallery'], [/Step$/, 'hud.step'], [/Restart$/, 'hud.restart']];
  const apply = () => {
    document.querySelectorAll<HTMLButtonElement>('#tools > button, #hud > button').forEach((b) => {
      const orig = b.dataset.orig ?? b.textContent ?? '';
      if (!b.dataset.orig) b.dataset.orig = orig;
      const m = map.find(([re]) => re.test(orig));
      if (!m) return;
      b.textContent = getLang() === 'en' ? orig : t(m[1]);
    });
  };
  onLang(apply);
  apply();
}

/** The ✨ Explore menu: one toolbar button listing every v2 feature, grouped. */
export function exploreMenu(v2: V2) {
  const box = el('div', { id: 'v2-explore', role: 'dialog', 'aria-label': 'Explore', hidden: true });
  document.body.append(box);
  const items: { id: string; icon: string; label: () => string; group: string; open: () => void }[] = [];
  const render = () => {
    box.innerHTML = '';
    // polish: most-used groups first, app plumbing last; unknown groups keep their order after these
    const ORDER = ['Science views', 'Play & learn', 'Content & sharing', 'Time & state', 'App'];
    const rank = (g: string) => { const i = ORDER.indexOf(g); return i < 0 ? ORDER.length - 0.5 : i; };
    const groups = [...new Set(items.map((i) => i.group))].sort((a, b) => rank(a) - rank(b));
    for (const g of groups) {
      box.append(el('h4', {}, g));
      const grid = el('div', { class: 'explore-grid' });
      for (const it of items.filter((i) => i.group === g)) grid.append(button(`${it.icon} ${it.label()}`, () => { box.hidden = true; it.open(); }, { cls: 'btn' }));
      box.append(grid);
    }
  };
  const btn = button(t('tool.explore'), () => { box.hidden = !box.hidden; if (!box.hidden) { render(); (box.querySelector('button') as HTMLElement)?.focus(); } }, { cls: 'btn primary', title: 'All features: science views, labs, learning, sharing (X)', key: 'X' });
  btn.id = 'v2-explore-btn';
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { box.hidden = true; btn.focus(); } });
  document.addEventListener('pointerdown', (e) => { if (!box.hidden && !box.contains(e.target as Node) && e.target !== btn) box.hidden = true; });
  onLang(() => { btn.textContent = t('tool.explore'); if (!box.hidden) render(); });
  v2.app.addTool(btn);
  return { add: (it: (typeof items)[number]) => { items.push(it); v2.addCommand({ id: 'open.' + it.id, label: () => `${it.icon} ${it.label()}`, cat: 'panel', keywords: it.group, run: it.open }); }, toggle: () => btn.click() };
}

export { toast };
