import type { App } from '../app';
/** Stretch features (CMB viewer, multiverse, gallery) — filled in after steps 1–7. */
export function stretch(_app: App) {
  return { shortcuts: {} as Record<string, () => void> };
}
