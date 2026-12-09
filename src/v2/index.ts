import './v2.css';
import type { App } from '../app';
import type { Legacy, V2, Command } from './context';
import { SettingsStore } from './settings';
import { el, Panel } from '../ui/ui';
import { t, setLang } from './i18n';
import { toolbarHeight, loading, friendlyErrors, liveRegion, tooltips, applySettings, translateLegacy, exploreMenu } from './shell';
import { simpleMode, explainer, glossaryPanel, settingsPanel, commandPalette } from './panels1';
import { tutorial } from './tutorial';
import { installPhase2 } from './phase2';
import { installPhase3 } from './phase3';
import { installPhase4 } from './phase4';
import { installPhase5 } from './phase5';
import { installPhase6 } from './phase6';
import { installExtras } from './extras';

/** Adapter so v2 can show/hide the pre-v2 Physics panel (created in main.ts) without touching it. */
function domPanel(id: string): Panel | null {
  const root = document.getElementById(id);
  if (!root) return null;
  return { root, show: () => { root.hidden = false; }, hide: () => { root.hidden = true; }, toggle: () => { root.hidden = !root.hidden; }, get visible() { return !root.hidden; } } as unknown as Panel;
}

export function installV2(app: App, legacyIn: Omit<Legacy, 'universe'>, firstVisit: boolean) {
  const params = new URLSearchParams(location.search);
  const settings = new SettingsStore(localStorage, { firstVisit, prefersReducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, lang: params.get('lang') ?? undefined });
  if (params.get('lang')) settings.set('lang', params.get('lang')!);
  setLang(settings.get('lang'));
  const announceRaw = liveRegion();
  const commands: Command[] = [];
  let explore: ReturnType<typeof exploreMenu> | null = null;
  const pendingExplore: Parameters<V2['explore']>[0][] = [];
  const v2: V2 = {
    app, settings, commands,
    legacy: { ...legacyIn, universe: domPanel('universe') },
    addCommand: (c) => { const i = commands.findIndex((x) => x.id === c.id); if (i >= 0) commands[i] = c; else commands.push(c); },
    announce: (s) => { if (settings.get('announce')) announceRaw(s); },
    explore: (it) => (explore ? explore.add(it) : pendingExplore.push(it)),
    track: (ev, data) => app.emit('v2track', { ev, data }),
  };
  (window as any).v2 = v2;

  // ---- Phase 1: friendly layer
  toolbarHeight();
  loading(v2);
  friendlyErrors(v2);
  tooltips();
  explore = exploreMenu(v2);
  pendingExplore.forEach((it) => explore!.add(it));
  const simple = simpleMode(v2);
  applySettings(v2);
  translateLegacy();
  explainer(v2);
  const gloss = glossaryPanel(v2);
  const palette = commandPalette(v2);
  const tut = tutorial(v2, { openQuick: () => (settings.get('mode') === 'simple' ? simple.show() : v2.legacy.universe?.show()) });
  let xrFactory: () => HTMLElement | null = () => null;
  const settingsP = settingsPanel(v2, { replayTutorial: () => { settingsP.hide(); tut.start(); }, xr: () => xrFactory() });
  app.addTool(Object.assign(el('button', { class: 'btn', title: 'Search every action, setting, lesson (Ctrl+K)', 'aria-keyshortcuts': 'Control+K', onclick: () => palette.open() }, t('tool.palette'))));
  app.addTool(Object.assign(el('button', { class: 'btn', title: 'Settings: language, accessibility, quality (,)', 'aria-keyshortcuts': ',', onclick: () => settingsP.toggle() }, '⚙')));

  // legacy actions + panels into the command palette
  const L = v2.legacy;
  const legacyCmds: [string, string, () => void, string?][] = [
    ['Play / pause', 'time run stop', () => app.setPlaying(!app.playing), 'Space'], ['Restart from the Big Bang', 'rebuild reset', () => app.rebuild(), 'R'],
    ['Find halos', 'halo cluster friends of friends', () => app.findHalos(), 'H'], ['Inspect next halo', 'rotation curve', () => L.dm.next(), 'N'],
    ['Physics panel (Laws of Physics)', 'omega hubble sigma8 seed', () => L.universe?.toggle(), 'L'], ['Dark Matter Lab', 'cdm wdm mond', () => L.dm.panel.toggle(), 'Shift+D'],
    ['Missions menu', 'game score', () => L.ms.menu.toggle(), 'M'], ['Mission: The Missing Mass', 'rotation galaxy', () => L.ms.mm.show()], ['Mission: The Hubble Tension', 'h0 67 73', () => L.ms.ht.show()], ['Mission: Fine-Tuning', 'constants alpha strong', () => L.ms.ft.show()],
    ['Great Silence (Drake equation)', 'fermi aliens seti', () => L.gs.toggle(), 'F'], ['God Tools', 'black hole collide dark energy', () => L.god.toggle(), 'G'],
    ['Drop a black hole at the centre', 'god', () => app.shortcuts.b?.(), 'B'], ['Inject dark energy', 'god expansion', () => app.shortcuts.j?.(), 'J'], ['Collide the two biggest clusters', 'god merger', () => app.shortcuts.k?.(), 'K'],
    ['Sound on/off (drone)', 'audio sonification', () => app.shortcuts.v?.(), 'V'], ['Screenshot (PNG)', 'save image', () => app.shortcuts.p?.(), 'P'], ['Guided tour (classic)', 'tour demo', () => L.tour.toggle(), 'T'],
    ['CMB viewer', 'microwave background', () => L.st.cmb.toggle(), 'C'], ['Multiverse (2 universes)', 'compare', () => L.st.mv.toggle(), 'U'], ['Gallery of 12 universes', 'preset', () => L.st.gal.toggle(), 'Y'],
    ['Keyboard shortcuts & help', 'keys', () => L.help.toggle(), '?'], ['Settings', 'language accessibility quality palette', () => settingsP.toggle(), ','],
    ['Glossary', 'words terms meaning', () => gloss.open(), 'I'], ['Replay the tutorial', 'help onboarding', () => tut.start()],
    ['Simple mode', 'beginner', () => settings.set('mode', 'simple')], ['Advanced mode', 'expert everything', () => settings.set('mode', 'advanced')],
    ['Colour-blind safe palette (viridis)', 'accessibility colour', () => settings.set('palette', 'viridis')], ['High contrast on/off', 'accessibility', () => settings.set('highContrast', !settings.get('highContrast'))],
    ['Reduce motion on/off', 'accessibility animation', () => settings.set('reducedMotion', !settings.get('reducedMotion'))], ['Hindi / हिन्दी', 'language', () => settings.set('lang', 'hi')], ['English', 'language', () => settings.set('lang', 'en')],
    ['“What am I looking at?” on/off', 'explain', () => settings.set('showExplainer', !settings.get('showExplainer'))],
  ];
  legacyCmds.forEach(([label, kw, run, key], i) => v2.addCommand({ id: 'legacy.' + i, label, cat: /panel|Lab|menu|Mission|Silence|Tools|viewer|Gallery|help|Settings|Glossary|Multiverse/.test(label) ? 'panel' : /mode|palette|contrast|motion|Hindi|English|on\/off/.test(label) ? 'setting' : 'action', keywords: kw, key, run }));
  v2.explore({ id: 'glossary', icon: '📖', label: () => t('gl.title'), group: 'Play & learn', open: () => gloss.open() });
  v2.explore({ id: 'settings', icon: '⚙', label: () => t('set.title'), group: 'App', open: () => settingsP.show() });

  // touch: double-tap the view to play/pause
  let lastTap = 0;
  app.view.renderer.domElement.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch') return;
    const now = performance.now();
    if (now - lastTap < 300) app.setPlaying(!app.playing);
    lastTap = now;
  });

  // v2 keyboard shortcuts (separate listener; does not alter the legacy map)
  const v2keys: Record<string, () => void> = { x: () => explore!.toggle(), ',': () => settingsP.toggle(), i: () => gloss.open() };
  window.addEventListener('keydown', (e) => {
    const tg = e.target as HTMLElement;
    if (tg instanceof HTMLInputElement && tg.type === 'text') return;
    if (tg instanceof HTMLTextAreaElement || tg instanceof HTMLSelectElement || e.ctrlKey || e.metaKey || e.altKey) return;
    const f = v2keys[e.key];
    if (f) { e.preventDefault(); f(); }
  });
  // add v2 shortcuts to the existing help dialog (append only)
  const helpDl = L.help.body.querySelector('dl');
  if (helpDl) for (const [k, d] of [['Ctrl+K', 'search everything (command palette)'], ['X', 'Explore menu (all v2 features)'], [',', 'settings'], ['I', 'glossary'], ['1–6', 'jump to a cosmic epoch'], ['Ctrl+Z / Ctrl+Shift+Z', 'undo / redo parameter changes'], ['Shift+P', 'photo mode'], ['Double-tap', 'play / pause (touch)']] as const) helpDl.append(el('dt', {}, el('kbd', {}, k)), el('dd', {}, d));

  // ---- later phases (each self-contained)
  const ctx = { v2, v2keys, gloss, palette, settingsP, tut, setXR: (f: () => HTMLElement | null) => (xrFactory = f) };
  installPhase2(ctx);
  installPhase3(ctx);
  installPhase4(ctx);
  installPhase5(ctx);
  installPhase6(ctx);
  installExtras(ctx);
  palette.reindex();

  if (tut.shouldAutoStart(firstVisit)) setTimeout(() => tut.start(), 900);
  if (settings.get('mode') === 'simple') v2.legacy.universe?.hide();
  return v2;
}

export type V2Ctx = { v2: V2; v2keys: Record<string, () => void>; gloss: ReturnType<typeof glossaryPanel>; palette: ReturnType<typeof commandPalette>; settingsP: Panel; tut: ReturnType<typeof tutorial>; setXR: (f: () => HTMLElement | null) => void };
