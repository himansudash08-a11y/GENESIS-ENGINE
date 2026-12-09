import type { App } from '../app';
import { button, el, Panel, toast } from '../ui/ui';
import { darkMatterLab } from './darkMatterLab';
import { missions } from './missions';
import { greatSilence } from './greatSilence';
import { godTools } from './godTools';
import { Sonifier } from './audio';
import { makeTour } from './tour';
import { stretch } from './stretch';

/** Feature modules registered here (steps 2–5 + stretch). */
export function installFeatures(app: App) {
  // v2: detect a first visit before any legacy code writes to localStorage
  const firstVisit = !Object.keys(localStorage).some((k) => k.startsWith('genesis.'));
  const panels: Panel[] = [];
  const dm = darkMatterLab(app);
  const ms = missions(app);
  const gs = greatSilence(app);
  const god = godTools(app);
  panels.push(dm.panel, ms.menu, gs, god);
  app.addTool(button('🌑 Dark Matter Lab', () => dm.panel.toggle(), { key: 'Shift+D', title: 'Dark matter models & halo finder (Shift+D)' }));
  app.addTool(button('🧩 Missions', () => ms.menu.toggle(), { key: 'M', title: 'Mystery missions (M)' }));
  app.addTool(button('📡 Great Silence', () => gs.toggle(), { key: 'F', title: 'Fermi paradox / Drake Monte Carlo (F)' }));
  app.addTool(button('⚡ God Tools', () => god.toggle(), { key: 'G', title: 'Black holes, dark energy, collisions (G)' }));

  const sound = new Sonifier(app);
  const soundBtn = button('🔇 Sound', () => { const on = sound.toggle(); soundBtn.textContent = on ? '🔊 Sound' : '🔇 Sound'; soundBtn.setAttribute('aria-pressed', String(on)); }, { key: 'V', title: 'Sonification of structure growth (V)' });
  app.addTool(soundBtn);

  const shot = () => {
    const url = app.view.screenshot();
    const a = el('a', { href: url, download: `genesis-${app.params.seed}-z${(1 / app.state.a - 1).toFixed(2)}.png` });
    document.body.append(a); a.click(); a.remove();
    toast('Screenshot saved.');
  };
  app.addTool(button('📷', shot, { key: 'P', title: 'Save screenshot (P)' }));

  const uni = document.getElementById('universe')!;
  const tour = makeTour(app, [
    { title: 'A universe in a box', secs: 10, text: 'This cube is 100 million parsecs (per h) across: a slice of the cosmos that expands with the universe. Each of its 216,000 dots stands for about 400 billion suns of matter. We start 50 million years after the Big Bang, when matter is almost perfectly smooth.', action: () => { panels.forEach((p) => p.hide()); uni.hidden = true; app.rebuild(); app.dlna = 0.035; app.view.controls.autoRotate = true; } },
    { title: 'Gravity wins', secs: 12, text: 'Press play. Regions that started slightly denser pull in their surroundings. Matter drains out of voids into sheets, then filaments, then dense knots. This network is the cosmic web, and real galaxy surveys see the same pattern.', action: () => app.setPlaying(true) },
    { title: 'The clock and the ruler', secs: 9, text: 'Along the bottom: scale factor a (the size of the universe relative to today), redshift z, cosmic time, and σδ, which measures how clumpy matter has become. Expansion follows the Friedmann equation for the values in the Physics panel.' },
    { title: 'Halos: where galaxies live', secs: 10, text: 'The halo finder links particles that sit close together. Blue markers show the halos it found. The biggest is a galaxy cluster about a thousand trillion times the mass of the Sun. Click any halo to inspect it.', action: () => { app.findHalos(); setTimeout(() => app.halos[0] && dm.inspect(app.halos[0]), 900); } },
    { title: 'The missing mass', secs: 11, text: 'Its rotation curve shows how fast things orbit at each radius. The dashed orange line is what visible matter alone could hold. The gap between the curves is dark matter, which makes up about 85% of all matter and has never been seen directly.' },
    { title: 'Rewrite the laws', secs: 10, text: 'The Physics panel changes the laws live. More dark energy means faster expansion, and structure freezes. Here we inject some.', action: () => { dm.inspector.hide(); app.send({ type: 'darkEnergy', amount: 1.5 }); } },
    { title: 'God tools', secs: 10, text: 'You can drop a black hole, or launch the two biggest clusters at each other. Here they collide at about 2,000 km/s.', action: () => { app.send({ type: 'darkEnergy', amount: -1.5 }); app.send({ type: 'collide' }); } },
    { title: 'Mysteries to solve', secs: 10, text: 'The Missions use simplified models of three real open problems: the missing mass, the Hubble tension (67 vs 73 km/s/Mpc) and the fine-tuning of constants. Each mission scores you and explains what scientists actually know.', action: () => ms.menu.show() },
    { title: 'Are we alone?', secs: 9, text: 'Great Silence runs the Drake equation thousands of times with honest uncertainty, then places possible civilisations in these halos. With wide priors, "alone in the galaxy" comes out likely, though nobody really knows.', action: () => { ms.menu.hide(); gs.show(); } },
    { title: 'Your turn', secs: 8, text: 'Every universe is reproducible: the seed and all settings are stored in the URL. Press ? for keyboard shortcuts. Each simplification in the app has a yellow APPROX label.', action: () => { gs.hide(); } },
  ]);
  app.addTool(button('🎬 Tour', () => tour.toggle(), { key: 'T', title: 'Narrated guided tour (T)' }));

  // help overlay
  const help = new Panel('help', 'Keyboard & help', 'center');
  const keys: [string, string][] = [
    ['Space', 'play / pause'], ['.', 'single step'], ['[ ]', 'slower / faster'], ['R', 'restart this universe'], ['O', 'toggle auto-rotate'],
    ['W A S D Q E', 'fly camera (Shift = fast)'], ['Mouse', 'drag orbit · scroll zoom · right-drag pan · click halo'],
    ['L', 'physics panel'], ['Shift+D', 'dark matter lab'], ['H', 'find halos'], ['N', 'next halo (inspect + fly)'],
    ['M', 'missions'], ['F', 'Great Silence'], ['G', 'god tools'], ['B', 'drop black hole at centre'], ['J', 'inject dark energy'], ['K', 'collide clusters'],
    ['V', 'sound on/off'], ['P', 'screenshot'], ['T', 'guided tour'], ['C', 'CMB viewer'], ['U', 'multiverse compare'], ['Y', 'gallery of universes'], ['?', 'this help'], ['Esc', 'close panel'],
  ];
  help.body.append(el('dl', { class: 'kv' }, ...keys.flatMap(([k, v]) => [el('dt', {}, el('kbd', {}, k)), el('dd', {}, v)])),
    el('p', { class: 'science' }, 'Every control is a native button, slider or select, so Tab / Shift+Tab move through them. Panels are labelled dialogs, and Esc closes the focused one.'));
  app.addTool(button('?', () => help.toggle(), { key: '?', title: 'Keyboard shortcuts & help (?)' }));

  const st = stretch(app);
  Object.assign(app.shortcuts, {
    h: () => app.findHalos(), n: () => dm.next(), D: () => dm.panel.toggle(), m: () => ms.menu.toggle(), f: () => gs.toggle(), g: () => god.toggle(),
    v: () => soundBtn.click(), p: shot, t: () => tour.toggle(), '?': () => help.toggle(), ...st.shortcuts,
  });
  (window as any).features = { dm, ms, gs, god, tour, sound, help, st };
  // v2 (additive): friendly layer, science views, learning, sharing — see src/v2/
  import('../v2/index').then((m) => m.installV2(app, { dm, ms, gs, god, help, tour, sound, st }, firstVisit)).catch((e) => console.error('v2 failed to load', e));
  if (!localStorage.getItem('genesis.seenTour')) { localStorage.setItem('genesis.seenTour', '1'); toast('New here? Press T (or 🎬 Tour) for a 90-second guided tour.', 7000); }
}
