/**
 * UI-label phrasebook for v2 panels built with literal English labels (titles, buttons, sliders, tabs).
 * The DOM translator swaps exact text-node matches when the language is not English and restores them
 * when switching back. Long explanatory paragraphs stay in English (they are science text, not labels);
 * the tutorial, glossary, lessons and Phase 1 UI are fully translated through t().
 */
export const PHRASES_HI: Record<string, string> = {
  // explore groups
  'Time & state': 'समय और स्थिति', 'Science views': 'विज्ञान दृश्य', 'Play & learn': 'खेलें और सीखें', 'Content & sharing': 'सामग्री और साझा करना', 'App': 'ऐप', 'Learn': 'सीखें',
  // panel titles & explore labels
  'Achievements': 'उपलब्धियाँ', 'Black hole lensing': 'ब्लैक होल लेंसिंग', "CMB from this universe's seeds": 'इस ब्रह्मांड के बीजों से CMB', 'Cinematic camera': 'सिनेमाई कैमरा',
  'Classroom link (for teachers)': 'कक्षा लिंक (शिक्षकों के लिए)', 'Classroom link (teachers)': 'कक्षा लिंक (शिक्षक)', 'Daily challenge': 'दैनिक चुनौती', 'Fate of the universe': 'ब्रह्मांड का भविष्य',
  'Galaxy collision lab': 'आकाशगंगा टक्कर प्रयोगशाला', 'Gravitational waves: black hole merger': 'गुरुत्वीय तरंगें: ब्लैक होल विलय', 'Gravitational waves': 'गुरुत्वीय तरंगें',
  'Habitable zone & exoplanets': 'रहने योग्य क्षेत्र और बहिर्ग्रह', 'Live graphs': 'लाइव ग्राफ़', 'Multiverse (up to 4)': 'बहु-ब्रह्मांड (4 तक)', 'Record video or GIF': 'वीडियो या GIF रिकॉर्ड करें',
  'Record video / GIF': 'वीडियो / GIF रिकॉर्ड करें', 'Saves & sharing': 'सहेजना और साझा करना', 'Script console': 'स्क्रिप्ट कंसोल', 'Script console & scenarios': 'स्क्रिप्ट कंसोल और परिदृश्य',
  'Stellar evolution lab': 'तारकीय विकास प्रयोगशाला', 'Universe Museum': 'ब्रह्मांड संग्रहालय', 'Universe Museum (16)': 'ब्रह्मांड संग्रहालय (16)', 'Photo mode': 'फ़ोटो मोड', 'Powers of Ten zoom': 'दस की घात ज़ूम',
  'Install as app': 'ऐप के रूप में इंस्टॉल करें', 'Performance': 'प्रदर्शन', 'View in VR / AR': 'VR / AR में देखें', 'Build your own universe': 'अपना ब्रह्मांड बनाएँ', 'Mission coach': 'मिशन प्रशिक्षक',
  // graphs tabs
  'Power spectrum': 'शक्ति स्पेक्ट्रम', 'Hubble diagram': 'हबल आरेख', 'Rotation curves': 'घूर्णन वक्र', 'Halo mass function': 'हेलो द्रव्यमान फलन',
  // buttons
  'Clear': 'साफ़ करें', 'Close': 'बंद करें', 'Close and watch': 'बंद करें और देखें', 'Leave classroom': 'कक्षा छोड़ें', 'Load': 'खोलें', 'Open CMB viewer': 'CMB दर्शक खोलें',
  'Open the full-sky toy CMB viewer': 'पूर्ण-आकाश खिलौना CMB दर्शक खोलें', 'Reset achievements': 'उपलब्धियाँ रीसेट करें', '↺ Back to our universe': '↺ हमारे ब्रह्मांड पर वापस', '↺ Reset': '↺ रीसेट',
  '↻ Recompute for current seed': '↻ वर्तमान बीज के लिए फिर से गणना करें', '⏩ Jump to the far future': '⏩ दूर भविष्य में जाएँ', '⏺ Record flight as video': '⏺ उड़ान को वीडियो के रूप में रिकॉर्ड करें',
  '■ Stop': '■ रोकें', '▶ / ❚❚ Run': '▶ / ❚❚ चलाएँ', '▶ Merge (with sound)': '▶ विलय करें (ध्वनि सहित)', '▶ Play flight': '▶ उड़ान चलाएँ', '▶ Resume': '▶ जारी रखें', '▶ Run': '▶ चलाएँ',
  '▶ Run all from the Big Bang': '▶ सबको महाविस्फोट से चलाएँ', '☀ Our Solar System (inner + Jupiter)': '☀ हमारा सौरमंडल (भीतरी + बृहस्पति)', '✅ Submit attempt': '✅ प्रयास जमा करें',
  '✕ Exit (Esc)': '✕ बाहर निकलें (Esc)', '❚❚ Pause': '❚❚ रोकें', '⤒ Import JSON': '⤒ JSON आयात करें', '⤓ Export all (JSON)': '⤓ सब निर्यात करें (JSON)', '⤓ Save as file': '⤓ फ़ाइल के रूप में सहेजें',
  "🌌 Load today's universe": '🌌 आज का ब्रह्मांड खोलें', '🌌 Rebuild the simulation with this fate': '🌌 इस भविष्य के साथ सिमुलेशन फिर बनाएँ', '🎬 Record video (WebM)': '🎬 वीडियो रिकॉर्ड करें (WebM)',
  '🎯 Check my result': '🎯 मेरा परिणाम जाँचें', '🎲 New system': '🎲 नया तंत्र', '💾 Save': '💾 सहेजें', '💾 Save PNG (2×)': '💾 PNG सहेजें (2×)', '📋 Copy link': '📋 लिंक कॉपी करें',
  '📋 Copy result text': '📋 परिणाम पाठ कॉपी करें', '📍 Add waypoint': '📍 पड़ाव जोड़ें', '🔗 Copy link to this universe': '🔗 इस ब्रह्मांड का लिंक कॉपी करें', '🔗 Create classroom link': '🔗 कक्षा लिंक बनाएँ',
  '🖼 Record GIF (480 px, 15 fps)': '🖼 GIF रिकॉर्ड करें (480 px, 15 fps)', '🖼 Save result card (PNG)': '🖼 परिणाम कार्ड सहेजें (PNG)', 'Go there': 'वहाँ जाएँ',
'🧊 Heat Death': '🧊 ताप-मृत्यु', '💥 Big Rip': '💥 बिग रिप', '🔥 Big Crunch': '🔥 बिग क्रंच',
  '← All lessons': '← सभी पाठ', 'Next lesson →': 'अगला पाठ →', 'Check answers': 'उत्तर जाँचें',
  // slider and field labels
  'Age of the star cluster': 'तारा समूह की आयु', 'Black hole 1 (M☉)': 'ब्लैक होल 1 (M☉)', 'Black hole 2 (M☉)': 'ब्लैक होल 2 (M☉)', 'Bloom': 'चमक', 'Camera distance (r_s)': 'कैमरा दूरी (r_s)',
  'Closest approach (disk radii)': 'निकटतम दूरी (डिस्क त्रिज्या)', 'Equation of state w (phantom < −1)': 'अवस्था समीकरण w (फ़ैंटम < −1)', 'Exposure': 'एक्सपोज़र', 'Field of view': 'दृष्टि क्षेत्र',
  'Flight duration (s)': 'उड़ान अवधि (से)', 'Impact angle (tilt of orange disk)': 'टक्कर कोण (नारंगी डिस्क का झुकाव)', 'Length': 'लंबाई', 'Mass ratio (orange / blue)': 'द्रव्यमान अनुपात (नारंगी / नीला)',
  'Or pick a mass (M☉)': 'या एक द्रव्यमान चुनें (M☉)', 'Point size': 'बिंदु आकार', 'Star mass': 'तारे का द्रव्यमान', 'View tilt': 'दृश्य झुकाव', 'Viewing angle above disk': 'डिस्क के ऊपर देखने का कोण',
  'Λ (negative = attractive)': 'Λ (ऋणात्मक = आकर्षक)', 'Difficulty': 'कठिनाई', 'Accretion disk': 'अभिवृद्धि डिस्क', 'Orbit the camera': 'कैमरा घुमाएँ',
  'Doppler beaming + gravitational redshift': 'डॉप्लर बीमिंग + गुरुत्वीय लालविस्थापन', 'Run until ': 'तब तक चलाएँ ', 'Example: ': 'उदाहरण: ',
  // trust tags rendered by tag() already go through t(); section headings
  'What you are seeing': 'आप क्या देख रहे हैं', 'The physics': 'भौतिकी', 'How it works': 'यह कैसे काम करता है', 'The rules': 'नियम', 'What to notice': 'क्या देखें',
  'Synchronised time': 'समकालिक समय', 'Fair play': 'निष्पक्ष खेल', 'How simplified is this?': 'यह कितना सरलीकृत है?', 'What the simulation can and cannot show': 'सिमुलेशन क्या दिखा सकता है और क्या नहीं',
  'Quiz': 'प्रश्नोत्तरी', 'Commands': 'आदेश',
  // timeline epochs come from EPOCHS (bilingual); HUD extras
  // legacy toolbar + HUD (translated only when the language is not English; English DOM is never touched)
  '🔇 Sound': '🔇 ध्वनि', '🔊 Sound': '🔊 ध्वनि', '▶ Play': '▶ चलाएँ', '⏸ Pause': '⏸ रोकें', 'Speed': 'गति', 'scale factor a': 'स्केल फ़ैक्टर a', 'redshift z': 'रेडशिफ़्ट z',
  'cosmic time': 'ब्रह्मांडीय समय', 'clumpiness σδ': 'गुच्छापन σδ', 'step': 'कदम', '⌘K Search': '⌘K खोज', 'Missions': 'मिशन',
  'Draw calls': 'ड्रॉ कॉल', 'JS memory': 'JS मेमोरी',
  'Frames per second': 'फ़्रेम प्रति सेकंड', 'Particles': 'कण', 'Step time': 'कदम समय', 'Pixel ratio': 'पिक्सेल अनुपात', 'Quality tier': 'गुणवत्ता स्तर', 'GPU': 'GPU',
};

const orig = new WeakMap<Text, string>();

/** Translate (or restore) all matching text nodes under root. */
export function translateTree(root: Node, lang: string, dict: Record<string, string> = PHRASES_HI) {
  if (root.nodeType === Node.TEXT_NODE) { translateNode(root as Text, lang, dict); return; } // a walker never returns its root
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) translateNode(n, lang, dict);
}
export function translateNode(n: Text, lang: string, dict: Record<string, string> = PHRASES_HI) {
  const base = orig.get(n) ?? n.data;
  if (lang === 'en') { if (orig.has(n) && n.data !== base) n.data = base; return; }
  const key = base.trim();
  let hit = dict[key];
  let from = key;
  if (!hit) {
    // "📈 Live graphs": an icon (no letters) followed by a known label
    const m = key.match(/^(\S+)\s+(.+)$/);
    if (m && !/[\p{L}\p{N}]/u.test(m[1]) && dict[m[2]]) { hit = m[1] + ' ' + dict[m[2]]; from = key; }
  }
  if (hit) { if (!orig.has(n)) orig.set(n, base); const tr = base.replace(from, hit); if (n.data !== tr) n.data = tr; }
}

/** Pure lookup used by tests. */
export function phrase(en: string, lang: string): string {
  if (lang !== 'hi') return en;
  const k = en.trim();
  if (PHRASES_HI[k]) return PHRASES_HI[k];
  const m = k.match(/^(\S+)\s+(.+)$/);
  return m && !/[\p{L}\p{N}]/u.test(m[1]) && PHRASES_HI[m[2]] ? m[1] + ' ' + PHRASES_HI[m[2]] : en;
}
