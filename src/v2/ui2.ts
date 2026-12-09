import { el } from '../ui/ui';
import { t } from './i18n';

export type Trust = 'REAL' | 'MODEL' | 'APPROXIMATION';

/** Trust tag shown on every v2 science view (REAL / MODEL / APPROXIMATION). */
export function tag(kind: Trust, extra?: string): HTMLElement {
  const key = kind === 'REAL' ? 'real' : kind === 'MODEL' ? 'model' : 'approx';
  return el('span', { class: `trust trust-${key}`, title: t(`tag.${key}.tip`) + (extra ? ' ' + extra : ''), role: 'note' }, t(`tag.${key}`));
}

/** A labelled science block: heading + trust tag + content. */
export function block(title: string, kind: Trust, ...kids: (Node | string)[]): HTMLElement {
  return el('div', { class: 'v2-block' }, el('h3', {}, title, ' ', tag(kind)), ...kids);
}

/** Canvas with device-pixel-ratio scaling; returns ctx sized in CSS px. */
export function canvas2d(cv: HTMLCanvasElement, h?: number): { c: CanvasRenderingContext2D; W: number; H: number } {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth || 320, H = h ?? (cv.clientHeight || 180);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const c = cv.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c, W, H };
}

export function download(name: string, data: string | Blob, type = 'application/octet-stream') {
  const blob = typeof data === 'string' ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function select<T extends string>(label: string, options: [T, string][], value: T, onChange: (v: T) => void): { root: HTMLElement; sel: HTMLSelectElement } {
  const sel = el('select', { 'aria-label': label }, ...options.map(([v, n]) => el('option', { value: v }, n)));
  sel.value = value;
  sel.addEventListener('change', () => onChange(sel.value as T));
  return { root: el('label', { class: 'v2-field' }, el('span', {}, label), sel), sel };
}

export function check(label: string, value: boolean, onChange: (v: boolean) => void): HTMLElement {
  const i = el('input', { type: 'checkbox' });
  i.checked = value;
  i.addEventListener('change', () => onChange(i.checked));
  return el('label', { class: 'v2-check' }, i, ' ', label);
}
