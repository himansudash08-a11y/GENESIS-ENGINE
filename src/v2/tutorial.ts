import { el, button } from '../ui/ui';
import type { V2 } from './context';
import { t, onLang } from './i18n';

const SEEN = 'genesis.v2.tutorialSeen';

/** 6-step interactive tutorial. Steps 2–5 wait for the user to actually do the thing (or press Next). */
export function tutorial(v2: V2, opts: { openQuick: () => void }) {
  const { app } = v2;
  const box = el('div', { id: 'v2-tutorial', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'tut-h', hidden: true });
  document.body.append(box);
  let step = -1;
  const done = [false, false, false, false, false, false];
  let highlighted: HTMLElement | null = null;
  const targets: (() => HTMLElement | null)[] = [
    () => null,
    () => document.getElementById('controls'),
    () => document.getElementById('view'),
    () => document.querySelector('#v2-simple:not([hidden]) input[type=range]') ?? document.querySelector('#universe input[type=range]'),
    () => null,
    () => document.getElementById('v2-explore-btn'),
  ];
  const mark = (i: number) => { if (step === i && !done[i]) { done[i] = true; render(); v2.announce(t('ui.done')); } };
  app.on('playing', (p: boolean) => p && mark(1));
  app.view.controls.addEventListener('start', () => mark(2));
  window.addEventListener('keydown', (e) => { if (/^[wasdqe]$/i.test(e.key)) mark(2); });
  app.on('params', () => mark(3));
  app.on('rebuild', () => mark(3));
  app.on('halos', (h: unknown[]) => h.length && mark(4));

  function render() {
    highlighted?.classList.remove('tut-highlight');
    if (step < 0) { box.hidden = true; return; }
    const i = step + 1;
    const needs = step >= 1 && step <= 4;
    box.classList.toggle('docked', needs);
    box.hidden = false;
    box.innerHTML = '';
    const dots = el('div', { class: 'tut-dots', 'aria-hidden': 'true' }, ...Array.from({ length: 6 }, (_, k) => el('i', { class: k <= step ? 'on' : '' })));
    box.append(
      el('div', { class: 'v2-row', style: 'justify-content:space-between' }, el('span', { class: 'v2-muted' }, t('tut.progress', { i, n: 6 })), dots),
      el('h3', { id: 'tut-h' }, t(`tut.${i}.title`)),
      el('p', { style: 'margin:0' }, t(`tut.${i}.body`)),
      el('div', { class: 'task' + (done[step] || !needs ? ' done' : '') }, done[step] && needs ? '✔ ' + t('ui.done') : t(`tut.${i}.task`)),
      el('div', { class: 'v2-row', style: 'justify-content:space-between' },
        button(t('ui.skip'), finish, { cls: 'btn' }),
        el('span', { class: 'v2-row' },
          step > 0 ? button('← ' + t('ui.back'), () => go(step - 1)) : '',
          button(step === 5 ? t('ui.done') : t('ui.next') + ' →', () => (step === 5 ? finish() : go(step + 1)), { cls: 'btn primary' }))),
    );
    highlighted = targets[step]();
    highlighted?.classList.add('tut-highlight');
    if (done[step] && needs && step < 5) setTimeout(() => { if (done[step]) go(step + 1); }, 1100);
  }
  function go(s: number) {
    step = Math.max(0, Math.min(5, s));
    if (step === 3) opts.openQuick();
    render();
    (box.querySelector('.btn.primary') as HTMLElement)?.focus({ preventScroll: true });
  }
  function finish() {
    localStorage.setItem(SEEN, '1');
    step = -1;
    render();
    v2.track('tutorial');
  }
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') finish(); });
  onLang(render);
  return {
    start: () => { done.fill(false); go(0); },
    shouldAutoStart: (firstVisit: boolean) => firstVisit && !localStorage.getItem(SEEN) && !v2.app.testMode,
    get active() { return step >= 0; },
  };
}
