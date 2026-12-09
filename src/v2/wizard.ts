/**
 * "Build your own universe" wizard: plain-language choices → simulation parameters + an honest preview.
 * Pure (no DOM) so every mapping and preview number is unit-tested.
 */
import { DEFAULT_PARAMS, SimParams } from '../physics/params';
import { sigma8SameEarly } from './content/museum';
import { fateOf } from './science/fate';
import type { Trust } from './ui2';

export interface WizChoices {
  matter: 'less' | 'ours' | 'more' | 'all';
  de: 'none' | 'ours' | 'thawing' | 'phantom' | 'negative';
  dm: 'cold' | 'warm' | 'hot' | 'mond' | 'none';
  ripples: 'smooth' | 'ours' | 'lumpy';
  h0: 'planck' | 'local';
  seed: 'keep' | 'new';
}
export const WIZ_DEFAULT: WizChoices = { matter: 'ours', de: 'ours', dm: 'cold', ripples: 'ours', h0: 'planck', seed: 'keep' };

export interface WizOption<K extends keyof WizChoices> { id: WizChoices[K]; label: string; explain: string }
export interface WizStep<K extends keyof WizChoices = keyof WizChoices> { key: K; question: string; options: WizOption<K>[] }

export const WIZ_STEPS: WizStep[] = [
  { key: 'matter', question: 'How much matter is there?', options: [
    { id: 'less', label: 'Half as much (Ωm = 0.15)', explain: 'Gravity has less to work with, so structure grows more slowly.' },
    { id: 'ours', label: 'Like ours (Ωm = 0.315)', explain: 'The Planck 2018 value: about 31% of the cosmic energy budget.' },
    { id: 'more', label: 'About twice as much (Ωm = 0.6)', explain: 'Stronger gravity: clumps grow faster and expansion slows more.' },
    { id: 'all', label: 'Nothing but matter (Ωm = 1)', explain: 'The pre-1998 textbook universe, if dark energy is “like ours” (space stays flat).' },
  ] },
  { key: 'de', question: 'What is dark energy like?', options: [
    { id: 'none', label: 'There is none', explain: 'Expansion only slows down. Space curves if matter is not exactly critical.' },
    { id: 'ours', label: 'Like ours (a cosmological constant)', explain: 'Fills the rest of the budget so space is flat; its density never changes (w = −1).' },
    { id: 'thawing', label: 'Slowly weakening (w = −0.8)', explain: 'Its density thins a little as space grows; recent surveys hint at something like this (not decisive).' },
    { id: 'phantom', label: 'Growing stronger: a Big Rip (w = −1.5)', explain: 'Its density grows as space expands, until everything is torn apart in finite time.' },
    { id: 'negative', label: 'Negative: pulls inward (ΩΛ = −0.5)', explain: 'Acts as extra attraction; expansion stops and the universe recollapses.' },
  ] },
  { key: 'dm', question: 'What is dark matter?', options: [
    { id: 'cold', label: 'Cold dark matter (standard)', explain: 'Slow, heavy particles that clump on every scale. Best fit to observations.' },
    { id: 'warm', label: 'Warm (0.3 keV particles)', explain: 'Lighter particles stream out of the smallest clumps, so tiny halos are missing.' },
    { id: 'hot', label: 'Hot, neutrino-like (0.05 keV)', explain: 'Streams out of everything but the biggest structures. Ruled out as the main dark matter.' },
    { id: 'mond', label: 'None: modified gravity (MOND)', explain: 'No dark matter; gravity is boosted at very low accelerations instead.' },
    { id: 'none', label: 'None at all', explain: 'Only ordinary matter (Ωm = 0.049); replaces your matter choice.' },
  ] },
  { key: 'ripples', question: 'How lumpy was the young universe?', options: [
    { id: 'smooth', label: 'Smoother (half our ripples)', explain: 'Structure forms late and stays faint.' },
    { id: 'ours', label: 'Like ours', explain: 'Ripples matched to what the CMB shows (same early universe as ours).' },
    { id: 'lumpy', label: 'Lumpier (1.5× our ripples)', explain: 'Structure forms early and the web is dense.' },
  ] },
  { key: 'h0', question: 'How fast does it expand today?', options: [
    { id: 'planck', label: '67.4 km/s/Mpc (from the CMB)', explain: 'The Planck 2018 value, inferred from the early universe.' },
    { id: 'local', label: '73 km/s/Mpc (from nearby stars)', explain: 'The SH0ES distance-ladder value. The gap is the Hubble tension.' },
  ] },
  { key: 'seed', question: 'Which starting ripples?', options: [
    { id: 'keep', label: 'Keep my current seed', explain: 'Same random pattern as now, so you can compare like with like.' },
    { id: 'new', label: 'A new random seed', explain: 'A fresh pattern of initial ripples.' },
  ] },
];

const OMEGA = { less: 0.15, ours: 0.3153, more: 0.6, all: 1 } as const;
const OB = 0.0493;
const RIPPLE = { smooth: 0.5, ours: 1, lumpy: 1.5 } as const;

/** Map choices to simulation parameters. `seed` is used when choices.seed is 'keep'; `newSeed` otherwise. */
export function wizardParams(c: WizChoices, seed: string, newSeed = seed): SimParams {
  const Om = c.dm === 'none' ? OB : OMEGA[c.matter];
  const OL = c.de === 'none' ? 0 : c.de === 'negative' ? -0.5 : Math.round((1 - Om) * 10000) / 10000;
  const w = c.de === 'thawing' ? -0.8 : c.de === 'phantom' ? -1.5 : -1;
  const p: SimParams = { ...DEFAULT_PARAMS, seed: c.seed === 'new' ? newSeed : seed, H0: c.h0 === 'local' ? 73 : 67.36, Om, Ob: OB, OL, dm: 'cdm' };
  if (c.dm === 'warm') { p.dm = 'wdm'; p.wdmKeV = 0.3; }
  if (c.dm === 'hot') { p.dm = 'wdm'; p.wdmKeV = 0.05; }
  if (c.dm === 'mond') { p.dm = 'mond'; p.mondA0 = 1; }
  // same early-universe ripples as ours (as the CMB would fix them), then the user's lumpiness factor.
  // "No dark matter at all" uses the museum's textbook estimate σ8 = 0.05 (baryons start from CMB-level ripples).
  const base = c.dm === 'none' ? 0.05 : sigma8SameEarly({ Om, OL, w });
  p.sigma8 = Math.round(Math.max(0.05, Math.min(3, base * RIPPLE[c.ripples])) * 1000) / 1000;
  if (w !== -1) p.w = w;
  return p;
}

export interface WizPreview {
  ageGyr: number;
  fate: string;
  geometry: string;
  structure: string;
  notes: { text: string; trust: Trust }[];
}

/** Honest plain-language preview, computed from the same cosmology code the simulation uses. */
export function wizardPreview(p: SimParams): WizPreview {
  const w = p.w ?? -1;
  const f = fateOf({ Om: p.Om, OL: p.OL, w });
  const hubbleGyr = 977.8 / p.H0;
  const ageGyr = f.age * hubbleGyr;
  const Ok = 1 - p.Om - p.OL;
  const geometry = Math.abs(Ok) < 1e-3 ? 'Flat (like ours)' : Ok > 0 ? `Open (curved like a saddle, Ωk = ${Ok.toFixed(2)})` : `Closed (curved like a sphere, Ωk = ${Ok.toFixed(2)})`;
  const tEnd = f.tEnd === null ? null : f.tEnd * hubbleGyr;
  const fate = f.fate === 'big-crunch' ? `Big Crunch: expansion stops at ${f.aMax!.toFixed(2)}× today's size, then collapses ~${tEnd!.toFixed(0)} Gyr from now.`
    : f.fate === 'big-rip' ? `Big Rip: ~${tEnd!.toFixed(0)} Gyr from now, clusters, galaxies, stars and atoms are torn apart.`
    : f.fate === 'coasting' ? 'Coasts forever, slowing down but never stopping.'
    : 'Heat Death: expands forever, growing colder and emptier.';
  const s = p.sigma8;
  const structure = s < 0.3 ? 'Almost smooth today: very little structure forms.' : s < 0.6 ? 'A faint, young cosmic web.' : s < 1.1 ? 'A clear cosmic web of filaments and clusters, much like ours.' : 'A dense, early-forming web with many massive clusters.';
  const notes: { text: string; trust: Trust }[] = [
    { text: `Age today: ${ageGyr.toFixed(2)} Gyr (ours: 13.80). Computed from the Friedmann equation.`, trust: 'MODEL' },
    { text: `σ₈ = ${s.toFixed(2)}: ripples scaled from ours using the linear growth factor.`, trust: 'MODEL' },
  ];
  if (p.dm === 'mond') notes.push({ text: 'MOND here is a simple force boost, not a full relativistic theory.', trust: 'APPROXIMATION' });
  if (p.dm === 'wdm') notes.push({ text: `${p.wdmKeV} keV dark matter is modelled as a small-scale power cutoff only (no particle velocities).`, trust: 'APPROXIMATION' });
  if (p.Om === OB) notes.push({ text: 'With no dark matter, σ₈ = 0.05 is a textbook order-of-magnitude estimate.', trust: 'APPROXIMATION' });
  if (f.fate === 'big-crunch' && f.aMax! < 3) notes.push({ text: `The simulation stops at maximum expansion (a = ${f.aMax!.toFixed(2)}); it cannot run the collapse.`, trust: 'MODEL' });
  if (ageGyr < 12) notes.push({ text: 'Younger than our oldest stars (~12–13 Gyr), so a universe like this would contradict what we see.', trust: 'REAL' });
  else if (ageGyr < 13.3) notes.push({ text: 'Only just older than our oldest stars (~12–13 Gyr): a mild squeeze, not a contradiction.', trust: 'REAL' });
  return { ageGyr, fate, geometry, structure, notes };
}
