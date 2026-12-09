import { el, button, Panel, toast } from '../ui/ui';
import type { V2Ctx } from './index';
import { tag, block, canvas2d, download } from './ui2';
import { getLang, onLang } from './i18n';
import {
  ACHIEVEMENTS, achievementsFor, Difficulty, PASS, HINTS_ALLOWED, effectiveScore, MISSION_HINTS, Attempt, addAttempt, bestBy,
  dailyChallenge, dateKey, challengeScore, ageGyr, shareText, parseScript, parseScenario, Cmd, Scenario, encodeClass, decodeClass, Classroom,
} from './game';
import { LESSONS, Lesson } from './content/lessons';
import { seekTo } from './seek';
import { particleMass } from '../physics/halos';
import { SimParams } from '../physics/params';

export function installPhase4(ctx: V2Ctx) {
  achievements(ctx);
  missionCoach(ctx);
  daily(ctx);
  learn(ctx);
  classroom(ctx);
  scriptConsole(ctx);
}

const load = <T>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const store = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

// ------------------------------------------------------------------ achievements
function achievements({ v2 }: V2Ctx) {
  const { app, settings } = v2;
  const KEY = 'genesis.v2.achievements';
  const got: Record<string, string> = load(KEY, {});
  const panelsSeen = new Set<string>(load('genesis.v2.panelsSeen', []));
  const unlock = (id: string) => {
    if (got[id]) return;
    const a = ACHIEVEMENTS.find((x) => x.id === id); if (!a) return;
    got[id] = new Date().toISOString(); store(KEY, got);
    if (settings.get('achievementsToasts')) {
      const n = getLang() === 'hi' ? a.hi : a.name;
      const t = el('div', { class: 'v2-ach-toast', role: 'status' }, el('span', { class: 'ico' }, a.icon), el('div', {}, el('small', {}, getLang() === 'hi' ? 'उपलब्धि अनलॉक' : 'Achievement unlocked'), el('b', {}, n)));
      document.body.append(t);
      setTimeout(() => t.remove(), 4200);
    }
    v2.announce(`Achievement unlocked: ${a.name}`);
    if (P.visible) render();
  };
  const fire = (ev: string, data?: unknown) => achievementsFor(ev, data, { panels: panelsSeen.size }).forEach(unlock);
  app.on('v2track', (m: { ev: string; data: unknown }) => fire(m.ev, m.data));
  app.on('playing', (p: boolean) => p && fire('play'));
  app.on('rebuild', () => fire('rebuild'));
  app.on('halos', (h: unknown[]) => h?.length && fire('halos'));
  app.on('inspect', () => fire('inspect'));
  app.on('godEvent', () => fire('god'));
  app.on('params', (p: SimParams) => fire('dm', p.dm));
  app.on('rebuild', (p: SimParams) => fire('dm', p.dm));
  app.on('state', (s: { a: number }) => fire('a', s.a));
  let lang = settings.get('lang');
  settings.on((s) => { if (s.lang !== lang) { lang = s.lang; fire('lang'); } });
  // count distinct panels opened (legacy and v2), without touching the panels themselves
  const panels = document.getElementById('panels')!;
  new MutationObserver((muts) => {
    for (const m of muts) {
      const t = m.target as HTMLElement;
      if (m.attributeName === 'hidden' && t.classList?.contains('panel') && !t.hidden && t.id) {
        if (!panelsSeen.has(t.id)) { panelsSeen.add(t.id); store('genesis.v2.panelsSeen', [...panelsSeen]); }
        fire('panel', t.id);
      }
    }
  }).observe(panels, { subtree: true, attributes: true, attributeFilter: ['hidden'] });

  const P = new Panel('v2-achievements', 'Achievements', 'right');
  const grid = el('div', { class: 'v2-ach-grid', role: 'list' });
  const head = el('p', {});
  const render = () => {
    const hi = getLang() === 'hi';
    head.textContent = `${Object.keys(got).length} / ${ACHIEVEMENTS.length} ${hi ? 'अनलॉक' : 'unlocked'} · ${hi ? 'केवल इस ब्राउज़र में सहेजे गए' : 'stored only in this browser'}`;
    grid.innerHTML = '';
    for (const a of ACHIEVEMENTS) {
      const on = !!got[a.id];
      grid.append(el('div', { class: 'v2-ach' + (on ? ' on' : ''), role: 'listitem', 'aria-label': `${a.name}: ${on ? 'unlocked' : 'locked'}. ${a.desc}` },
        el('span', { class: 'ico' }, on ? a.icon : '🔒'), el('div', {}, el('b', {}, hi ? a.hi : a.name), el('small', {}, hi ? a.hiDesc : a.desc))));
    }
  };
  P.body.append(head, grid, el('div', { class: 'v2-row' }, button('Reset achievements', () => { if (confirm('Reset all achievements?')) { for (const k of Object.keys(got)) delete got[k]; store(KEY, got); render(); } })));
  const show = P.show.bind(P);
  P.show = () => { render(); show(); };
  onLang(() => P.visible && render());
  v2.explore({ id: 'achievements', icon: '🏆', label: () => 'Achievements', group: 'Play & learn', open: () => P.show() });
  v2.addCommand({ id: 'achievements', label: '🏆 Achievements', cat: 'panel', keywords: 'badges trophies progress', run: () => P.show() });
}

// ------------------------------------------------------------------ mission coach (hints, difficulty, history)
function missionCoach({ v2 }: V2Ctx) {
  const ids: Record<string, string> = { 'm-missingmass': 'missingmass', 'm-hubble': 'hubble', 'm-finetune': 'finetune' };
  const names: Record<string, string> = { missingmass: 'The Missing Mass', hubble: 'The Hubble Tension', finetune: 'Fine-Tuning' };
  const HKEY = 'genesis.v2.missionHistory';
  let history: Attempt[] = load(HKEY, []);
  let difficulty: Difficulty = load('genesis.v2.difficulty', 'normal');
  const hintsUsed: Record<string, number> = {};
  const card = el('aside', { id: 'v2-coach', role: 'complementary', 'aria-label': 'Mission coach', hidden: true });
  document.body.append(card);
  let current: string | null = null;
  const raw = () => {
    if (!current) return 0;
    const pid = Object.keys(ids).find((k) => ids[k] === current)!;
    const s = document.querySelector(`#${pid} .score`)?.textContent ?? '0';
    return parseFloat(s) || 0;
  };
  const render = () => {
    if (!current) { card.hidden = true; return; }
    card.hidden = false;
    const id = current, h = hintsUsed[id] ?? 0, r = raw(), eff = effectiveScore(r, h, difficulty), best = bestBy(history, id);
    card.innerHTML = '';
    const dsel = el('select', { 'aria-label': 'Difficulty' }, ...(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => el('option', { value: d }, `${d[0].toUpperCase() + d.slice(1)} (pass ${PASS[d]})`)));
    dsel.value = difficulty;
    dsel.addEventListener('change', () => { difficulty = dsel.value as Difficulty; store('genesis.v2.difficulty', difficulty); render(); });
    const hints = MISSION_HINTS[id] ?? [];
    const allowed = HINTS_ALLOWED[difficulty];
    const spark = el('canvas', { style: 'width:100%;height:46px', role: 'img', 'aria-label': 'Your last scores on this mission' });
    card.append(
      el('h3', {}, '🎓 Mission coach ', tag('MODEL', 'Scores are game mechanics on simplified models.')),
      el('div', { class: 'v2-row' }, el('label', {}, 'Difficulty ', dsel)),
      el('p', { class: 'coach-score' }, el('b', {}, `${eff}`), ` / 100 ${h && difficulty !== 'easy' ? `(raw ${r.toFixed(0)} − hint penalty)` : ''} · pass at ${PASS[difficulty]} `, eff >= PASS[difficulty] ? el('span', { class: 'ok' }, '✔ passing') : el('span', { class: 'v2-muted' }, 'not yet')),
      el('ol', { class: 'coach-hints' }, ...hints.slice(0, h).map((t) => el('li', {}, t))),
      el('div', { class: 'v2-row' },
        button(h < Math.min(allowed, hints.length) ? `💡 Hint ${h + 1}/${Math.min(allowed, hints.length)}${difficulty === 'easy' ? '' : ` (−${difficulty === 'normal' ? 5 : 10})`}` : 'No more hints', () => { if (h < Math.min(allowed, hints.length)) { hintsUsed[id] = h + 1; render(); } }, { title: 'Reveal the next hint' }),
        button('✅ Submit attempt', () => {
          const sc = effectiveScore(raw(), hintsUsed[id] ?? 0, difficulty), ok = sc >= PASS[difficulty];
          history = addAttempt(history, { id, score: sc, difficulty, hints: hintsUsed[id] ?? 0, at: new Date().toISOString(), passed: ok });
          store(HKEY, history);
          toast(ok ? `Passed ${names[id]} on ${difficulty} with ${sc}/100!` : `${sc}/100 recorded. You need ${PASS[difficulty]} to pass on ${difficulty}.`);
          if (ok) v2.track('mission-pass', { id, difficulty, hints: hintsUsed[id] ?? 0 });
          render();
        }, { cls: 'btn primary' })),
      el('small', { class: 'v2-muted' }, `Best: easy ${best.easy} · normal ${best.normal} · hard ${best.hard}`),
      spark,
    );
    const past = history.filter((a) => a.id === id).slice(0, 20).reverse();
    if (past.length) {
      const { c, W, H } = canvas2d(spark, 46);
      c.strokeStyle = '#2a3550'; c.beginPath(); c.moveTo(0, H - (PASS[difficulty] / 100) * H); c.lineTo(W, H - (PASS[difficulty] / 100) * H); c.stroke();
      past.forEach((a, i) => { c.fillStyle = a.passed ? '#6dff9e' : '#ffb45c'; const x = (i + 0.5) * (W / Math.max(past.length, 1)); c.fillRect(x - 3, H - (a.score / 100) * H, 6, (a.score / 100) * H); });
    } else spark.hidden = true;
  };
  const panels = document.getElementById('panels')!;
  new MutationObserver(() => {
    const open = Object.keys(ids).find((k) => !(document.getElementById(k)?.hidden ?? true));
    current = open ? ids[open] : null;
    render();
  }).observe(panels, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  // live score updates
  new MutationObserver(() => { if (current) { const sc = card.querySelector('.coach-score b'); if (sc) render(); } }).observe(panels, { subtree: true, characterData: true, childList: true });
  v2.addCommand({ id: 'coach.hint', label: '💡 Mission hint', cat: 'action', keywords: 'help mission', run: () => { if (current) { const h = hintsUsed[current] ?? 0; if (h < Math.min(HINTS_ALLOWED[difficulty], 3)) { hintsUsed[current] = h + 1; render(); } } else toast('Open a mission first (M).'); } });
}

// ------------------------------------------------------------------ daily challenge + share card
function daily({ v2 }: V2Ctx) {
  const { app } = v2;
  const P = new Panel('v2-daily', 'Daily challenge', 'right');
  const KEY = 'genesis.v2.daily';
  const done: Record<string, { score: number; value: number }> = load(KEY, {});
  const body = el('div');
  const render = () => {
    const c = dailyChallenge(dateKey());
    const prev = done[c.date];
    const measure = (): { value: number; ok: boolean; why?: string } => {
      if (c.kind === 'age') return { value: ageGyr(app.params), ok: true };
      if (app.state.a < 0.99) return { value: NaN, ok: false, why: 'Evolve the universe to today (z = 0) first: press Play, or jump with the timeline.' };
      if (c.kind === 'clump') return { value: app.state.sigma, ok: true };
      if (!app.halos.length) return { value: NaN, ok: false, why: 'Find halos first (press H).' };
      return { value: app.halos.length, ok: true };
    };
    const result = el('div', { 'aria-live': 'polite' });
    const card = el('canvas', { style: 'width:100%;aspect-ratio:1.9;border-radius:8px;display:block', hidden: true, role: 'img', 'aria-label': 'Shareable result card' });
    body.innerHTML = '';
    body.append(
      el('h3', {}, `📅 ${c.date}: ${c.title}`), el('p', {}, c.text),
      el('p', { class: 'v2-muted' }, `Today's universe uses seed “${c.seed}”, the same for everyone.`),
      prev ? el('p', { class: 'ok' }, `You already scored ${prev.score}/100 today. You can try to improve it.`) : '',
      el('div', { class: 'v2-row' },
        button('🌌 Load today\'s universe', () => { app.rebuild({ seed: c.seed }); toast('Daily universe loaded. Good luck!'); }, { cls: 'btn primary' }),
        button('🎯 Check my result', () => {
          const m = measure();
          if (!m.ok) { result.textContent = m.why!; return; }
          if (app.params.seed !== c.seed && c.kind !== 'age') { result.textContent = `Load today's universe first (seed “${c.seed}”).`; return; }
          const score = challengeScore(c, m.value);
          if (!done[c.date] || score > done[c.date].score) { done[c.date] = { score, value: m.value }; store(KEY, done); }
          result.innerHTML = '';
          result.append(el('p', {}, el('b', {}, `${score}/100`), ` (measured ${c.kind === 'age' ? m.value.toFixed(2) + ' Gyr' : c.kind === 'clump' ? m.value.toFixed(3) : m.value + ' halos'})`));
          if (score >= 40) v2.track('daily');
          drawCard(card, c.title, c.date, score, shareText(c, score, m.value));
          card.hidden = false;
          const txt = shareText(c, score, m.value);
          result.append(el('pre', { class: 'v2-share' }, txt), el('div', { class: 'v2-row' },
            button('📋 Copy result text', async () => { try { await navigator.clipboard.writeText(txt + '\n' + location.href); toast('Copied.'); } catch { prompt('Copy:', txt); } v2.track('share'); }),
            button('🖼 Save result card (PNG)', () => card.toBlob((b) => b && download(`genesis-daily-${c.date}.png`, b)))));
        })),
      result, card,
      block('Fair play', 'MODEL', el('p', {}, 'Challenges are generated from the date, so everyone gets the same one. Results are measured from your simulation (age from the Friedmann equation; clumpiness and halo counts from the N-body run). Nothing is uploaded; sharing is by copy and paste.')),
    );
  };
  const drawCard = (cv: HTMLCanvasElement, title: string, date: string, score: number, text: string) => {
    const W = (cv.width = 1200), H = (cv.height = 630), c = cv.getContext('2d')!;
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#060a1a'); g.addColorStop(1, '#1a0f2e'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    try { app.view.screenshot(); c.globalAlpha = 0.55; c.drawImage(app.view.renderer.domElement, W * 0.42, 0, W * 0.58, H); c.globalAlpha = 1; } catch { /* no canvas */ }
    const fade = c.createLinearGradient(W * 0.4, 0, W * 0.7, 0); fade.addColorStop(0, '#060a1aff'); fade.addColorStop(1, '#060a1a00'); c.fillStyle = fade; c.fillRect(W * 0.4, 0, W * 0.3, H);
    c.fillStyle = '#66e0ff'; c.font = '600 34px system-ui'; c.fillText('GENESIS ENGINE · daily challenge', 60, 90);
    c.fillStyle = '#c8d3ea'; c.font = '28px system-ui'; c.fillText(date, 60, 140);
    c.fillStyle = '#fff'; c.font = '700 46px system-ui'; wrapText(c, `“${title}”`, 60, 230, 560, 54);
    c.fillStyle = score >= 70 ? '#6dff9e' : '#ffb45c'; c.font = '800 120px system-ui'; c.fillText(`${score}`, 60, 470); c.font = '40px system-ui'; c.fillText('/ 100', 60 + c.measureText(`${score}`).width * 3 + 20, 470);
    c.fillStyle = '#8fa0c0'; c.font = '24px system-ui'; c.fillText(text.split('\n')[0], 60, 560);
  };
  P.body.append(tag('MODEL'), body);
  const show = P.show.bind(P);
  P.show = () => { render(); show(); };
  v2.explore({ id: 'daily', icon: '📅', label: () => 'Daily challenge', group: 'Play & learn', open: () => P.show() });
  v2.addCommand({ id: 'daily', label: '📅 Daily challenge (same universe for everyone today)', cat: 'panel', keywords: 'puzzle game today share', run: () => P.show() });
}

function wrapText(c: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, lh: number) {
  let line = '';
  for (const w of s.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); y += lh; line = w; } else line = t;
  }
  if (line) c.fillText(line, x, y);
}

// ------------------------------------------------------------------ learn mode
function learn({ v2 }: V2Ctx) {
  const P = new Panel('v2-learn', 'Learn', 'right');
  const KEY = 'genesis.v2.lessons';
  const done: Record<string, number> = load(KEY, {});
  const body = el('div');
  const runTry = (cmd: string) => {
    const L = v2.legacy;
    if (cmd === 'play') { v2.app.setPlaying(true); return; }
    if (cmd === 'mission.missingmass') { L.ms.mm.show(); return; }
    if (cmd === 'panel.silence') { L.gs.show(); return; }
    v2.commands.find((c) => c.id === cmd)?.run();
  };
  const list = () => {
    const hi = getLang() === 'hi';
    body.innerHTML = '';
    body.append(el('p', {}, hi ? 'आठ छोटे पाठ, प्रत्येक में एक प्रयोग और 3 प्रश्नों की प्रश्नोत्तरी।' : 'Eight short lessons, each with something to try and a 3-question quiz.'),
      el('ol', { class: 'v2-lessons' }, ...LESSONS.map((l) => {
        const t = hi ? l.hi : l.en;
        return el('li', {}, button(`${l.icon} ${t.title}`, () => open(l), { cls: 'btn' }), done[l.id] !== undefined ? el('span', { class: done[l.id] === 3 ? 'ok' : 'v2-muted' }, ` ${done[l.id]}/3 ${done[l.id] === 3 ? '✔' : ''}`) : '');
      })));
  };
  const open = (l: Lesson) => {
    const hi = getLang() === 'hi', t = hi ? l.hi : l.en;
    body.innerHTML = '';
    const ill = el('canvas', { style: 'width:100%;height:140px;display:block;border-radius:8px;background:#05070f', role: 'img', 'aria-label': `Illustration: ${t.title}` });
    const answers: number[] = [-1, -1, -1];
    const quiz = el('form', { class: 'v2-quiz', 'aria-label': 'Quiz' });
    t.quiz.forEach((q, qi) => {
      const fs = el('fieldset', {}, el('legend', {}, `${qi + 1}. ${q.q}`));
      q.options.forEach((o, oi) => {
        const r = el('input', { type: 'radio', name: `q${qi}`, value: oi });
        r.addEventListener('change', () => (answers[qi] = oi));
        fs.append(el('label', {}, r, ' ', o));
      });
      quiz.append(fs);
    });
    const res = el('div', { 'aria-live': 'polite' });
    quiz.append(button(hi ? 'उत्तर जाँचें' : 'Check answers', () => {
      let score = 0;
      res.innerHTML = '';
      t.quiz.forEach((q, qi) => {
        const ok = answers[qi] === q.answer; if (ok) score++;
        res.append(el('p', { class: ok ? 'ok' : 'bad' }, `${ok ? '✔' : '✘'} ${qi + 1}. ${q.why}`));
      });
      res.prepend(el('h3', {}, `${score}/3`));
      done[l.id] = Math.max(done[l.id] ?? 0, score); store(KEY, done);
      v2.track('quiz', score);
      if (LESSONS.every((x) => done[x.id] !== undefined)) v2.track('graduate');
    }, { cls: 'btn primary' }));
    const idx = LESSONS.indexOf(l);
    body.append(
      el('div', { class: 'v2-row' }, button(hi ? '← सभी पाठ' : '← All lessons', list), el('span', { class: 'v2-muted' }, `${idx + 1} / ${LESSONS.length}`)),
      el('h3', {}, `${l.icon} ${t.title}`), ill, ...t.body.map((p) => el('p', {}, p)),
      button(`▶ ${t.tryLabel}`, () => runTry(l.tryCmd), { cls: 'btn primary' }),
      el('h3', {}, hi ? 'प्रश्नोत्तरी' : 'Quiz'), quiz, res,
      idx < LESSONS.length - 1 ? button(hi ? 'अगला पाठ →' : 'Next lesson →', () => open(LESSONS[idx + 1])) : '',
    );
    setTimeout(() => illustrate(ill, l.illus), 0);
    body.scrollTop = 0;
  };
  P.body.append(body);
  const show = P.show.bind(P);
  P.show = () => { list(); show(); };
  onLang(() => P.visible && list());
  v2.explore({ id: 'learn', icon: '🎓', label: () => (getLang() === 'hi' ? 'सीखें' : 'Learn: 8 lessons'), group: 'Play & learn', open: () => P.show() });
  v2.addCommand({ id: 'learn', label: '🎓 Learn: 8 short lessons with quizzes', cat: 'panel', keywords: 'lesson quiz school study', run: () => P.show() });
  LESSONS.forEach((l) => v2.addCommand({ id: 'lesson.' + l.id, label: () => `🎓 ${getLang() === 'hi' ? l.hi.title : l.en.title}`, cat: 'lesson', keywords: 'lesson ' + l.en.title, run: () => { P.show(); open(l); } }));
}

/** Small schematic illustrations (drawn, not data). */
function illustrate(cv: HTMLCanvasElement, kind: Lesson['illus']) {
  const { c, W, H } = canvas2d(cv, 140);
  c.fillStyle = '#05070f'; c.fillRect(0, 0, W, H);
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  c.lineWidth = 2;
  if (kind === 'expand') {
    [0.35, 0.65, 1].forEach((k, i) => { const cx = W * (0.18 + 0.32 * i), R = 18 + 26 * k; c.strokeStyle = '#66e0ff'; c.beginPath(); c.arc(cx, H / 2, R, 0, 7); c.stroke(); for (let j = 0; j < 6; j++) { c.fillStyle = '#ffb45c'; c.beginPath(); c.arc(cx + R * 0.6 * Math.cos(j), H / 2 + R * 0.6 * Math.sin(j * 1.7), 3, 0, 7); c.fill(); } c.fillStyle = '#8fa0c0'; c.font = '11px system-ui'; c.fillText(`a = ${k}`, cx - 14, H - 8); });
  } else if (kind === 'cmb') {
    for (let x = 0; x < W; x += 6) for (let y = 0; y < H; y += 6) { const v = Math.sin(x * 0.05 + r()) * Math.cos(y * 0.07 + r() * 2) + (r() - 0.5); c.fillStyle = v > 0 ? `rgba(255,${150 - 60 * v | 0},80,${0.3 + 0.4 * Math.min(1, v)})` : `rgba(80,140,255,${0.3 + 0.4 * Math.min(1, -v)})`; c.fillRect(x, y, 6, 6); }
  } else if (kind === 'web') {
    const nodes = Array.from({ length: 14 }, () => [r() * W, r() * H]);
    c.strokeStyle = 'rgba(102,224,255,0.4)';
    nodes.forEach((a, i) => nodes.slice(i + 1).forEach((b) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 90) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } }));
    nodes.forEach(([x, y]) => { const g = c.createRadialGradient(x, y, 0, x, y, 10); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,180,92,0)'); c.fillStyle = g; c.fillRect(x - 10, y - 10, 20, 20); });
  } else if (kind === 'rotation') {
    c.strokeStyle = '#555f7a'; c.beginPath(); c.moveTo(30, H - 20); c.lineTo(W - 10, H - 20); c.moveTo(30, H - 20); c.lineTo(30, 10); c.stroke();
    c.strokeStyle = '#fff'; c.beginPath(); for (let x = 0; x <= 1; x += 0.02) { const y = (1 - Math.exp(-x * 8)) * 0.8; x ? c.lineTo(30 + x * (W - 50), H - 20 - y * (H - 40)) : c.moveTo(30, H - 20); } c.stroke();
    c.strokeStyle = '#ffb45c'; c.setLineDash([5, 4]); c.beginPath(); for (let x = 0.01; x <= 1; x += 0.02) { const y = Math.min(0.8, 0.8 * (1 - Math.exp(-x * 8)) / Math.sqrt(Math.max(1, x * 5))); x > 0.011 ? c.lineTo(30 + x * (W - 50), H - 20 - y * (H - 40)) : c.moveTo(30, H - 20); } c.stroke(); c.setLineDash([]);
    c.fillStyle = '#c8d3ea'; c.font = '11px system-ui'; c.fillText('observed (flat)', W - 110, 22); c.fillStyle = '#ffb45c'; c.fillText('visible matter only', W - 120, H - 30);
  } else if (kind === 'fate') {
    const curves: [string, (t: number) => number][] = [['#66e0ff', (t) => Math.exp(t * 1.4) * 0.15], ['#ff7a7a', (t) => 0.15 / Math.max(0.05, 1.05 - t)], ['#ffb45c', (t) => 0.9 * Math.sin(Math.PI * t)]];
    curves.forEach(([col, f]) => { c.strokeStyle = col; c.beginPath(); for (let x = 0; x <= 1; x += 0.01) { const y = Math.min(1, f(x)); x ? c.lineTo(20 + x * (W - 40), H - 15 - y * (H - 30)) : c.moveTo(20, H - 15 - y * (H - 30)); } c.stroke(); });
  } else if (kind === 'star') {
    [[0.15, 9000, 18], [0.4, 5800, 12], [0.65, 3800, 30], [0.88, 12000, 5]].forEach(([x, T, R]) => { const g = c.createRadialGradient(x * W, H / 2, 0, x * W, H / 2, R * 1.8); const col = T > 8000 ? '170,200,255' : T > 5000 ? '255,240,200' : '255,150,90'; g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x * W - R * 2, H / 2 - R * 2, R * 4, R * 4); });
    c.fillStyle = '#8fa0c0'; c.font = '11px system-ui'; ['main sequence', 'Sun-like', 'red giant', 'white dwarf'].forEach((t, i) => c.fillText(t, [0.15, 0.4, 0.65, 0.88][i] * W - 30, H - 8));
  } else if (kind === 'gw') {
    c.strokeStyle = '#66e0ff'; c.beginPath(); for (let x = 0; x < W; x++) { const u = x / W, f = 4 + 60 * Math.pow(u, 6), y = H / 2 + Math.sin(f * u * 10) * 30 * Math.pow(u + 0.1, 0.7) * (u > 0.93 ? Math.exp(-(u - 0.93) * 60) : 1); x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  } else {
    for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.8})`; c.fillRect(r() * W, r() * H, 1.5, 1.5); }
    c.fillStyle = '#6dff9e'; c.beginPath(); c.arc(W * 0.3, H * 0.6, 4, 0, 7); c.fill(); c.fillStyle = '#c8d3ea'; c.font = '11px system-ui'; c.fillText('us', W * 0.3 + 6, H * 0.6 + 4); c.fillText('?', W * 0.7, H * 0.3);
  }
}

// ------------------------------------------------------------------ classroom mode
function classroom({ v2 }: V2Ctx) {
  const { app } = v2;
  const q = new URLSearchParams(location.search).get('class');
  const cls = q ? decodeClass(q) : null;
  if (q && !cls) toast('This classroom link is damaged. Ask your teacher for a new one.', 6000);
  if (cls) {
    // lock: apply the teacher's universe, then refuse changes to locked parameters
    document.body.classList.add('v2-locked');
    const locked = new Set(cls.lock);
    const strip = (p?: Partial<SimParams>) => {
      if (!p) return p;
      const out: Partial<SimParams> = {};
      let blocked = false;
      for (const [k, v] of Object.entries(p)) { if (locked.has(k as keyof SimParams)) blocked = true; else (out as any)[k] = v; }
      if (blocked) toast('🔒 Your teacher locked this setting for the lesson.', 2500);
      return out;
    };
    const live = app.live.bind(app), rebuild = app.rebuild.bind(app);
    app.live = (p) => live(strip(p) ?? {});
    app.rebuild = (p) => rebuild(strip(p));
    rebuild(cls.params);
    const banner = el('div', { id: 'v2-class', role: 'region', 'aria-label': 'Classroom' },
      el('b', {}, `🏫 ${cls.title}`), cls.note ? el('span', {}, ' · ' + cls.note) : '',
      el('span', { class: 'v2-muted' }, cls.lock.length ? ` · locked: ${cls.lock.join(', ')}` : ''),
      button('Leave classroom', () => { const u = new URL(location.href); u.searchParams.delete('class'); location.href = u.toString(); }));
    document.body.append(banner);
    if (cls.panels?.length) setTimeout(() => cls.panels!.forEach((id) => v2.commands.find((c) => c.id === id)?.run()), 800);
  }
  const P = new Panel('v2-teacher', 'Classroom link (for teachers)', 'right');
  const title = el('input', { type: 'text', placeholder: 'Lesson title, e.g. “Why we need dark matter”', 'aria-label': 'Lesson title', maxlength: 80, style: 'width:100%' });
  const note = el('textarea', { rows: 3, placeholder: 'Instructions for students (optional)', 'aria-label': 'Instructions', maxlength: 600, style: 'width:100%' });
  const keys: (keyof SimParams)[] = ['seed', 'H0', 'Om', 'Ob', 'OL', 'sigma8', 'ns', 'dm', 'w'];
  const boxes = keys.map((k) => { const i = el('input', { type: 'checkbox', value: k }); i.checked = ['seed', 'Om', 'OL', 'dm'].includes(k); return el('label', { class: 'v2-check' }, i, ' ' + k); });
  const panelSel = el('select', { 'aria-label': 'Panel to open for students' }, el('option', { value: '' }, '(none)'), ...['learn', 'graphs', 'fate', 'gw', 'hr', 'exo', 'collide', 'lens', 'daily'].map((p) => el('option', { value: p }, p)));
  const out = el('div');
  const make = () => {
    const c: Classroom = { title: title.value.trim() || 'Genesis Engine lesson', note: note.value.trim() || undefined, params: { ...app.params }, lock: boxes.map((b) => b.querySelector('input')!).filter((i) => i.checked).map((i) => i.value as keyof SimParams), panels: panelSel.value ? [panelSel.value] : undefined };
    const u = new URL(location.href); u.searchParams.set('class', encodeClass(c));
    const link = u.toString();
    out.innerHTML = '';
    out.append(el('textarea', { rows: 3, readonly: true, style: 'width:100%', 'aria-label': 'Classroom link' }, link), button('📋 Copy link', async () => { try { await navigator.clipboard.writeText(link); toast('Classroom link copied.'); } catch { prompt('Copy:', link); } }, { cls: 'btn primary' }));
  };
  P.body.append(
    el('p', {}, 'Set up the universe you want (parameters, seed), then create a link. Students who open it get exactly this universe, with the ticked parameters locked.'),
    title, note, el('div', { class: 'v2-row', style: 'flex-wrap:wrap' }, el('b', {}, 'Lock: '), ...boxes),
    el('label', {}, 'Open for students: ', panelSel), button('🔗 Create classroom link', make, { cls: 'btn primary' }), out,
    el('p', { class: 'v2-muted' }, 'Everything is inside the link: no accounts, no server, nothing uploaded.'),
  );
  v2.explore({ id: 'teacher', icon: '🏫', label: () => 'Classroom link (teachers)', group: 'Play & learn', open: () => P.show() });
  v2.addCommand({ id: 'teacher', label: '🏫 Create a locked classroom link', cat: 'panel', keywords: 'teacher school class lock share', run: () => P.show() });
}

// ------------------------------------------------------------------ scenario script console
export const EXAMPLES: Record<string, string> = {
  'Tour of a Big Rip': `# A phantom-energy universe\nset w -1.6\nset seed rip-demo\nrebuild\nsay Phantom dark energy: w = -1.6\ngoto 1\nsay Today. Expansion is about to run away.\nopen fate\ngoto 3\nsay The far future: growth has frozen.`,
  'Black hole in a young universe': `set seed bh-demo\nrebuild\ngoto z=3\nsay A 10^15 solar-mass black hole appears at z = 3\nblackhole 0.5 0.5 0.5 1e15\nplay\nwait 8\npause\nhalos`,
  'Compare dark matter': `set dm wdm\nset wdmKeV 0.3\nrebuild\ngoto 1\nsay Warm dark matter: fewer small halos\nhalos\nwait 4\nset dm cdm\nrebuild\ngoto 1\nsay Cold dark matter: many small halos\nhalos`,
  'Scenario JSON': JSON.stringify({ kind: 'genesis-scenario', v: 1, title: 'Twice the dark energy', description: 'ΩΛ doubled. How old is this universe?', params: { OL: 1.38, Om: 0.31 }, script: ['rebuild', 'goto 1', 'say Expansion accelerated early in this universe.'], goal: { kind: 'age', target: 16, tolerance: 0.5, text: 'Tune H0 so this universe is 16 ± 0.5 Gyr old.' } }, null, 2),
};

function scriptConsole({ v2 }: V2Ctx) {
  const { app } = v2;
  const P = new Panel('v2-script', 'Script console', 'right');
  const ta = el('textarea', { rows: 11, spellcheck: false, 'aria-label': 'Script or scenario JSON', style: 'width:100%;font-family:ui-monospace,monospace;font-size:12px' });
  ta.value = EXAMPLES['Tour of a Big Rip'];
  const log = el('div', { class: 'v2-log', 'aria-live': 'polite', role: 'log' });
  const ex = el('select', { 'aria-label': 'Examples' }, ...Object.keys(EXAMPLES).map((k) => el('option', { value: k }, k)));
  ex.addEventListener('change', () => (ta.value = EXAMPLES[ex.value]));
  let token = 0;
  const say = (t: string, cls = '') => { log.append(el('div', { class: cls }, t)); log.scrollTop = log.scrollHeight; };
  const waitFor = (ev: string) => new Promise<void>((res) => { const f = () => { app.off(ev, f); res(); }; app.on(ev, f); });
  const run = async () => {
    const my = ++token;
    log.innerHTML = '';
    let src = ta.value.trim();
    let sc: Scenario | null = null;
    if (src.startsWith('{')) {
      try { sc = parseScenario(src); } catch (e) { say('✘ ' + (e as Error).message, 'bad'); return; }
      say(`📜 ${sc.title}${sc.description ? ': ' + sc.description : ''}`);
      if (sc.params) Object.assign(app.params, sc.params);
      src = sc.script ?? 'rebuild';
    }
    const { cmds, errors } = parseScript(src);
    if (errors.length) { errors.forEach((e) => say('✘ ' + e, 'bad')); return; }
    v2.track('script');
    for (const c of cmds) {
      if (my !== token) { say('■ stopped'); return; }
      say('› ' + describe(c), 'v2-muted');
      await exec(c);
    }
    if (sc?.goal) say(`🎯 Goal: ${sc.goal.text ?? `${sc.goal.kind} = ${sc.goal.target} ± ${sc.goal.tolerance}`}. Check with “Daily challenge”-style scoring: ${sc.goal.kind === 'age' ? `current age ${ageGyr(app.params).toFixed(2)} Gyr` : sc.goal.kind === 'clump' ? `current clumpiness ${app.state.sigma.toFixed(3)}` : `${app.halos.length} halos`}.`);
    say('✔ done', 'ok');
  };
  const exec = async (c: Cmd) => {
    switch (c.op) {
      case 'set': { const p = { [c.key]: c.value } as Partial<SimParams>; Object.assign(app.params, p); app.syncHash(); app.emit('params', app.params); break; }
      case 'rebuild': { const w = waitFor('ready'); app.rebuild(); await w; break; }
      case 'play': app.setPlaying(true); break;
      case 'pause': app.setPlaying(false); break;
      case 'goto': await new Promise<void>((res) => seekTo(app, c.a, { quiet: true, onDone: res })); break;
      case 'wait': await new Promise((r) => setTimeout(r, c.seconds * 1000)); break;
      case 'say': toast(c.text, 4000); say('💬 ' + c.text); break;
      case 'blackhole': { const mp = particleMass(app.params.dm === 'mond' ? app.params.Ob : app.params.Om, app.params.nPart ** 3); app.send({ type: 'blackHole', x: c.x, y: c.y, z: c.z, mass: c.mass / mp }); app.emit('godEvent', 'blackhole'); break; }
      case 'darkenergy': app.send({ type: 'darkEnergy', amount: c.amount }); app.emit('godEvent', 'darkenergy'); break;
      case 'collide': app.send({ type: 'collide' }); app.emit('godEvent', 'collide'); break;
      case 'halos': { const w = waitFor('halos'); app.findHalos(); await Promise.race([w, new Promise((r) => setTimeout(r, 8000))]); say(`   ${app.halos.length} halos`); break; }
      case 'camera': app.view.camera.position.set(...c.pos); app.view.controls.update(); break;
      case 'open': { const cmd = v2.commands.find((x) => x.id === c.panel); cmd ? cmd.run() : say(`   (no panel “${c.panel}”)`, 'bad'); break; }
    }
  };
  P.body.append(
    el('p', {}, 'Write a short script (one command per line) or paste a scenario JSON. See docs/SCENARIOS.md for the full format.'),
    el('div', { class: 'v2-row' }, el('label', {}, 'Example: ', ex)), ta,
    el('div', { class: 'v2-row' }, button('▶ Run', run, { cls: 'btn primary' }), button('■ Stop', () => { token++; app.setPlaying(false); }), button('⤓ Save as file', () => download('genesis-scenario.' + (ta.value.trim().startsWith('{') ? 'json' : 'txt'), ta.value, 'text/plain'))),
    log,
    el('details', {}, el('summary', {}, 'Commands'), el('pre', { class: 'v2-share' }, 'set <Om|Ob|OL|H0|sigma8|ns|w|dm|seed|wdmKeV|mondA0> <value>\nrebuild · play · pause · halos · collide\ngoto <a>   or   goto z=<redshift>\nwait <seconds>\nsay <text>\nblackhole [x y z] <mass in M☉/h>   (x,y,z in 0–1)\ndarkenergy <amount>\ncamera <x> <y> <z>\nopen <graphs|fate|gw|lens|hr|exo|collide|learn|daily|…>\n# comment')),
    el('p', { class: 'v2-muted' }, 'Scripts cannot run JavaScript; they can only use these commands.'),
  );
  v2.explore({ id: 'script', icon: '📜', label: () => 'Script console & scenarios', group: 'Play & learn', open: () => P.show() });
  v2.addCommand({ id: 'script', label: '📜 Script console: write your own universe scenarios', cat: 'panel', keywords: 'code scenario json program', run: () => P.show() });
}

function describe(c: Cmd): string {
  switch (c.op) {
    case 'set': return `set ${c.key} = ${c.value}`;
    case 'goto': return `go to a = ${c.a.toFixed(3)} (z = ${(1 / c.a - 1).toFixed(2)})`;
    case 'wait': return `wait ${c.seconds} s`;
    case 'say': return 'say';
    case 'blackhole': return `black hole ${c.mass.toExponential(1)} M☉/h at (${c.x}, ${c.y}, ${c.z})`;
    case 'darkenergy': return `dark energy ${c.amount}`;
    case 'camera': return `camera ${c.pos.join(' ')}`;
    case 'open': return `open ${c.panel}`;
    default: return c.op;
  }
}
