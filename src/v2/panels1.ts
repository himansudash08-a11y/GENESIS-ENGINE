import { el, button, slider, Panel, toast, sci } from '../ui/ui';
import type { V2, Command } from './context';
import { t, onLang, getLang, LANGS } from './i18n';
import { select, check, tag } from './ui2';
import { GLOSSARY } from './content/glossary';
import { decelerationQ, phaseOf } from './science/epochs';
import { TIERS, Tier } from './quality';
import { effectiveOm, DEFAULT_PARAMS } from '../physics/params';

// ------------------------------------------------------------------ Simple mode
export function simpleMode(v2: V2) {
  const { app, settings, legacy } = v2;
  const P = new Panel('v2-simple', t('simple.title'), 'left');
  let lumpy = app.params.sigma8;
  const build = () => {
    P.body.innerHTML = '';
    (P.root.querySelector('h2') as HTMLElement).textContent = t('simple.title');
    const sOm = slider({ label: t('simple.matter'), min: 0.05, max: 1, step: 0.01, value: app.params.Om, fmt: (v) => v.toFixed(2), onInput: (v) => { app.live({ Om: v }); v2.track('param'); } });
    const sOL = slider({ label: t('simple.de'), min: -0.5, max: 2, step: 0.01, value: app.params.OL, fmt: (v) => v.toFixed(2), onInput: (v) => { app.live({ OL: v }); v2.track('param'); } });
    const sH = slider({ label: t('simple.h0'), min: 50, max: 90, step: 0.1, value: app.params.H0, fmt: (v) => v.toFixed(1), onInput: (v) => { app.live({ H0: v }); v2.track('param'); } });
    const sS = slider({ label: t('simple.lumpy'), min: 0.2, max: 2, step: 0.01, value: app.params.sigma8, fmt: (v) => v.toFixed(2), onInput: (v) => { lumpy = v; v2.track('param'); }, onChange: (v) => { app.rebuild({ sigma8: v }); app.setPlaying(true); } });
    sOm.input.dataset.tip = t('simple.matter.tip'); sOL.input.dataset.tip = t('simple.de.tip'); sH.input.dataset.tip = t('simple.h0.tip'); sS.input.dataset.tip = t('simple.lumpy.tip');
    const dm = select(t('simple.dm'), [['cdm', t('dm.cdm')], ['wdm', t('dm.wdm')], ['mond', t('dm.mond')]], app.params.dm, (v) => { app.rebuild({ dm: v }); app.setPlaying(true); v2.track('dm', v); });
    dm.sel.dataset.tip = t('simple.dm.tip');
    P.body.append(
      el('p', { class: 'v2-muted' }, t('simple.intro')),
      sOm.root, sOL.root, sH.root, sS.root, dm.root,
      el('div', { class: 'v2-row' },
        button(t('simple.rebuild'), () => { app.rebuild({ sigma8: lumpy }); app.setPlaying(true); }, { cls: 'btn primary' }),
        button('↺ Planck', () => { app.rebuild({ ...DEFAULT_PARAMS, seed: app.params.seed }); build(); })),
      el('p', { class: 'v2-muted' }, tag('MODEL'), ' Same physics as Advanced mode; fewer knobs.'),
      button(t('simple.advanced'), () => settings.set('mode', 'advanced'), { cls: 'btn' }),
    );
  };
  build();
  onLang(build);
  app.on('rebuild', () => { if (P.visible) build(); });
  app.on('params', () => { if (P.visible && !P.root.contains(document.activeElement)) build(); });

  // tool buttons hidden in Simple mode (still reachable from Explore / Ctrl+K)
  const advancedOnly = /Physics$|Dark Matter Lab|Great Silence|God Tools|CMB$|Multiverse$|Gallery$/;
  const quick = button('🎚 ' + t('tool.simple'), () => P.toggle(), { title: 'Quick controls: five key sliders (Q opens with Shift+Q)' });
  app.addTool(quick);
  settings.on((s, k) => {
    if (k !== null && k !== 'mode') return;
    const simple = s.mode === 'simple';
    document.querySelectorAll<HTMLButtonElement>('#tools > button').forEach((b) => {
      const txt = b.dataset.orig ?? b.textContent ?? '';
      if (advancedOnly.test(txt)) b.hidden = simple;
    });
    quick.hidden = !simple;
    if (simple) { legacy.universe?.hide(); P.show(); }
    else if (k === 'mode') { P.hide(); legacy.universe?.show(); }
    document.body.classList.toggle('v2-simple', simple);
  });
  onLang(() => (quick.textContent = '🎚 ' + t('tool.simple')));
  return P;
}

// ------------------------------------------------------------------ Explainer
export function explainer(v2: V2) {
  const { app, settings } = v2;
  const box = el('aside', { id: 'v2-explainer', 'aria-label': t('ex.title'), hidden: true });
  document.body.append(box);
  let last = '';
  let lastPhase = '';
  const render = () => {
    if (box.hidden) return;
    const s = app.state;
    const cos = { H0: app.params.H0, Om: effectiveOm(app.params), OL: app.params.OL + s.deltaOL, Ok: s.Ok, w: app.params.w };
    const phase = phaseOf(s.a);
    const q = decelerationQ(s.a, cos);
    const lines: string[] = [t('ex.epoch.' + phase)];
    lines.push(q < 0 ? t('ex.expansion.acc') : t('ex.expansion.dec'));
    lines.push(t('ex.model.' + app.params.dm));
    lines.push(app.halos.length ? t('ex.halos', { n: app.halos.length, m: sci(app.halos[0].mass / (app.params.H0 / 100), 1) }) : t('ex.nohalos'));
    if (s.bodies.length) lines.push(t('ex.bh', { n: s.bodies.length }));
    if (s.deltaOL) lines.push(t('ex.de', { x: s.deltaOL.toFixed(2) }));
    lines.push(t('ex.colors'));
    if (!app.playing) lines.push(t('ex.paused'));
    const html = lines.join('|');
    if (html === last) return;
    last = html;
    box.innerHTML = '';
    box.append(el('h3', {}, t('ex.title'), el('button', { class: 'close', 'aria-label': t('ui.close'), style: 'background:none;border:none;color:var(--mut);cursor:pointer', onclick: () => settings.set('showExplainer', false) }, '×')), ...lines.map((l) => el('p', {}, l)));
    if (phase !== lastPhase) { lastPhase = phase; v2.announce(t('ex.epoch.' + phase)); }
  };
  settings.on((s) => { box.hidden = !s.showExplainer; render(); });
  app.on('state', render); app.on('halos', render); app.on('playing', render);
  onLang(() => { last = ''; render(); });
  // keep clear of the left panel
  const watch = () => document.body.classList.toggle('v2-left-open', [...document.querySelectorAll('.panel-left')].some((p) => !(p as HTMLElement).hidden));
  new MutationObserver(watch).observe(document.getElementById('panels')!, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
  watch();
}

// ------------------------------------------------------------------ Glossary
export function glossaryPanel(v2: V2) {
  const P = new Panel('v2-glossary', t('gl.title'), 'right');
  const q = el('input', { type: 'text', placeholder: t('gl.search'), 'aria-label': t('gl.search'), style: 'width:100%' });
  const list = el('dl', {});
  const render = () => {
    const s = q.value.trim().toLowerCase();
    list.innerHTML = '';
    const lang = getLang();
    for (const g of GLOSSARY) {
      const [term, def] = lang === 'hi' ? g.hi : g.en;
      if (s && !(term + def + g.en[0]).toLowerCase().includes(s)) continue;
      list.append(el('dt', { id: 'gl-' + g.id, style: 'margin-top:10px;font-weight:600;color:var(--acc)' }, term, ' ', g.tag ? tag(g.tag) : ''), el('dd', { style: 'margin:3px 0 0' }, def));
    }
    if (!list.childElementCount) list.append(el('p', { class: 'v2-muted' }, '—'));
  };
  q.addEventListener('input', render);
  P.body.append(q, list);
  render();
  onLang(() => { (P.root.querySelector('h2') as HTMLElement).textContent = t('gl.title'); q.placeholder = t('gl.search'); render(); });
  const open = (id?: string) => { P.show(); if (id) { q.value = ''; render(); document.getElementById('gl-' + id)?.scrollIntoView({ block: 'center' }); } else q.focus(); };
  for (const g of GLOSSARY) v2.addCommand({ id: 'gl.' + g.id, label: () => (getLang() === 'hi' ? g.hi[0] : g.en[0]), cat: 'glossary', keywords: g.en[1], run: () => open(g.id) });
  return { panel: P, open };
}

// ------------------------------------------------------------------ Settings
export function settingsPanel(v2: V2, extras: { replayTutorial: () => void; xr: () => HTMLElement | null }) {
  const { settings, app } = v2;
  const P = new Panel('v2-settings', t('set.title'), 'right');
  let nPart = app.params.nPart;
  const build = () => {
    const s = settings.s;
    (P.root.querySelector('h2') as HTMLElement).textContent = t('set.title');
    P.body.innerHTML = '';
    const detected: Tier = (v2 as any).detectedTier ?? 'high';
    const np = slider({ label: t('set.particles', { n: nPart, total: (nPart ** 3).toLocaleString() }), min: 24, max: 80, step: 1, value: nPart, fmt: (v) => `${v}³`, onInput: (v) => (nPart = v) });
    P.body.append(
      select(t('set.mode'), [['simple', t('set.mode.simple')], ['advanced', t('set.mode.advanced')]], s.mode, (v) => settings.set('mode', v)).root,
      select(t('set.lang'), Object.entries(LANGS).map(([k, v]) => [k, v.name] as [string, string]), s.lang, (v) => settings.set('lang', v)).root,
      el('h3', {}, 'Accessibility'),
      select(t('set.palette'), [['classic', t('set.palette.classic')], ['viridis', t('set.palette.viridis')], ['cividis', t('set.palette.cividis')], ['mono', t('set.palette.mono')]], s.palette, (v) => settings.set('palette', v)).root,
      check(t('set.motion'), s.reducedMotion, (v) => settings.set('reducedMotion', v)),
      check(t('set.contrast'), s.highContrast, (v) => settings.set('highContrast', v)),
      check(t('set.largetext'), s.largeText, (v) => settings.set('largeText', v)),
      check(t('set.announce'), s.announce, (v) => settings.set('announce', v)),
      select(t('set.touch'), [['auto', 'Auto'], ['on', t('ui.on')], ['off', t('ui.off')]], s.touchLayout, (v) => settings.set('touchLayout', v)).root,
      el('h3', {}, t('set.quality')),
      select(t('set.quality'), [['auto', t('set.quality.auto', { tier: TIERS[detected].label })], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High (original)'], ['ultra', 'Ultra']], s.quality, (v) => {
        settings.set('quality', v);
        nPart = TIERS[v === 'auto' ? detected : v].nPart; build();
      }).root,
      np.root,
      el('div', { class: 'v2-row' }, button(t('set.applyParticles'), () => { app.rebuild({ nPart }); toast(`${nPart}³ = ${(nPart ** 3).toLocaleString()} particles`); }, { cls: 'btn primary' })),
      el('p', { class: 'v2-muted' }, t('set.quality.note')),
      el('h3', {}, 'Display'),
      check(t('set.timeline'), s.showTimeline, (v) => settings.set('showTimeline', v)),
      check(t('set.explainer'), s.showExplainer, (v) => settings.set('showExplainer', v)),
      check(t('set.achToasts'), s.achievementsToasts, (v) => settings.set('achievementsToasts', v)),
      slider({ label: t('set.music'), min: 0, max: 1, step: 0.05, value: s.musicVolume, fmt: (v) => Math.round(v * 100) + '%', onInput: (v) => settings.set('musicVolume', v) }).root,
      el('div', { class: 'v2-row' }, button(t('ui.replay'), extras.replayTutorial), button(t('set.reset'), () => { localStorage.removeItem('genesis.v2.settings'); location.reload(); }, { cls: 'btn danger' })),
    );
    const xr = extras.xr();
    if (xr) P.body.append(el('h3', {}, 'VR / AR'), xr);
  };
  build();
  onLang(build);
  const show = P.show.bind(P);
  P.show = () => { nPart = app.params.nPart; build(); show(); };
  return P;
}

// ------------------------------------------------------------------ Command palette (Ctrl+K)
export function commandPalette(v2: V2) {
  const box = el('div', { id: 'v2-palette', hidden: true, role: 'dialog', 'aria-label': t('cmd.title') });
  const input = el('input', { type: 'text', placeholder: t('cmd.title'), 'aria-label': t('cmd.title'), 'aria-controls': 'v2-pal-list', role: 'combobox', 'aria-expanded': 'true' });
  const list = el('ul', { class: 'pal-list', id: 'v2-pal-list', role: 'listbox' });
  box.append(el('div', { class: 'pal-box' }, input, list));
  document.body.append(box);
  let sel = 0, shown: Command[] = [];
  const label = (c: Command) => (typeof c.label === 'function' ? c.label() : c.label);
  /** fuzzy-ish score: all query words must appear; earlier and label matches rank higher */
  const score = (c: Command, q: string): number => {
    if (!q) return 1;
    const hay = (label(c) + ' ' + (c.keywords ?? '') + ' ' + c.cat).toLowerCase();
    let s = 0;
    for (const w of q.split(/\s+/)) { const i = hay.indexOf(w); if (i < 0) return -1; s += 10 - Math.min(9, i / 4); if (label(c).toLowerCase().includes(w)) s += 5; }
    return s;
  };
  const render = () => {
    const q = input.value.trim().toLowerCase();
    shown = v2.commands.map((c) => [c, score(c, q)] as const).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([c]) => c);
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    list.innerHTML = '';
    if (!shown.length) list.append(el('li', {}, t('cmd.empty')));
    shown.forEach((c, i) => {
      const li = el('li', { role: 'option', 'aria-selected': String(i === sel), id: 'pal-' + i, onclick: () => run(c) }, el('span', {}, label(c)), el('span', { class: 'cat' }, t('cmd.cat.' + c.cat), c.key ? ' · ' : '', c.key ? el('kbd', {}, c.key) : ''));
      list.append(li);
    });
    input.setAttribute('aria-activedescendant', 'pal-' + sel);
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  };
  const close = () => { box.hidden = true; };
  const run = (c: Command) => { close(); try { c.run(); v2.track('palette'); } catch (e) { toast(String(e)); } };
  const open = () => { box.hidden = false; input.value = ''; sel = 0; render(); input.focus(); };
  input.addEventListener('input', () => { sel = 0; render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = Math.min(shown.length - 1, sel + 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { if (shown[sel]) run(shown[sel]); e.preventDefault(); }
    else if (e.key === 'Escape') close();
    e.stopPropagation();
  });
  box.addEventListener('pointerdown', (e) => { if (e.target === box) close(); });
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); box.hidden ? open() : close(); }
  }, true);
  onLang(() => { input.placeholder = t('cmd.title'); });
  // index every existing slider as a "parameter" command (opens its panel and focuses it)
  const indexSliders = () => {
    document.querySelectorAll<HTMLInputElement>('#panels input[type=range]').forEach((inp) => {
      const id = 'param.' + inp.id;
      if (v2.commands.some((c) => c.id === id)) return;
      const lbl = document.querySelector(`label[for="${inp.id}"]`)?.firstChild?.textContent?.trim() ?? inp.id;
      const panel = inp.closest('.panel') as HTMLElement | null;
      const ptitle = panel?.querySelector('h2')?.textContent ?? '';
      v2.addCommand({ id, label: `${lbl} — ${ptitle}`, cat: 'param', keywords: ptitle, run: () => { if (panel) panel.hidden = false; inp.focus(); inp.scrollIntoView({ block: 'center' }); } });
    });
  };
  setTimeout(indexSliders, 500);
  return { open, close, reindex: indexSliders };
}
