import type { App } from '../app';
import { button } from '../ui/ui';
import { darkMatterLab } from './darkMatterLab';
import { missions } from './missions';
import { greatSilence } from './greatSilence';

/** Feature modules registered here (steps 2–5 + stretch). */
export function installFeatures(app: App) {
  const dm = darkMatterLab(app);
  app.addTool(button('🌑 Dark Matter Lab', () => dm.panel.toggle(), { key: 'D', title: 'Dark matter models & halo finder (Shift+D)' }));
  const ms = missions(app);
  app.addTool(button('🧩 Missions', () => ms.menu.toggle(), { key: 'M', title: 'Mystery missions (M)' }));
  const gs = greatSilence(app);
  app.addTool(button('📡 Great Silence', () => gs.toggle(), { key: 'F', title: 'Fermi paradox / Drake Monte Carlo (F)' }));
  (window as any).features = { dm, ms, gs };
  Object.assign(app.shortcuts, { h: () => app.findHalos(), n: () => dm.next(), m: () => ms.menu.toggle(), f: () => gs.toggle(), D: () => dm.panel.toggle() });
}
