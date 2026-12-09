import type { App } from '../app';
import { button } from '../ui/ui';
import { darkMatterLab } from './darkMatterLab';
import { missions } from './missions';

/** Feature modules registered here (steps 2–5 + stretch). */
export function installFeatures(app: App) {
  const dm = darkMatterLab(app);
  app.addTool(button('🌑 Dark Matter Lab', () => dm.panel.toggle(), { key: 'D', title: 'Dark matter models & halo finder (Shift+D)' }));
  const ms = missions(app);
  app.addTool(button('🧩 Missions', () => ms.menu.toggle(), { key: 'M', title: 'Mystery missions (M)' }));
  (window as any).features = { dm, ms };
  Object.assign(app.shortcuts, { h: () => app.findHalos(), n: () => dm.next(), m: () => ms.menu.toggle(), D: () => dm.panel.toggle() });
}
