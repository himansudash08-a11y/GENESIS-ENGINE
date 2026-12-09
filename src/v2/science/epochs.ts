/**
 * Cosmic epochs for the timeline bar + the plain-language "What am I looking at?" box.
 * Epoch boundaries are standard textbook values (REAL, approximate). Times are for Planck-like ΛCDM.
 */
import { CosmoParams, deTerm } from '../../physics/cosmology';

export interface Epoch {
  id: string;
  en: string; hi: string;
  /** scale factor at which the epoch is centred; null = outside the simulated range (info only) */
  a: number | null;
  when: string; // human-readable time since the Big Bang
  inSim: boolean;
  en_d: string; hi_d: string;
}

export const SIM_A_MIN = 0.02, SIM_A_MAX = 3;

export const EPOCHS: Epoch[] = [
  { id: 'inflation', a: null, inSim: false, when: '~10⁻³⁶–10⁻³² s', en: 'Inflation', hi: 'इन्फ्लेशन',
    en_d: 'A proposed split-second of extreme expansion that would have stretched quantum jitters into the seeds of all structure. It is far before this simulation starts, so it is shown as information only.',
    hi_d: 'एक प्रस्तावित क्षणिक अत्यधिक विस्तार जिसने क्वांटम कंपनों को सारी संरचना के बीजों में खींच दिया होगा। यह इस सिमुलेशन की शुरुआत से बहुत पहले है, इसलिए केवल जानकारी के रूप में दिखाया गया है।' },
  { id: 'atoms', a: 1 / 1090, inSim: false, when: '~380,000 years', en: 'First atoms (CMB)', hi: 'पहले परमाणु (CMB)',
    en_d: 'At z ≈ 1090 the universe cooled enough for neutral atoms to form and light to travel freely. That light is the cosmic microwave background. The simulation starts later, at z = 49; open the CMB viewer to see this epoch.',
    hi_d: 'z ≈ 1090 पर ब्रह्मांड इतना ठंडा हुआ कि उदासीन परमाणु बने और प्रकाश मुक्त रूप से चल सका: यही CMB है। सिमुलेशन बाद में, z = 49 से शुरू होता है; यह युग देखने के लिए CMB व्यूअर खोलें।' },
  { id: 'darkages', a: 0.02, inSim: true, when: '~50 million years', en: 'Dark Ages (sim start)', hi: 'अंधकार युग (शुरुआत)',
    en_d: 'No stars yet. Matter is smooth to about 1%. This is where the simulation begins (z = 49).',
    hi_d: 'अभी तारे नहीं। पदार्थ लगभग 1% तक समान है। सिमुलेशन यहीं से (z = 49) शुरू होता है।' },
  { id: 'firststars', a: 1 / 21, inSim: true, when: '~180 million years', en: 'First stars', hi: 'पहले तारे',
    en_d: 'Around z ≈ 20 the first stars ignite in tiny halos, far smaller than this simulation can resolve. The box shows the large-scale matter they sit in.',
    hi_d: 'लगभग z ≈ 20 पर सूक्ष्म हेलो में पहले तारे जलते हैं, जो इस सिमुलेशन के विभेदन से बहुत छोटे हैं। बॉक्स उनके चारों ओर का बड़ा पदार्थ दिखाता है।' },
  { id: 'galaxies', a: 1 / 4, inSim: true, when: '~2.2 billion years', en: 'Galaxy formation', hi: 'आकाशगंगा निर्माण',
    en_d: 'Between z ≈ 10 and z ≈ 2 galaxies grow fast and star formation peaks (at about z ≈ 2). The cosmic web becomes clearly visible.',
    hi_d: 'z ≈ 10 और z ≈ 2 के बीच आकाशगंगाएँ तेज़ी से बढ़ती हैं और तारा निर्माण चरम पर होता है (लगभग z ≈ 2)। कॉस्मिक वेब स्पष्ट दिखने लगता है।' },
  { id: 'today', a: 1, inSim: true, when: '~13.8 billion years', en: 'Today', hi: 'आज',
    en_d: 'z = 0: the universe now. Dark energy\'s density overtook matter\'s about 3.6 billion years ago, and expansion has been speeding up for about 6 billion years.',
    hi_d: 'z = 0: वर्तमान ब्रह्मांड। लगभग 3.6 अरब वर्ष पहले डार्क एनर्जी का घनत्व पदार्थ से अधिक हुआ, और लगभग 6 अरब वर्षों से विस्तार तेज़ हो रहा है।' },
  { id: 'future', a: 3, inSim: true, when: '~32 billion years', en: 'Far future (sim end)', hi: 'दूर भविष्य (अंत)',
    en_d: 'At a = 3 (for ΛCDM) distances have tripled. Growth of structure has almost stopped. This is where the simulation ends.',
    hi_d: 'a = 3 पर (ΛCDM में) दूरियाँ तिगुनी हो चुकी हैं। संरचना का विकास लगभग रुक गया है। सिमुलेशन यहीं समाप्त होता है।' },
  { id: 'heatdeath', a: null, inSim: false, when: '≳ 10¹⁰⁰ years', en: 'Heat death', hi: 'ऊष्मा मृत्यु',
    en_d: 'With a cosmological constant, stars burn out (~10¹⁴ yr), black holes evaporate (~10¹⁰⁰ yr), and the universe approaches a cold, uniform state. Shown as information only.',
    hi_d: 'ब्रह्मांडीय स्थिरांक के साथ तारे बुझ जाते हैं (~10¹⁴ वर्ष), ब्लैक होल वाष्पित होते हैं (~10¹⁰⁰ वर्ष), और ब्रह्मांड ठंडी समान अवस्था की ओर जाता है। केवल जानकारी।' },
];

/** Which descriptive phase does scale factor a belong to? */
export function phaseOf(a: number): 'dark' | 'firststars' | 'galaxies' | 'today' | 'future' {
  const z = 1 / a - 1;
  if (z > 25) return 'dark';
  if (z > 10) return 'firststars';
  if (z > 0.5) return 'galaxies';
  if (z > -0.3) return 'today';
  return 'future';
}

/**
 * Deceleration parameter q = −ä a / ȧ² = ½ Σ Ωᵢ(a)(1 + 3wᵢ), with matter w = 0, radiation 1/3,
 * curvature (effective) −1/3, dark energy w. q < 0 ⇒ accelerating. Exact for the Friedmann model (MODEL).
 */
export function decelerationQ(a: number, p: CosmoParams): number {
  const Or = p.Or ?? 0;
  const Ok = p.Ok ?? 1 - p.Om - p.OL - Or;
  const w = p.w ?? -1;
  const r = Or / a ** 4, m = p.Om / a ** 3, k = Ok / a ** 2, de = deTerm(a, p);
  const E2 = r + m + k + de;
  return (0.5 * (r * 2 + m * 1 + k * 0 + de * (1 + 3 * w))) / E2;
}
