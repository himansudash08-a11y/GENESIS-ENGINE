/** Tiny DOM helpers — no framework. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, any> = {}, ...kids: (Node | string | null | undefined)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c !== null && c !== undefined) e.append(c);
  return e;
}

let sliderId = 0;
export interface Slider { root: HTMLElement; input: HTMLInputElement; set(v: number): void; get(): number }

export function slider(o: { label: string; min: number; max: number; step: number; value: number; fmt?: (v: number) => string; onInput: (v: number) => void; onChange?: (v: number) => void; note?: string; title?: string }): Slider {
  const id = 'sl' + sliderId++;
  const fmt = o.fmt ?? ((v: number) => String(v));
  const out = el('output', { for: id, class: 'val' }, fmt(o.value));
  const input = el('input', { type: 'range', id, min: o.min, max: o.max, step: o.step, value: o.value, 'aria-valuetext': fmt(o.value) });
  input.addEventListener('input', () => { const v = +input.value; out.textContent = fmt(v); input.setAttribute('aria-valuetext', fmt(v)); o.onInput(v); });
  if (o.onChange) input.addEventListener('change', () => o.onChange!(+input.value));
  const root = el('div', { class: 'slider', title: o.title }, el('label', { for: id }, o.label, ' ', out), input, o.note ? el('div', { class: 'note' }, o.note) : null);
  return {
    root, input,
    set(v) { input.value = String(v); out.textContent = fmt(v); input.setAttribute('aria-valuetext', fmt(v)); },
    get: () => +input.value,
  };
}

export function button(label: string, onClick: () => void, o: { title?: string; cls?: string; key?: string } = {}): HTMLButtonElement {
  return el('button', { class: o.cls ?? 'btn', title: o.title, 'aria-keyshortcuts': o.key, onclick: onClick }, label);
}

/** A small "approximation" badge; every simplification in the UI carries one. */
export function approx(text: string): HTMLElement {
  return el('div', { class: 'approx', role: 'note' }, el('span', { class: 'approx-tag' }, 'APPROX'), ' ', text);
}

export function toast(text: string, ms = 4000) {
  const host = document.getElementById('toasts')!;
  const t = el('div', { class: 'toast', role: 'status' }, text);
  host.append(t);
  setTimeout(() => t.remove(), ms);
}

export class Panel {
  root: HTMLElement;
  body: HTMLElement;
  constructor(public id: string, title: string, side: 'left' | 'right' | 'center' = 'right', onClose?: () => void) {
    this.body = el('div', { class: 'panel-body' });
    const close = el('button', { class: 'close', 'aria-label': `Close ${title}`, onclick: () => { this.hide(); onClose?.(); } }, '×');
    this.root = el('section', { class: `panel panel-${side}`, id, role: 'dialog', 'aria-label': title, hidden: true }, el('header', {}, el('h2', {}, title), close), this.body);
    this.root.addEventListener('keydown', (e) => { if (e.key === 'Escape') { this.hide(); onClose?.(); } });
    document.getElementById('panels')!.append(this.root);
  }
  show() { this.root.hidden = false; (this.root.querySelector('button,input,select') as HTMLElement | null)?.focus({ preventScroll: true }); }
  hide() { this.root.hidden = true; }
  toggle() { this.root.hidden ? this.show() : this.hide(); }
  get visible() { return !this.root.hidden; }
}

export interface Series { x: number[]; y: number[]; color: string; label: string; dash?: number[]; band?: number[] }

/** Minimal line chart on a canvas. */
export function lineChart(cv: HTMLCanvasElement, series: Series[], o: { xLabel: string; yLabel: string; xLog?: boolean; yMin?: number; yMax?: number; xMin?: number; xMax?: number; marker?: number }) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth || 300, H = cv.clientHeight || 160;
  cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  const L = 42, R = 8, T = 8, B = 30;
  const xs = series.flatMap((s) => s.x).filter(Number.isFinite), ys = series.flatMap((s) => s.y).filter(Number.isFinite);
  if (!xs.length) return;
  const fx = (v: number) => (o.xLog ? Math.log10(v) : v);
  let x0 = o.xMin ?? Math.min(...xs), x1 = o.xMax ?? Math.max(...xs);
  let y0 = o.yMin ?? Math.min(0, ...ys), y1 = o.yMax ?? Math.max(...ys) * 1.1;
  if (x1 === x0) x1 = x0 + 1;
  if (y1 === y0) y1 = y0 + 1;
  const X = (v: number) => L + ((fx(v) - fx(x0)) / (fx(x1) - fx(x0))) * (W - L - R);
  const Y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  c.strokeStyle = '#2a3550'; c.lineWidth = 1; c.font = '10px system-ui'; c.fillStyle = '#8fa0c0';
  for (let i = 0; i <= 4; i++) {
    const yv = y0 + ((y1 - y0) * i) / 4;
    c.beginPath(); c.moveTo(L, Y(yv)); c.lineTo(W - R, Y(yv)); c.stroke();
    c.fillText(fmtNum(yv), 2, Y(yv) + 3);
  }
  for (let i = 0; i <= 4; i++) {
    const xv = o.xLog ? Math.pow(10, fx(x0) + ((fx(x1) - fx(x0)) * i) / 4) : x0 + ((x1 - x0) * i) / 4;
    c.fillText(fmtNum(xv), X(xv) - 10, H - B + 12);
  }
  c.fillText(o.xLabel, W / 2 - 30, H - 4);
  c.fillText(o.yLabel, L + 4, T + 10);
  if (o.marker !== undefined) { c.strokeStyle = '#ffffff55'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(X(o.marker), T); c.lineTo(X(o.marker), H - B); c.stroke(); c.setLineDash([]); }
  for (const s of series) {
    if (s.band) {
      c.fillStyle = s.color + '30';
      c.beginPath();
      s.x.forEach((x, i) => (i ? c.lineTo(X(x), Y(s.y[i] + s.band![i])) : c.moveTo(X(x), Y(s.y[i] + s.band![i]))));
      for (let i = s.x.length - 1; i >= 0; i--) c.lineTo(X(s.x[i]), Y(s.y[i] - s.band[i]));
      c.fill();
    }
    c.strokeStyle = s.color; c.lineWidth = 2; c.setLineDash(s.dash ?? []);
    c.beginPath();
    let started = false;
    s.x.forEach((x, i) => {
      const y = s.y[i];
      if (!Number.isFinite(y) || (o.xLog && x <= 0)) return;
      started ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y));
      started = true;
    });
    c.stroke(); c.setLineDash([]);
  }
  // legend
  let ly = T + 10;
  c.font = '10px system-ui';
  for (const s of series) {
    c.fillStyle = s.color; c.fillRect(W - R - 130, ly - 7, 10, 3);
    c.fillStyle = '#c8d3ea'; c.fillText(s.label.slice(0, 26), W - R - 116, ly - 3);
    ly += 12;
  }
}

export function fmtNum(v: number): string {
  const a = Math.abs(v);
  if (a === 0) return '0';
  if (a >= 1e4 || a < 1e-2) return v.toExponential(1);
  if (a >= 100) return v.toFixed(0);
  if (a >= 10) return v.toFixed(1);
  return v.toFixed(2);
}

export function sci(v: number, d = 2): string {
  if (!Number.isFinite(v)) return '—';
  const e = Math.floor(Math.log10(Math.abs(v)));
  if (Math.abs(e) < 4) return v.toPrecision(d + 1);
  return `${(v / 10 ** e).toFixed(d)}×10^${e}`;
}
