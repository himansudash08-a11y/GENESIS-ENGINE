/**
 * Minimal i18n: t(key, vars). English is the source of truth; other languages fall back to English per key.
 * Add a language: create `xx.ts` exporting a Partial<typeof en> and register it in LANGS.
 */
import { en } from './en';
import { hi } from './hi';

export type Dict = Record<string, string>;
export const LANGS: Record<string, { name: string; dict: Dict }> = {
  en: { name: 'English', dict: en },
  hi: { name: 'हिन्दी (Hindi)', dict: hi },
};

let current = 'en';
const subs: (() => void)[] = [];

export function setLang(l: string) {
  current = LANGS[l] ? l : 'en';
  document.documentElement.lang = current;
  subs.forEach((f) => f());
}
export const getLang = () => current;
export function onLang(f: () => void) { subs.push(f); }

export function t(key: string, vars?: Record<string, string | number>): string {
  let s = LANGS[current]?.dict[key] ?? en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Pure lookup for tests / non-DOM use. */
export function translate(lang: string, key: string, vars?: Record<string, string | number>): string {
  let s = LANGS[lang]?.dict[key] ?? en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Keys present in English but missing in a language (used by a test to track coverage). */
export function missingKeys(lang: string): string[] {
  const d = LANGS[lang]?.dict ?? {};
  return Object.keys(en).filter((k) => !(k in d));
}
