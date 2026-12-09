import type { App } from '../app';
import type { Panel } from '../ui/ui';
import type { SettingsStore } from './settings';

/** A searchable action for the command palette. */
export interface Command {
  id: string;
  label: string | (() => string);
  cat: 'action' | 'panel' | 'param' | 'setting' | 'epoch' | 'preset' | 'lesson' | 'glossary';
  keywords?: string;
  key?: string;
  run: () => void;
}

/** Handles to the pre-v2 feature modules (read-only use by v2). */
export interface Legacy {
  dm: { panel: Panel; inspector: Panel; inspect: (h: any) => void; next: () => void };
  ms: { menu: Panel; mm: Panel; ht: Panel; ft: Panel };
  gs: Panel; god: Panel; help: Panel;
  tour: { start: () => void; stop: () => void; toggle: () => void; active: boolean };
  sound: { toggle: () => boolean; on: boolean };
  st: { cmb: Panel; mv: Panel; gal: Panel };
  universe: Panel | null;
}

export interface V2 {
  app: App;
  settings: SettingsStore;
  legacy: Legacy;
  commands: Command[];
  addCommand(c: Command): void;
  /** polite screen-reader announcement */
  announce(text: string): void;
  /** register a v2 panel opener in the Explore menu */
  explore(item: { id: string; icon: string; label: () => string; group: string; open: () => void }): void;
  /** emit a named achievement-relevant event */
  track(ev: string, data?: unknown): void;
}
