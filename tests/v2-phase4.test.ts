import { describe, it, expect } from 'vitest';
import { ACHIEVEMENTS, achievementsFor, effectiveScore, passed, MISSION_HINTS, addAttempt, bestBy, dailyChallenge, dateKey, challengeScore, ageGyr, shareText, parseScript, parseScenario, encodeClass, decodeClass } from '../src/v2/game';
import { LESSONS } from '../src/v2/content/lessons';
import { DEFAULT_PARAMS } from '../src/physics/params';

describe('achievements', () => {
  it('has at least 20 unique, bilingual achievements', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) { expect(a.hi.length).toBeGreaterThan(0); expect(a.hiDesc.length).toBeGreaterThan(0); }
  });
  it('maps events to achievements, and every mapped id exists', () => {
    const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
    const evs: [string, unknown][] = [['play', 0], ['fate', 'rip'], ['fate', 'crunch'], ['dm', 'mond'], ['a', 3], ['quiz', 3], ['mission-pass', { id: 'hubble', difficulty: 'hard', hints: 0 }], ['panel', 0]];
    const got = evs.flatMap(([e, d]) => achievementsFor(e, d, { panels: 10 }));
    for (const g of got) expect(ids.has(g)).toBe(true);
    expect(got).toContain('hard-mode'); expect(got).toContain('far-future'); expect(got).toContain('today'); expect(got).toContain('explorer');
    expect(achievementsFor('quiz', 2, { panels: 0 })).toEqual([]);
    expect(achievementsFor('mission-pass', { id: 'finetune', difficulty: 'hard', hints: 1 }, { panels: 0 })).toEqual(['finetune']);
  });
});

describe('missions: difficulty, hints and history', () => {
  it('hint penalties and pass thresholds depend on difficulty', () => {
    expect(effectiveScore(90, 2, 'easy')).toBe(90);
    expect(effectiveScore(90, 2, 'normal')).toBe(80);
    expect(effectiveScore(90, 1, 'hard')).toBe(80);
    expect(passed(65, 0, 'easy')).toBe(true); expect(passed(65, 0, 'normal')).toBe(false); expect(passed(91, 0, 'hard')).toBe(false);
    for (const id of ['missingmass', 'hubble', 'finetune']) expect(MISSION_HINTS[id]).toHaveLength(3);
  });
  it('history keeps newest first and tracks bests per difficulty', () => {
    let h = addAttempt([], { id: 'hubble', score: 50, difficulty: 'normal', hints: 0, at: 'a', passed: false });
    h = addAttempt(h, { id: 'hubble', score: 70, difficulty: 'normal', hints: 0, at: 'b', passed: false });
    h = addAttempt(h, { id: 'hubble', score: 95, difficulty: 'easy', hints: 0, at: 'c', passed: true });
    expect(h[0].at).toBe('c');
    expect(bestBy(h, 'hubble')).toEqual({ easy: 95, normal: 70, hard: 0 });
    expect(addAttempt(h, h[0], 2)).toHaveLength(2);
  });
});

describe('daily challenge', () => {
  it('is deterministic per date and differs between dates', () => {
    expect(dailyChallenge('2026-12-09')).toEqual(dailyChallenge('2026-12-09'));
    const set = new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(dailyChallenge(`2026-01-${String(i + 1).padStart(2, '0')}`))));
    expect(set.size).toBe(20);
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
  it('scores 100 within tolerance and falls off outside', () => {
    const c = { ...dailyChallenge('2026-12-09'), target: 10, tolerance: 1 };
    expect(challengeScore(c, 10.9)).toBe(100);
    expect(challengeScore(c, 13)).toBeLessThan(100);
    expect(challengeScore(c, 30)).toBe(0);
    expect(shareText({ ...c, kind: 'halos' }, 100, 10)).toContain('🌟🌟🌟');
  });
  it('the default universe is about 13.8 Gyr old', () => {
    expect(ageGyr({ ...DEFAULT_PARAMS, H0: 67.36, Om: 0.3153, OL: 0.6847 })).toBeGreaterThan(13.6);
    expect(ageGyr({ ...DEFAULT_PARAMS, H0: 67.36, Om: 0.3153, OL: 0.6847 })).toBeLessThan(14.0);
  });
});

describe('script language and scenarios', () => {
  it('parses every command and reports errors with line numbers', () => {
    const r = parseScript(`# demo\nset Om 0.5\nset dm mond\nset seed hello world\nrebuild\nplay\ngoto z=1\ngoto 3\nwait 2\nsay Hi there\nblackhole 1e15\nblackhole 0.2 0.3 0.4 5e14\ndarkenergy 0.3\ncollide\nhalos\ncamera 1 2 3\nopen graphs\npause`);
    expect(r.errors).toEqual([]);
    expect(r.cmds).toHaveLength(17);
    expect(r.cmds[2]).toEqual({ op: 'set', key: 'seed', value: 'hello world' });
    expect(r.cmds[5]).toEqual({ op: 'goto', a: 0.5 });
    const bad = parseScript('set Xyz 1\nfly away\ngoto -1\nset dm hot');
    expect(bad.errors).toHaveLength(4);
    expect(bad.errors[1]).toMatch(/^Line 2/);
  });
  it('validates scenario JSON', () => {
    const s = parseScenario(JSON.stringify({ kind: 'genesis-scenario', title: 'T', params: { Om: 99 }, script: ['set OL 0.2', 'rebuild'], goal: { kind: 'age', target: 12, tolerance: 0.5 }, lock: ['Om', 'nope'] }));
    expect(s.params!.Om).toBe(3);
    expect(s.lock).toEqual(['Om']);
    expect(() => parseScenario('{}')).toThrow(/genesis-scenario/);
    expect(() => parseScenario(JSON.stringify({ kind: 'genesis-scenario', script: 'teleport' }))).toThrow(/Script errors/);
    expect(() => parseScenario(JSON.stringify({ kind: 'genesis-scenario', goal: { kind: 'x', target: 1, tolerance: 1 } }))).toThrow(/goal/);
  });
  it('classroom links round-trip (including non-ASCII) and reject junk', () => {
    const c = { title: 'कक्षा 9 · Dark matter', note: 'Try MOND', params: { Om: 0.5 }, lock: ['Om' as const] };
    const d = decodeClass(encodeClass(c))!;
    expect(d.title).toBe(c.title); expect(d.params.Om).toBe(0.5); expect(d.lock).toEqual(['Om']);
    expect(encodeClass(c)).not.toMatch(/[+/=]/);
    expect(decodeClass('!!!')).toBeNull();
  });
});

describe('lessons', () => {
  it('8 lessons, each with 3 valid questions in English and Hindi', () => {
    expect(LESSONS).toHaveLength(8);
    for (const l of LESSONS) for (const t of [l.en, l.hi]) {
      expect(t.quiz).toHaveLength(3);
      expect(t.body.length).toBeGreaterThanOrEqual(3);
      for (const q of t.quiz) { expect(q.answer).toBeGreaterThanOrEqual(0); expect(q.answer).toBeLessThan(q.options.length); }
    }
    for (const l of LESSONS) l.en.quiz.forEach((q, i) => expect(l.hi.quiz[i].answer).toBe(q.answer));
  });
});
