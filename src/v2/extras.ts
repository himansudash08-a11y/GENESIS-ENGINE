/** Extras after Phase 7: the "Build your own universe" wizard. */
import { el, button, Panel } from '../ui/ui';
import type { V2Ctx } from './index';
import { tag } from './ui2';
import { WIZ_STEPS, WIZ_DEFAULT, WizChoices, wizardParams, wizardPreview } from './wizard';

export function installExtras(ctx: V2Ctx) {
  wizard(ctx);
}

function wizard({ v2 }: V2Ctx) {
  const { app } = v2;
  const P = new Panel('v2-wizard', 'Build your own universe', 'center');
  let step = 0;
  const choices: WizChoices = { ...WIZ_DEFAULT };
  const newSeed = () => Math.random().toString(36).slice(2, 10);
  let pendingSeed = newSeed();
  const stage = el('div', { class: 'v2-wiz' });
  const preview = el('div', { class: 'v2-wiz-preview', 'aria-live': 'polite' });

  const params = () => wizardParams(choices, app.params.seed, pendingSeed);
  const renderPreview = () => {
    const pv = wizardPreview(params());
    preview.innerHTML = '';
    preview.append(
      el('h3', {}, 'Your universe so far'),
      el('dl', {},
        el('dt', {}, 'Shape of space'), el('dd', {}, pv.geometry),
        el('dt', {}, 'Age today'), el('dd', {}, `${pv.ageGyr.toFixed(2)} billion years`),
        el('dt', {}, 'Fate'), el('dd', {}, pv.fate),
        el('dt', {}, 'Structure'), el('dd', {}, pv.structure)),
      el('ul', { class: 'v2-wiz-notes' }, ...pv.notes.map((n) => el('li', {}, tag(n.trust), ' ', n.text))),
    );
  };

  const render = () => {
    stage.innerHTML = '';
    const s = WIZ_STEPS[step];
    const last = step === WIZ_STEPS.length - 1;
    const group = el('div', { role: 'radiogroup', 'aria-label': s.question, class: 'v2-wiz-opts' });
    s.options.forEach((o) => {
      const id = `wiz-${s.key}-${o.id}`;
      const r = el('input', { type: 'radio', name: `wiz-${s.key}`, id, value: o.id }) as HTMLInputElement;
      r.checked = choices[s.key] === o.id;
      r.addEventListener('change', () => { (choices as any)[s.key] = o.id; if (s.key === 'seed' && o.id === 'new') pendingSeed = newSeed(); renderPreview(); });
      group.append(el('label', { class: 'v2-wiz-opt', for: id }, r, el('span', {}, el('b', {}, o.label), el('small', {}, o.explain))));
    });
    stage.append(
      el('div', { class: 'v2-muted' }, `Step ${step + 1} of ${WIZ_STEPS.length}`),
      el('div', { class: 'v2-wiz-dots', 'aria-hidden': 'true' }, ...WIZ_STEPS.map((_, i) => el('i', { class: i <= step ? 'on' : '' }))),
      el('h3', {}, s.question),
      group,
      el('div', { class: 'v2-row' },
        step > 0 ? button('← Back', () => { step--; render(); }) : '',
        last ? button('🌌 Build it from the Big Bang', build, { cls: 'btn primary' }) : button('Next →', () => { step++; render(); }, { cls: 'btn primary' }),
        button('Start over', () => { Object.assign(choices, WIZ_DEFAULT); step = 0; render(); })),
    );
    renderPreview();
    (group.querySelector('input:checked') as HTMLElement | null)?.focus({ preventScroll: true });
  };

  function build() {
    const p = params();
    app.rebuild(p);
    const once = () => { app.off('ready', once); app.setPlaying(true); };
    app.on('ready', once);
    P.hide();
    v2.track('wizard', JSON.stringify(choices));
    v2.announce('Your universe is being built from the Big Bang.');
    pendingSeed = newSeed();
  }

  P.body.append(
    el('p', {}, 'Answer six questions in plain words. The preview on the right is computed live from the same cosmology code the simulation uses, and each line is tagged REAL, MODEL or APPROXIMATION.'),
    el('div', { class: 'v2-wiz-grid' }, stage, preview),
  );
  const open = () => { step = 0; render(); P.show(); };
  v2.explore({ id: 'wizard', icon: '🧪', label: () => 'Build your own universe', group: 'Content & sharing', open });
  v2.addCommand({ id: 'wizard', label: '🧪 Build your own universe (wizard)', cat: 'panel', keywords: 'create custom design make new universe wizard', run: open });
}
