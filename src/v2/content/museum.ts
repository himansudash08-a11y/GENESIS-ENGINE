/** Universe Museum: one-click universes (16 original + extras), each honestly explained (what is real, what is hypothetical). */
import type { SimParams } from '../../physics/params';
import type { Constants } from '../../science/finetune';
import type { Trust } from '../ui2';

export interface Exhibit {
  id: string; icon: string; name: string; hi: string;
  params: Partial<SimParams>;
  /** fundamental-constant changes for the v1 stellar-ignition model (fine-tuning), if any */
  constants?: Partial<Constants>;
  /** optional look: dim = starlight absent */
  look?: 'dim';
  trust: Trust;
  what: string; watch: string; honest: string;
}

const FLAT = (Om: number) => ({ Om, OL: Math.round((1 - Om) * 1000) / 1000 });

export const MUSEUM: Exhibit[] = [
  { id: 'ours', icon: '🌍', name: 'Our universe', hi: 'हमारा ब्रह्मांड', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, sigma8: 0.811, ns: 0.965, dm: 'cdm', w: -1 }, trust: 'REAL',
    what: 'The Planck 2018 best-fit ΛCDM parameters.', watch: 'Filaments and clusters emerge by z ≈ 2; growth slows as dark energy takes over after z ≈ 0.3.', honest: 'Parameters are measured (Planck 2018). The simulation itself is a model at 1.5 Mpc/h resolution.' },
  { id: 'no-dm', icon: '🚫', name: 'No dark matter', hi: 'बिना डार्क मैटर', params: { ...FLAT(0.0493), Ob: 0.0493, sigma8: 0.05, dm: 'cdm', w: -1 }, trust: 'APPROXIMATION',
    what: 'Only ordinary matter (Ωm = Ωb = 0.049), standard gravity, flat with dark energy filling the rest.', watch: 'Almost nothing forms. Without dark matter the seeds are too weak to grow into today\'s cosmic web.', honest: 'Counterfactual. Ordinary matter is held smooth by light until recombination, so it starts from the CMB\'s 1-in-100,000 ripples and grows only ~1000× since: σ₈ ≈ 3·10⁻⁵ × 1100 × (Λ suppression) ≈ 0.02–0.05. We use 0.05 (order-of-magnitude textbook estimate, not a Boltzmann-code result).' },
  { id: 'de3', icon: '🚀', name: 'Dark energy 3× stronger', hi: 'तीन गुना डार्क एनर्जी', params: { Om: 0.13, Ob: 0.021, OL: 0.87, dm: 'cdm', w: -1 }, trust: 'MODEL',
    what: 'The ratio of dark energy to matter is three times ours (kept flat: Ωm = 0.13, ΩΛ = 0.87).', watch: 'Acceleration starts much earlier, so the web freezes young: thinner filaments and fewer massive clusters.', honest: 'Hypothetical. Keeping the universe flat is a choice; tripling ρΛ at fixed matter density would also curve space.' },
  { id: 'no-stars', icon: '🌑', name: 'A universe where stars can\'t ignite', hi: 'जहाँ तारे नहीं जल सकते', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, dm: 'cdm', w: -1 }, constants: { alphaS: 0.9 }, look: 'dim', trust: 'MODEL',
    what: 'The strong nuclear force is 10% weaker. Deuterium no longer binds, so hydrogen fusion cannot start.', watch: 'The dark-matter web forms exactly as in ours (gravity is unchanged), but nothing would shine. The view is dimmed to suggest this.', honest: 'Uses the simplified stellar-ignition model of the Fine-Tuning mission (deuteron unbound at ~6% weaker strong force; Barrow & Tipler; Pochet et al. 1991). The 3D simulation has no stars at all; the dimming is illustrative.' },
  { id: 'rip', icon: '💥', name: 'A Big Rip', hi: 'बिग रिप', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, dm: 'cdm', w: -1.5 }, trust: 'MODEL',
    what: 'Phantom dark energy with w = −1.5: its density grows as space expands.', watch: 'Run to a = 3: expansion runs away and growth freezes. The Fate panel shows when clusters, galaxies and atoms are torn apart (~23 Gyr from now).', honest: 'w = −1.5 is ruled out by current data (w ≈ −1.03 ± 0.03), but mildly phantom w is still allowed. Ripping of bound objects is below this simulation\'s resolution.' },
  { id: 'crunch', icon: '🔥', name: 'A Big Crunch (negative Λ)', hi: 'बिग क्रंच', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: -0.5, dm: 'cdm', w: -1 }, trust: 'MODEL',
    what: 'A negative cosmological constant (ΩΛ = −0.5) acts as an extra attraction.', watch: 'Expansion slows to a halt near a ≈ 1.7; the simulation stops there (turnaround). After that the universe would recollapse.', honest: 'Our universe has positive Λ. Negative Λ appears in some string-theory-motivated models (anti-de Sitter).' },
  { id: 'hubble-solved', icon: '📏', name: 'The Hubble tension “solved”', hi: 'हबल तनाव “सुलझा”', params: { H0: 71.5, Om: 0.295, Ob: 0.046, OL: 0.705, sigma8: 0.83, dm: 'cdm', w: -1 }, trust: 'APPROXIMATION',
    what: 'One proposed resolution: early dark energy shrinks the sound horizon, letting the CMB agree with H₀ ≈ 71–72 and slightly lower Ωm.', watch: 'The universe looks almost identical but is ~0.55 Gyr younger (13.25 vs 13.80 Gyr). The tension lives in precise measurements, not in how the web looks.', honest: 'Hypothetical. Early dark energy is one of many proposals and it worsens other fits (such as σ₈). The tension is unresolved; see the Hubble Tension mission.' },
  { id: 'eds', icon: '📚', name: 'Einstein–de Sitter (pre-1998 textbook)', hi: 'आइंस्टीन–डी सिटर', params: { Om: 1, OL: 0, Ob: 0.05, dm: 'cdm', w: -1 }, trust: 'MODEL',
    what: 'Only matter, exactly critical density. The favourite model before dark energy was discovered.', watch: 'Structure keeps growing for ever (D ∝ a); the universe is only 9.7 Gyr old for H₀ = 67, younger than the oldest stars, which was one hint it was wrong.', honest: 'Ruled out by supernovae, the CMB and galaxy surveys.' },
  { id: 'closed', icon: '⭕', name: 'Closed, matter only', hi: 'बंद ब्रह्मांड', params: { Om: 2, OL: 0, Ob: 0.1, dm: 'cdm', w: -1 }, trust: 'MODEL',
    what: 'Twice the critical density and no dark energy: space is curved like a sphere.', watch: 'Expansion stops at a = 2 and would reverse into a Big Crunch caused by gravity alone.', honest: 'Our universe is flat to within ~0.2% (Planck + BAO).' },
  { id: 'wdm', icon: '🌫', name: 'Warm dark matter', hi: 'गर्म डार्क मैटर', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, dm: 'wdm', wdmKeV: 0.3, w: -1 }, trust: 'MODEL',
    what: 'Dark matter made of particles light enough (0.3 keV) to stream out of small clumps.', watch: 'Smooth filaments with few small halos. Compare with cold dark matter in the multiverse view.', honest: 'Real WDM masses below ~2–6 keV are ruled out by the Lyman-α forest; 0.3 keV exaggerates the effect so it is visible here.' },
  { id: 'mond', icon: '🧲', name: 'MOND: no dark matter, modified gravity', hi: 'MOND', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, dm: 'mond', mondA0: 1, w: -1 }, trust: 'APPROXIMATION',
    what: 'No dark matter; gravity is boosted at very low accelerations (Milgrom 1983).', watch: 'Galaxy rotation curves come out flat, but forming the cosmic web and the CMB peaks is much harder.', honest: 'Toy cosmological MOND (a boosted force on the mesh); there is no agreed relativistic MOND cosmology. See the README.' },
  { id: 'lumpy', icon: '🫧', name: 'A lumpier start', hi: 'ज़्यादा उबड़-खाबड़ शुरुआत', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, sigma8: 1.6, dm: 'cdm', w: -1 }, trust: 'MODEL',
    what: 'Initial ripples twice as strong (σ₈ = 1.6).', watch: 'Massive clusters appear early; by today the web is dominated by a few giants.', honest: 'Measured σ₈ ≈ 0.81 (Planck), or ≈ 0.76–0.78 from weak lensing (the smaller “S₈ tension”).' },
  { id: 'smooth', icon: '🪞', name: 'A smoother start', hi: 'चिकनी शुरुआत', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, sigma8: 0.3, dm: 'cdm', w: -1 }, trust: 'MODEL',
    what: 'Initial ripples less than half as strong (σ₈ = 0.3).', watch: 'By today the cosmic web has barely begun; few or no halos form in the box.', honest: 'Counterfactual. Fewer galaxies would mean fewer stars and planets.' },
  { id: 'baryon-rich', icon: '⚛', name: 'Baryon-rich', hi: 'बैरियॉन से भरपूर', params: { H0: 67.36, Om: 0.3153, Ob: 0.15, OL: 0.6847, dm: 'cdm', w: -1 }, trust: 'APPROXIMATION',
    what: 'Half of all matter is ordinary (Ωb = 0.15 instead of 0.049).', watch: 'Small-scale growth is suppressed (baryons could not clump before recombination). The CMB viewers show stronger odd acoustic peaks.', honest: 'The baryon effect enters only through the BBKS/Sugiyama transfer function; no baryon acoustic wiggles and no gas physics in the simulation.' },
  { id: 'blue', icon: '🔵', name: 'Blue-tilted ripples', hi: 'नीला झुकाव', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, ns: 1.2, dm: 'cdm', w: -1 }, trust: 'MODEL',
    what: 'Extra small-scale power from inflation (nₛ = 1.2 instead of 0.965).', watch: 'A swarm of small halos forms early.', honest: 'Planck measures nₛ = 0.965 ± 0.004: slightly red, a key prediction of simple inflation models.' },
  { id: 'thawing', icon: '🌅', name: 'Weakening dark energy (w = −0.8)', hi: 'कमज़ोर होती डार्क एनर्जी', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, dm: 'cdm', w: -0.8 }, trust: 'MODEL',
    what: 'Dark energy whose density slowly thins as space expands (w = −0.8 instead of exactly −1).', watch: 'Expansion still accelerates, but more gently; the far future is a little less empty than ours.', honest: 'Recent BAO and supernova results (DESI 2024–25) hint that dark energy may evolve with time; the evidence is not yet decisive. A constant w = −0.8 is a simplification of that idea.' },
  { id: 'hot-dm', icon: '♨', name: 'Hot dark matter (neutrino-like)', hi: 'गर्म (हॉट) डार्क मैटर', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, dm: 'wdm', wdmKeV: 0.05, w: -1 }, trust: 'APPROXIMATION',
    what: 'Dark matter so light and fast that it streams out of every small clump, as neutrinos would.', watch: 'Small halos are missing; only big filaments and clusters form, and later (top-down formation).', honest: 'Ruled out as the main dark matter in the 1980s by exactly this lack of small structure. Modelled with the warm-dark-matter cutoff at 0.05 keV; real neutrinos are lighter still. Neutrinos do exist, but make up at most ~1% of matter.' },
  { id: 'h0-73', icon: '📐', name: 'H₀ = 73, nothing else changed', hi: 'H₀ = 73, बाकी सब वही', params: { H0: 73, Om: 0.3153, Ob: 0.0493, OL: 0.6847, dm: 'cdm', w: -1 }, trust: 'MODEL',
    what: 'Take the local distance-ladder value of H₀ at face value and keep every other Planck number.', watch: 'The universe is ~1.07 Gyr younger (12.73 vs 13.80 Gyr), but the web looks the same: H₀ mostly rescales time.', honest: 'This is not a fix. With Ωm and the early universe unchanged, this universe\'s CMB peaks would sit in the wrong place. That is why the Hubble tension is hard; compare “The Hubble tension solved”.' },
  { id: 'red', icon: '🔴', name: 'Red-tilted ripples', hi: 'लाल झुकाव', params: { H0: 67.36, Om: 0.3153, Ob: 0.0493, OL: 0.6847, ns: 0.85, dm: 'cdm', w: -1 }, trust: 'MODEL',
    what: 'Less small-scale power from inflation (nₛ = 0.85 instead of 0.965).', watch: 'Fewer small halos; small-scale structure forms later and the web looks smoother.', honest: 'Planck measures nₛ = 0.965 ± 0.004; 0.85 is ruled out. Compare with “Blue-tilted ripples”.' },
  { id: 'empty', icon: '🫥', name: 'Nearly empty', hi: 'लगभग खाली', params: { Om: 0.05, Ob: 0.01, OL: 0, dm: 'cdm', w: -1 }, trust: 'MODEL',
    what: 'Very little matter and no dark energy: an open universe that coasts (close to the empty Milne universe).', watch: 'Gravity hardly matters; the box stays almost smooth while expansion coasts at a constant rate.', honest: 'Ruled out, but a useful reference: the Hubble diagram graph compares every universe with this coasting case.' },
];

import { growthD } from '../../physics/cosmology';
/**
 * σ8 a universe would have today if its early-universe ripples matched ours (as the CMB fixes them):
 * σ8' = σ8_ours × D'(1)/D_ours(1), with both growth factors equal (∝ a) at early times.
 * Ignores the change in the transfer-function shape (low Ωm would suppress 8 Mpc/h power further).
 */
export function sigma8SameEarly(p: { Om: number; OL: number; w?: number }, ours = { Om: 0.3153, OL: 0.6847, sigma8: 0.811 }): number {
  const aE = 0.005;
  const c = (q: { Om: number; OL: number; w?: number }) => ({ H0: 67.36, Om: q.Om, OL: q.OL, w: q.w });
  return ours.sigma8 * (growthD(aE, c(ours)) / growthD(aE, c(p)));
}
/** Exhibits whose σ8 is derived from "same early ripples" rather than set directly. */
export const SAME_EARLY = new Set(['thawing', 'de3', 'rip', 'crunch', 'eds', 'closed', 'empty', 'hubble-solved']);
