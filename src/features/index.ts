import type { App } from '../app';
import { button } from '../ui/ui';
import { darkMatterLab } from './darkMatterLab';

/** Feature modules registered here (steps 2–5 + stretch). */
export function installFeatures(app: App) {
  const dm = darkMatterLab(app);
  app.addTool(button('🌑 Dark Matter Lab', () => dm.panel.toggle(), { key: 'D', title: 'Dark matter models & halo finder (Shift+D)' }));
  (window as any).features = { dm };
  Object.assign(app.shortcuts, { h: () => app.findHalos(), n: () => dm.next(), D: () => dm.panel.toggle() });
}
