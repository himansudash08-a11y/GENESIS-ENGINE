import { App } from '../app';
import { el, button } from '../ui/ui';

export interface TourStep { title: string; text: string; secs: number; action?: () => void }

/** On-screen narrated guided tour (~90 s). Keyboard: T start/stop, → next, ← back. */
export function makeTour(app: App, steps: TourStep[]) {
  const box = document.getElementById('tour')!;
  let i = -1, timer: number | undefined, auto = true;
  const render = () => {
    const s = steps[i];
    box.innerHTML = '';
    const autoBtn = button(auto ? '⏸ Hold' : '▶ Auto', () => { auto = !auto; render(); });
    box.append(
      el('h3', {}, `${i + 1}/${steps.length} · ${s.title}`),
      el('p', { style: 'margin:4px 0 10px' }, s.text),
      el('div', { class: 'row' },
        button('← Back', () => go(i - 1)), button(i === steps.length - 1 ? 'Finish' : 'Next →', () => go(i + 1), { cls: 'btn primary' }),
        autoBtn, button('✕ End tour', stop)),
    );
    clearTimeout(timer);
    if (auto) timer = window.setTimeout(() => go(i + 1), s.secs * 1000);
  };
  const go = (k: number) => {
    if (k >= steps.length) return stop();
    if (k < 0) k = 0;
    i = k;
    box.hidden = false;
    steps[i].action?.();
    render();
    (box.querySelector('.btn.primary') as HTMLElement)?.focus({ preventScroll: true });
  };
  function stop() { clearTimeout(timer); box.hidden = true; i = -1; }
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.stopPropagation(); go(i + 1); }
    if (e.key === 'ArrowLeft') { e.stopPropagation(); go(i - 1); }
    if (e.key === 'Escape') stop();
  });
  return { start: () => go(0), stop, toggle: () => (i < 0 ? go(0) : stop()), get active() { return i >= 0; }, app };
}
