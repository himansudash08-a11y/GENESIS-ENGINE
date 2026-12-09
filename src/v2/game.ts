/**
 * Phase 4 pure logic: achievements, mission difficulty & history, daily challenge, scenario format + script language.
 * No DOM here, so all of it is unit-tested.
 */
import { RNG } from '../physics/rng';
import { SimParams, DEFAULT_PARAMS } from '../physics/params';
import { sanitizeParams } from './state';
import { timeOfA, hubbleTimeGyr } from '../physics/cosmology';

// ------------------------------------------------------------------ achievements
export interface Achievement { id: string; icon: string; name: string; hi: string; desc: string; hiDesc: string }
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-light', icon: '✨', name: 'First Light', hi: 'पहला प्रकाश', desc: 'Press Play and let a universe evolve.', hiDesc: 'प्ले दबाएँ और ब्रह्मांड को विकसित होने दें।' },
  { id: 'big-bang', icon: '💥', name: 'Let There Be Light (Again)', hi: 'फिर से महाविस्फोट', desc: 'Rebuild a universe from the Big Bang.', hiDesc: 'महाविस्फोट से ब्रह्मांड फिर से बनाएँ।' },
  { id: 'today', icon: '🌍', name: 'Here and Now', hi: 'यहाँ और अभी', desc: 'Evolve a universe to the present day (z = 0).', hiDesc: 'ब्रह्मांड को आज (z = 0) तक विकसित करें।' },
  { id: 'far-future', icon: '🌌', name: 'Far Future', hi: 'दूर भविष्य', desc: 'Reach a = 3, three times today\'s size.', hiDesc: 'a = 3 तक पहुँचें, आज के आकार का तीन गुना।' },
  { id: 'halo-hunter', icon: '🎯', name: 'Halo Hunter', hi: 'हेलो शिकारी', desc: 'Find dark-matter halos with the halo finder.', hiDesc: 'हेलो खोजक से डार्क मैटर हेलो खोजें।' },
  { id: 'inspector', icon: '🔍', name: 'Inspector', hi: 'निरीक्षक', desc: 'Click a halo and read its rotation curve.', hiDesc: 'किसी हेलो पर क्लिक करें और उसका घूर्णन वक्र पढ़ें।' },
  { id: 'dark-side', icon: '🌑', name: 'The Dark Side', hi: 'अँधेरा पक्ष', desc: 'Try warm dark matter or a universe without dark matter.', hiDesc: 'गर्म डार्क मैटर या बिना डार्क मैटर का ब्रह्मांड आज़माएँ।' },
  { id: 'time-traveller', icon: '⏳', name: 'Time Traveller', hi: 'समय यात्री', desc: 'Jump to an epoch on the cosmic timeline.', hiDesc: 'ब्रह्मांडीय समयरेखा पर किसी युग में जाएँ।' },
  { id: 'archivist', icon: '💾', name: 'Archivist', hi: 'संग्रहकर्ता', desc: 'Save a universe.', hiDesc: 'एक ब्रह्मांड सहेजें।' },
  { id: 'broadcaster', icon: '🔗', name: 'Broadcaster', hi: 'प्रसारक', desc: 'Copy a link to share your universe.', hiDesc: 'अपना ब्रह्मांड साझा करने के लिए लिंक कॉपी करें।' },
  { id: 'photographer', icon: '📸', name: 'Astrophotographer', hi: 'खगोल फ़ोटोग्राफ़र', desc: 'Save a photo-mode picture.', hiDesc: 'फ़ोटो मोड से एक चित्र सहेजें।' },
  { id: 'director', icon: '🎥', name: 'Director', hi: 'निर्देशक', desc: 'Fly a cinematic camera path.', hiDesc: 'सिनेमाई कैमरा पथ पर उड़ान भरें।' },
  { id: 'god', icon: '🕳', name: 'Playing God', hi: 'ईश्वर का खेल', desc: 'Use a god tool: black hole, dark energy or collision.', hiDesc: 'कोई ईश्वरीय उपकरण इस्तेमाल करें।' },
  { id: 'ripper', icon: '💢', name: 'Ripper', hi: 'फाड़ने वाला', desc: 'Rebuild a universe that ends in a Big Rip.', hiDesc: 'बिग रिप में खत्म होने वाला ब्रह्मांड बनाएँ।' },
  { id: 'cruncher', icon: '🔥', name: 'Cruncher', hi: 'संकुचक', desc: 'Rebuild a universe that ends in a Big Crunch.', hiDesc: 'बिग क्रंच में खत्म होने वाला ब्रह्मांड बनाएँ।' },
  { id: 'chirp', icon: '〰', name: 'Chirp', hi: 'चहचहाहट', desc: 'Merge two black holes and hear the chirp.', hiDesc: 'दो ब्लैक होल मिलाएँ और चहचहाहट सुनें।' },
  { id: 'horizon', icon: '⚫', name: 'Event Horizon', hi: 'घटना क्षितिज', desc: 'Look into the black hole lensing view.', hiDesc: 'ब्लैक होल लेंसिंग दृश्य देखें।' },
  { id: 'stargazer', icon: '⭐', name: 'Stargazer', hi: 'तारादर्शी', desc: 'Inspect a star\'s life story.', hiDesc: 'किसी तारे की जीवन कहानी देखें।' },
  { id: 'goldilocks', icon: '🪐', name: 'Goldilocks', hi: 'गोल्डीलॉक्स', desc: 'Explore a planetary system\'s habitable zone.', hiDesc: 'किसी ग्रह प्रणाली का रहने योग्य क्षेत्र देखें।' },
  { id: 'collider', icon: '🌀', name: 'Collider', hi: 'टकराने वाला', desc: 'Collide two galaxies.', hiDesc: 'दो आकाशगंगाओं को टकराएँ।' },
  { id: 'zoom', icon: '🔭', name: 'Powers of Ten', hi: 'दस की घात', desc: 'Use the scale ruler.', hiDesc: 'पैमाना रूलर इस्तेमाल करें।' },
  { id: 'explorer', icon: '🧭', name: 'Explorer', hi: 'अन्वेषक', desc: 'Open 10 different panels.', hiDesc: '10 अलग-अलग पैनल खोलें।' },
  { id: 'missing-mass', icon: '🌀', name: 'Dark Matter Detective', hi: 'डार्क मैटर जासूस', desc: 'Pass The Missing Mass mission.', hiDesc: 'लापता द्रव्यमान मिशन पास करें।' },
  { id: 'hubble', icon: '📏', name: 'Tension Tamer', hi: 'तनाव सुलझाने वाला', desc: 'Pass The Hubble Tension mission.', hiDesc: 'हबल तनाव मिशन पास करें।' },
  { id: 'finetune', icon: '⚛', name: 'Fine-Tuner', hi: 'सूक्ष्म समायोजक', desc: 'Pass the Fine-Tuning mission.', hiDesc: 'सूक्ष्म-समायोजन मिशन पास करें।' },
  { id: 'hard-mode', icon: '🏆', name: 'Hard Science', hi: 'कठिन विज्ञान', desc: 'Pass any mission on Hard without hints.', hiDesc: 'बिना संकेत के कठिन स्तर पर कोई मिशन पास करें।' },
  { id: 'scholar', icon: '🎓', name: 'Scholar', hi: 'विद्वान', desc: 'Score 3/3 on a lesson quiz.', hiDesc: 'किसी पाठ प्रश्नोत्तरी में 3/3 पाएँ।' },
  { id: 'graduate', icon: '📜', name: 'Graduate', hi: 'स्नातक', desc: 'Finish all 8 lessons.', hiDesc: 'सभी 8 पाठ पूरे करें।' },
  { id: 'daily', icon: '📅', name: 'Daily Cosmologist', hi: 'दैनिक ब्रह्मांड विज्ञानी', desc: 'Complete a daily challenge.', hiDesc: 'एक दैनिक चुनौती पूरी करें।' },
  { id: 'scripter', icon: '📜', name: 'Scripter', hi: 'स्क्रिप्ट लेखक', desc: 'Run a scenario script.', hiDesc: 'एक परिदृश्य स्क्रिप्ट चलाएँ।' },
  { id: 'polyglot', icon: '🗣', name: 'Polyglot', hi: 'बहुभाषी', desc: 'Switch the interface language.', hiDesc: 'इंटरफ़ेस की भाषा बदलें।' },
  { id: 'curator', icon: '🏛', name: 'Curator', hi: 'संग्रहाध्यक्ष', desc: 'Load a Universe Museum preset.', hiDesc: 'यूनिवर्स म्यूज़ियम का कोई प्रीसेट खोलें।' },
];

/** Map a tracked event to the achievements it unlocks. Pure. */
export function achievementsFor(ev: string, data: unknown, counters: { panels: number }): string[] {
  const out: string[] = [];
  const m: Record<string, string> = { epoch: 'time-traveller', save: 'archivist', share: 'broadcaster', photo: 'photographer', campath: 'director', gw: 'chirp', lensing: 'horizon', star: 'stargazer', exo: 'goldilocks', collide: 'collider', powers: 'zoom', daily: 'daily', script: 'scripter', lang: 'polyglot', museum: 'curator', god: 'god', play: 'first-light', rebuild: 'big-bang', halos: 'halo-hunter', inspect: 'inspector', graduate: 'graduate' };
  if (m[ev]) out.push(m[ev]);
  if (ev === 'fate' && data === 'rip') out.push('ripper');
  if (ev === 'fate' && data === 'crunch') out.push('cruncher');
  if (ev === 'dm' && (data === 'wdm' || data === 'mond')) out.push('dark-side');
  if (ev === 'a' && typeof data === 'number') { if (data >= 0.999) out.push('today'); if (data >= 2.99) out.push('far-future'); }
  if (ev === 'panel' && counters.panels >= 10) out.push('explorer');
  if (ev === 'quiz' && data === 3) out.push('scholar');
  if (ev === 'mission-pass' && data && typeof data === 'object') {
    const d = data as { id: string; difficulty: Difficulty; hints: number };
    out.push(d.id === 'missingmass' ? 'missing-mass' : d.id === 'hubble' ? 'hubble' : 'finetune');
    if (d.difficulty === 'hard' && d.hints === 0) out.push('hard-mode');
  }
  return out;
}

// ------------------------------------------------------------------ missions: difficulty, hints, history
export type Difficulty = 'easy' | 'normal' | 'hard';
export const PASS: Record<Difficulty, number> = { easy: 60, normal: 80, hard: 92 };
export const HINTS_ALLOWED: Record<Difficulty, number> = { easy: 3, normal: 3, hard: 1 };
/** Effective score after hint penalties (none on Easy; 5 per hint on Normal; 10 on Hard). */
export function effectiveScore(raw: number, hints: number, d: Difficulty): number {
  const pen = d === 'easy' ? 0 : d === 'normal' ? 5 : 10;
  return Math.max(0, Math.round(raw - pen * hints));
}
export const passed = (raw: number, hints: number, d: Difficulty) => effectiveScore(raw, hints, d) >= PASS[d];

export const MISSION_HINTS: Record<string, string[]> = {
  missingmass: [
    'Look at the outer part of the curve: visible matter alone makes it fall. Something unseen must add mass at large radius.',
    'Pick cold dark matter and keep Ωm near 0.3 with Ωb near 0.05. Cosmology (the CMB) fixes that ratio independently.',
    'Tune disk efficiency ε to about 0.1–0.3: real galaxies turn only a fraction of their halo\'s baryons into a disk. MOND also flattens curves but loses the cosmic-consistency factor.',
  ],
  hubble: [
    'Both numbers are measured well; shifting one by many sigma costs plausibility. Try making the early-universe value larger.',
    'Early dark energy (a few per cent) shrinks the sound horizon, raising the CMB-inferred H₀.',
    'A small ladder bias plus ~8–10% early dark energy gets close. Notice that no setting is free: this is why the tension is still open.',
  ],
  finetune: [
    'Each slider changes one constant. Push one far from 1 and watch which check fails.',
    'Stronger gravity makes stars burn out fast; a weaker strong force unbinds deuterium, so no fusion chain.',
    'Find failures in different checks (stars, carbon, chemistry, lifetime) and then return everything to 1 for the habitability bonus.',
  ],
};

export interface Attempt { id: string; score: number; difficulty: Difficulty; hints: number; at: string; passed: boolean }
export function addAttempt(history: Attempt[], a: Attempt, max = 50): Attempt[] {
  return [a, ...history].slice(0, max);
}
export function bestBy(history: Attempt[], id: string): Record<Difficulty, number> {
  const r: Record<Difficulty, number> = { easy: 0, normal: 0, hard: 0 };
  for (const h of history) if (h.id === id) r[h.difficulty] = Math.max(r[h.difficulty], h.score);
  return r;
}

// ------------------------------------------------------------------ daily challenge
export type ChallengeKind = 'age' | 'clump' | 'halos';
export interface Challenge { date: string; seed: string; kind: ChallengeKind; target: number; tolerance: number; title: string; text: string }

/** Local calendar date as YYYY-MM-DD. */
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function dailyChallenge(date: string): Challenge {
  const r = new RNG('daily-' + date);
  const kinds: ChallengeKind[] = ['age', 'clump', 'halos'];
  const kind = kinds[Math.floor(r.next() * 3)];
  const seed = 'daily-' + date;
  if (kind === 'age') {
    const target = Math.round((10.5 + r.next() * 6) * 10) / 10;
    return { date, seed, kind, target, tolerance: 0.3, title: `A universe ${target} billion years old`, text: `Tune H₀, Ωm and ΩΛ so the universe is ${target} ± 0.3 billion years old today (z = 0). Our universe is 13.8.` };
  }
  if (kind === 'clump') {
    const target = Math.round((0.8 + r.next() * 0.9) * 100) / 100;
    return { date, seed, kind, target, tolerance: 0.08, title: `Clumpiness ${target} today`, text: `Rebuild and evolve to today (z = 0) with a clumpiness σδ of ${target} ± 0.08. Hint: σ₈ and Ωm control how lumpy a universe gets.` };
  }
  const target = 4 + Math.floor(r.next() * 30);
  return { date, seed, kind, target, tolerance: Math.max(2, Math.round(target * 0.25)), title: `${target} halos today`, text: `Evolve to today and find exactly ${target} ± ${Math.max(2, Math.round(target * 0.25))} halos with the halo finder (H).` };
}

/** Age of the universe today in Gyr for a parameter set (same integration as the HUD). */
export function ageGyr(p: SimParams): number {
  const Om = p.dm === 'mond' ? p.Ob : p.Om;
  return timeOfA(1, { H0: p.H0, Om, OL: p.OL, w: p.w }, 2000) * hubbleTimeGyr(p.H0);
}

/** Score 0–100: 100 inside the tolerance, Gaussian falloff outside. value = measured quantity. */
export function challengeScore(c: Challenge, value: number): number {
  const d = Math.abs(value - c.target);
  if (d <= c.tolerance) return 100;
  return Math.round(100 * Math.exp(-(((d - c.tolerance) / (2 * c.tolerance)) ** 2)));
}

export function shareText(c: Challenge, score: number, value: number): string {
  const stars = score >= 100 ? '🌟🌟🌟' : score >= 70 ? '🌟🌟' : score >= 40 ? '🌟' : '☄';
  const what = c.kind === 'age' ? `age ${value.toFixed(2)} Gyr` : c.kind === 'clump' ? `clumpiness ${value.toFixed(2)}` : `${value} halos`;
  return `Genesis Engine daily ${c.date} ${stars}\n“${c.title}”: ${what} → ${score}/100`;
}

// ------------------------------------------------------------------ scenarios + script language
export interface ScenarioStep { at?: number; cmd: string }
export interface Scenario {
  kind: 'genesis-scenario'; v: 1;
  title: string; description?: string;
  params?: Partial<SimParams>;
  script?: string;
  goal?: { kind: ChallengeKind; target: number; tolerance: number; text?: string };
  lock?: (keyof SimParams)[];
}

export type Cmd =
  | { op: 'set'; key: keyof SimParams; value: number | string }
  | { op: 'rebuild' } | { op: 'play' } | { op: 'pause' }
  | { op: 'goto'; a: number } | { op: 'wait'; seconds: number }
  | { op: 'say'; text: string }
  | { op: 'blackhole'; x: number; y: number; z: number; mass: number }
  | { op: 'darkenergy'; amount: number } | { op: 'collide' } | { op: 'halos' }
  | { op: 'camera'; pos: [number, number, number] }
  | { op: 'open'; panel: string };

export interface ParseResult { cmds: Cmd[]; errors: string[] }
const NUM_KEYS: (keyof SimParams)[] = ['H0', 'Om', 'Ob', 'OL', 'sigma8', 'ns', 'wdmKeV', 'mondA0', 'nPart', 'w'];
const ALIASES: Record<string, keyof SimParams> = { omegam: 'Om', omegab: 'Ob', omegal: 'OL', lambda: 'OL', h0: 'H0', s8: 'sigma8', sigma8: 'sigma8', ns: 'ns', w: 'w', dm: 'dm', seed: 'seed', om: 'Om', ob: 'Ob', ol: 'OL', wdmkev: 'wdmKeV', monda0: 'mondA0', npart: 'nPart' };

/**
 * Parse the Genesis script language: one command per line, # comments.
 *   set Om 0.5 | rebuild | play | pause | goto 1 (scale factor) | goto z=0 | wait 2 | say Hello
 *   blackhole [x y z] mass | darkenergy 0.3 | collide | halos | camera x y z | open graphs
 */
export function parseScript(src: string): ParseResult {
  const cmds: Cmd[] = [], errors: string[] = [];
  src.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) return;
    const [w0, ...rest] = line.split(/\s+/);
    const op = w0.toLowerCase();
    const num = (s: string | undefined) => (s !== undefined && s.trim() !== '' && Number.isFinite(+s) ? +s : NaN);
    const err = (m: string) => errors.push(`Line ${i + 1}: ${m}`);
    switch (op) {
      case 'set': {
        const key = ALIASES[(rest[0] ?? '').toLowerCase()];
        if (!key) { err(`unknown parameter “${rest[0] ?? ''}”. Try Om, Ob, OL, H0, sigma8, ns, w, dm, seed.`); break; }
        if (key === 'seed') { if (!rest[1]) err('set seed needs a value'); else cmds.push({ op: 'set', key, value: rest.slice(1).join(' ') }); break; }
        if (key === 'dm') { const v = (rest[1] ?? '').toLowerCase(); if (!['cdm', 'wdm', 'mond'].includes(v)) err('dm must be cdm, wdm or mond'); else cmds.push({ op: 'set', key, value: v }); break; }
        const v = num(rest[1]);
        if (!Number.isFinite(v)) err(`set ${key} needs a number`); else if (NUM_KEYS.includes(key)) cmds.push({ op: 'set', key, value: v });
        break;
      }
      case 'rebuild': case 'play': case 'pause': case 'collide': case 'halos': cmds.push({ op } as Cmd); break;
      case 'goto': {
        const s = rest[0] ?? '';
        const z = /^z=/i.test(s) ? num(s.slice(2)) : NaN;
        const a = Number.isFinite(z) ? 1 / (1 + z) : num(s);
        if (!Number.isFinite(a) || a <= 0) err('goto needs a scale factor (e.g. goto 1) or a redshift (goto z=2)');
        else cmds.push({ op: 'goto', a: Math.min(3, Math.max(0.02, a)) });
        break;
      }
      case 'wait': { const s = num(rest[0]); if (!Number.isFinite(s) || s < 0) err('wait needs seconds'); else cmds.push({ op: 'wait', seconds: Math.min(60, s) }); break; }
      case 'say': cmds.push({ op: 'say', text: rest.join(' ').slice(0, 300) }); break;
      case 'blackhole': {
        const n = rest.map(num);
        if (n.length === 1 && Number.isFinite(n[0])) cmds.push({ op: 'blackhole', x: 0.5, y: 0.5, z: 0.5, mass: n[0] });
        else if (n.length === 4 && n.every(Number.isFinite)) cmds.push({ op: 'blackhole', x: n[0], y: n[1], z: n[2], mass: n[3] });
        else err('blackhole needs a mass (M☉/h), optionally preceded by x y z in 0–1');
        break;
      }
      case 'darkenergy': { const v = num(rest[0]); if (!Number.isFinite(v)) err('darkenergy needs an amount (e.g. 0.3)'); else cmds.push({ op: 'darkenergy', amount: Math.max(-1, Math.min(3, v)) }); break; }
      case 'camera': { const n = rest.map(num); if (n.length !== 3 || !n.every(Number.isFinite)) err('camera needs x y z'); else cmds.push({ op: 'camera', pos: n as [number, number, number] }); break; }
      case 'open': if (!rest[0]) err('open needs a panel name'); else cmds.push({ op: 'open', panel: rest[0].toLowerCase() }); break;
      default: err(`unknown command “${w0}”`);
    }
  });
  return { cmds, errors };
}

/** Validate a scenario JSON string. Throws a friendly Error. */
export function parseScenario(json: string): Scenario {
  let o: any;
  try { o = JSON.parse(json); } catch { throw new Error('Scenario is not valid JSON.'); }
  if (!o || typeof o !== 'object') throw new Error('Scenario must be a JSON object.');
  if (o.kind !== 'genesis-scenario') throw new Error('Missing "kind": "genesis-scenario".');
  const s: Scenario = { kind: 'genesis-scenario', v: 1, title: String(o.title ?? 'Untitled scenario').slice(0, 80) };
  if (o.description) s.description = String(o.description).slice(0, 1000);
  if (o.params) s.params = sanitizeParams({ ...DEFAULT_PARAMS, ...o.params });
  if (o.script !== undefined) {
    const script = Array.isArray(o.script) ? o.script.join('\n') : String(o.script);
    const r = parseScript(script);
    if (r.errors.length) throw new Error('Script errors: ' + r.errors.join('; '));
    s.script = script;
  }
  if (o.goal) {
    if (!['age', 'clump', 'halos'].includes(o.goal.kind)) throw new Error('goal.kind must be age, clump or halos.');
    const target = +o.goal.target, tol = +o.goal.tolerance;
    if (!Number.isFinite(target) || !Number.isFinite(tol) || tol <= 0) throw new Error('goal needs numeric target and positive tolerance.');
    s.goal = { kind: o.goal.kind, target, tolerance: tol, text: o.goal.text ? String(o.goal.text).slice(0, 300) : undefined };
  }
  if (Array.isArray(o.lock)) s.lock = o.lock.filter((k: string) => k in DEFAULT_PARAMS || k === 'w');
  return s;
}

// ------------------------------------------------------------------ classroom links
export interface Classroom { title: string; note?: string; params: Partial<SimParams>; lock: (keyof SimParams)[]; panels?: string[] }
export const encodeClass = (c: Classroom) => btoa(unescape(encodeURIComponent(JSON.stringify(c)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function decodeClass(s: string): Classroom | null {
  try {
    const o = JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
    if (!o || typeof o.title !== 'string') return null;
    return { title: o.title.slice(0, 80), note: o.note ? String(o.note).slice(0, 600) : undefined, params: sanitizeParams({ ...DEFAULT_PARAMS, ...(o.params ?? {}) }), lock: Array.isArray(o.lock) ? o.lock.filter((k: string) => k in DEFAULT_PARAMS || k === 'w') : [], panels: Array.isArray(o.panels) ? o.panels.map(String).slice(0, 20) : undefined };
  } catch { return null; }
}
