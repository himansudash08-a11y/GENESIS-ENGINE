/** v2 persistent user settings (localStorage). Defaults reproduce the pre-v2 behaviour wherever a setting touches an existing screen. */
export type Mode = 'simple' | 'advanced';
export type PaletteName = 'classic' | 'viridis' | 'cividis' | 'mono';
export type QualityTier = 'auto' | 'low' | 'medium' | 'high' | 'ultra';

export interface Settings {
  mode: Mode;
  palette: PaletteName;
  reducedMotion: boolean;
  highContrast: boolean;
  largeText: boolean;
  quality: QualityTier;
  lang: string;
  showTimeline: boolean;
  showExplainer: boolean;
  touchLayout: 'auto' | 'on' | 'off';
  announce: boolean; // screen-reader announcements of major events
  musicOn: boolean;
  musicVolume: number; // 0..1
  achievementsToasts: boolean;
}

const KEY = 'genesis.v2.settings';

export function defaultSettings(env: { firstVisit: boolean; prefersReducedMotion: boolean; lang?: string }): Settings {
  return {
    // first visits get Simple mode; returning pre-v2 users keep the classic (Advanced) layout
    mode: env.firstVisit ? 'simple' : 'advanced',
    palette: 'classic',
    reducedMotion: env.prefersReducedMotion,
    highContrast: false,
    largeText: false,
    quality: 'auto',
    lang: env.lang ?? 'en',
    showTimeline: true,
    showExplainer: env.firstVisit,
    touchLayout: 'auto',
    announce: true,
    musicOn: false,
    musicVolume: 0.5,
    achievementsToasts: true,
  };
}

/** Merge stored JSON over defaults, ignoring unknown keys and wrong types (robust to old/corrupt storage). */
export function mergeSettings(base: Settings, stored: unknown): Settings {
  const out: Settings = { ...base };
  if (!stored || typeof stored !== 'object') return out;
  for (const [k, v] of Object.entries(stored as Record<string, unknown>)) {
    if (!(k in base)) continue;
    const cur = (base as any)[k];
    if (typeof v === typeof cur) (out as any)[k] = v;
  }
  out.musicVolume = Math.max(0, Math.min(1, out.musicVolume));
  return out;
}

type Fn = (s: Settings, changed: keyof Settings | null) => void;

export class SettingsStore {
  s: Settings;
  private subs: Fn[] = [];
  constructor(private storage: Pick<Storage, 'getItem' | 'setItem'> | null, env: { firstVisit: boolean; prefersReducedMotion: boolean; lang?: string }) {
    let stored: unknown = null;
    try { stored = JSON.parse(storage?.getItem(KEY) ?? 'null'); } catch { stored = null; }
    this.s = mergeSettings(defaultSettings(env), stored);
    // Owner's request: always open in English. A stored language choice is ignored on load;
    // another language applies only when chosen in this visit or asked for with ?lang= in the URL.
    this.s.lang = env.lang ?? 'en';
  }
  get<K extends keyof Settings>(k: K): Settings[K] { return this.s[k]; }
  set<K extends keyof Settings>(k: K, v: Settings[K]) {
    if (this.s[k] === v) return;
    this.s[k] = v;
    try { this.storage?.setItem(KEY, JSON.stringify(this.s)); } catch { /* storage full or blocked: keep in memory */ }
    for (const f of this.subs) f(this.s, k);
  }
  on(f: Fn) { this.subs.push(f); f(this.s, null); }
}
