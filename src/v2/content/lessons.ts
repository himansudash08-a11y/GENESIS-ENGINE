/** Learn mode: 8 short lessons, each with an illustration, a "try it" action and a 3-question quiz (English + Hindi). */
export interface Q { q: string; options: string[]; answer: number; why: string }
export interface LessonText { title: string; body: string[]; quiz: Q[]; tryLabel: string }
export interface Lesson { id: string; icon: string; illus: 'expand' | 'cmb' | 'web' | 'rotation' | 'fate' | 'star' | 'gw' | 'drake'; tryCmd: string; en: LessonText; hi: LessonText }

export const LESSONS: Lesson[] = [
  {
    id: 'expansion', icon: '🎈', illus: 'expand', tryCmd: 'epoch.today',
    en: {
      title: 'The expanding universe',
      body: [
        'Space itself is stretching. Galaxies are not flying through space away from us; the distances between them grow, like dots on an inflating balloon.',
        'We describe this with the scale factor a: a = 1 today, a = 0.5 when everything was half as far apart. Light stretched by the expansion is redshifted: 1 + z = 1/a.',
        'The expansion rate today is the Hubble constant H₀ ≈ 70 km/s per megaparsec: a galaxy 10 Mpc away recedes at ≈ 700 km/s.',
      ],
      tryLabel: 'Jump to today on the timeline',
      quiz: [
        { q: 'If the scale factor is a = 0.25, what is the redshift?', options: ['z = 0.25', 'z = 3', 'z = 4', 'z = 0.75'], answer: 1, why: '1 + z = 1/a = 4, so z = 3.' },
        { q: 'What is actually expanding?', options: ['Galaxies themselves', 'Space between galaxy groups', 'The Solar System', 'Atoms'], answer: 1, why: 'Bound systems (atoms, planets, galaxies) hold together; the space between distant groups grows.' },
        { q: 'H₀ ≈ 70 km/s/Mpc. How fast does a galaxy 100 Mpc away recede?', options: ['70 km/s', '700 km/s', '7,000 km/s', '70,000 km/s'], answer: 2, why: 'v = H₀ d = 70 × 100 = 7,000 km/s.' },
      ],
    },
    hi: {
      title: 'फैलता हुआ ब्रह्मांड',
      body: [
        'अंतरिक्ष स्वयं खिंच रहा है। आकाशगंगाएँ अंतरिक्ष में हमसे दूर नहीं उड़ रहीं; उनके बीच की दूरियाँ बढ़ रही हैं, जैसे फूलते गुब्बारे पर बिंदु।',
        'इसे हम स्केल फ़ैक्टर a से बताते हैं: आज a = 1, और a = 0.5 तब जब सब कुछ आधी दूरी पर था। फैलाव से खिंचा प्रकाश लाल-विस्थापित होता है: 1 + z = 1/a।',
        'आज फैलाव की दर हबल स्थिरांक H₀ ≈ 70 किमी/से प्रति मेगापारसेक है: 10 Mpc दूर की आकाशगंगा ≈ 700 किमी/से से दूर जाती है।',
      ],
      tryLabel: 'समयरेखा पर आज पर जाएँ',
      quiz: [
        { q: 'यदि स्केल फ़ैक्टर a = 0.25 है, तो रेडशिफ़्ट क्या है?', options: ['z = 0.25', 'z = 3', 'z = 4', 'z = 0.75'], answer: 1, why: '1 + z = 1/a = 4, इसलिए z = 3।' },
        { q: 'वास्तव में क्या फैल रहा है?', options: ['स्वयं आकाशगंगाएँ', 'आकाशगंगा समूहों के बीच का अंतरिक्ष', 'सौरमंडल', 'परमाणु'], answer: 1, why: 'बंधे हुए तंत्र (परमाणु, ग्रह, आकाशगंगाएँ) जुड़े रहते हैं; दूर के समूहों के बीच का अंतरिक्ष बढ़ता है।' },
        { q: 'H₀ ≈ 70 किमी/से/Mpc। 100 Mpc दूर की आकाशगंगा कितनी तेज़ी से दूर जाती है?', options: ['70 किमी/से', '700 किमी/से', '7,000 किमी/से', '70,000 किमी/से'], answer: 2, why: 'v = H₀ d = 70 × 100 = 7,000 किमी/से।' },
      ],
    },
  },
  {
    id: 'cmb', icon: '🌡', illus: 'cmb', tryCmd: 'cmbbox',
    en: {
      title: 'The Big Bang\'s afterglow',
      body: [
        'For 380,000 years the universe was a hot plasma that light could not cross. When it cooled to ~3000 K, atoms formed and light was set free.',
        'That light, stretched 1100 times by expansion, reaches us today as microwaves at 2.725 K: the cosmic microwave background (CMB).',
        'Its tiny hot and cold spots (1 part in 100,000) are the seeds of every galaxy. The Genesis Engine starts its box from seeds with the same statistics.',
      ],
      tryLabel: 'See the CMB from this universe\'s seeds',
      quiz: [
        { q: 'Why couldn\'t light travel freely before 380,000 years?', options: ['It was too dark', 'Free electrons scattered it', 'Gravity trapped it', 'There was no light'], answer: 1, why: 'In the plasma, photons constantly scattered off free electrons until atoms formed.' },
        { q: 'How big are the CMB temperature fluctuations?', options: ['About 1%', 'About 1 part in 100,000', 'About 50%', 'Exactly zero'], answer: 1, why: 'ΔT/T ≈ 10⁻⁵, tens of microkelvin.' },
        { q: 'What do the CMB spots become?', options: ['Nothing', 'Stars directly', 'Seeds of galaxies and clusters', 'Black holes'], answer: 2, why: 'Gravity amplifies the slightly denser regions into the cosmic web.' },
      ],
    },
    hi: {
      title: 'महाविस्फोट की चमक',
      body: [
        '3,80,000 वर्षों तक ब्रह्मांड एक गर्म प्लाज़्मा था जिसे प्रकाश पार नहीं कर सकता था। ~3000 K तक ठंडा होने पर परमाणु बने और प्रकाश मुक्त हुआ।',
        'वह प्रकाश, फैलाव से 1100 गुना खिंचकर, आज 2.725 K पर माइक्रोवेव के रूप में हम तक पहुँचता है: ब्रह्मांडीय माइक्रोवेव पृष्ठभूमि (CMB)।',
        'इसके छोटे गर्म और ठंडे धब्बे (1,00,000 में 1 भाग) हर आकाशगंगा के बीज हैं। जेनेसिस इंजन अपना बॉक्स इन्हीं सांख्यिकी वाले बीजों से शुरू करता है।',
      ],
      tryLabel: 'इस ब्रह्मांड के बीजों से CMB देखें',
      quiz: [
        { q: '3,80,000 वर्ष से पहले प्रकाश स्वतंत्र रूप से क्यों नहीं चल सकता था?', options: ['बहुत अँधेरा था', 'मुक्त इलेक्ट्रॉन उसे बिखेर देते थे', 'गुरुत्व ने उसे फँसा रखा था', 'प्रकाश था ही नहीं'], answer: 1, why: 'प्लाज़्मा में फ़ोटॉन परमाणु बनने तक मुक्त इलेक्ट्रॉनों से लगातार टकराते रहे।' },
        { q: 'CMB तापमान के उतार-चढ़ाव कितने बड़े हैं?', options: ['लगभग 1%', 'लगभग 1,00,000 में 1 भाग', 'लगभग 50%', 'बिल्कुल शून्य'], answer: 1, why: 'ΔT/T ≈ 10⁻⁵, यानी दसियों माइक्रोकेल्विन।' },
        { q: 'CMB के धब्बे आगे चलकर क्या बनते हैं?', options: ['कुछ नहीं', 'सीधे तारे', 'आकाशगंगाओं और समूहों के बीज', 'ब्लैक होल'], answer: 2, why: 'गुरुत्व थोड़े घने क्षेत्रों को बढ़ाकर ब्रह्मांडीय जाल बना देता है।' },
      ],
    },
  },
  {
    id: 'web', icon: '🕸', illus: 'web', tryCmd: 'play',
    en: {
      title: 'Gravity weaves the cosmic web',
      body: [
        'Slightly denser regions pull in matter from their surroundings, grow denser, and pull harder: a runaway called gravitational instability.',
        'Matter first collapses into sheets, then filaments, then dense knots called halos, where galaxies and clusters live. Between them, voids empty out.',
        'The Genesis Engine computes this with a particle-mesh N-body code: hundreds of thousands of particles, gravity solved with Fourier transforms on a grid.',
      ],
      tryLabel: 'Press Play and watch the web form',
      quiz: [
        { q: 'What drives structure formation?', options: ['Magnetism', 'Gravitational instability', 'Dark energy', 'Pressure'], answer: 1, why: 'Overdense regions attract more matter and grow.' },
        { q: 'Where do galaxies live in the cosmic web?', options: ['In voids', 'In dark-matter halos at filament knots', 'Evenly spread', 'Only at the edge'], answer: 1, why: 'Galaxies form inside halos, mostly where filaments meet.' },
        { q: 'What does dark energy do to structure growth?', options: ['Speeds it up', 'Slows it down', 'No effect', 'Reverses it'], answer: 1, why: 'Faster expansion pulls matter apart, so growth stalls once dark energy dominates.' },
      ],
    },
    hi: {
      title: 'गुरुत्व ब्रह्मांडीय जाल बुनता है',
      body: [
        'थोड़े घने क्षेत्र आसपास से पदार्थ खींचते हैं, और घने होते हैं, और ज़्यादा खींचते हैं: इसे गुरुत्वीय अस्थिरता कहते हैं।',
        'पदार्थ पहले परतों में, फिर तंतुओं में, फिर हेलो कहलाने वाली घनी गाँठों में सिमटता है, जहाँ आकाशगंगाएँ और समूह रहते हैं। उनके बीच रिक्त स्थान खाली हो जाते हैं।',
        'जेनेसिस इंजन इसे पार्टिकल-मेश N-बॉडी कोड से गणना करता है: लाखों कण, और गुरुत्व की गणना ग्रिड पर फ़ूरियर रूपांतरण से।',
      ],
      tryLabel: 'प्ले दबाएँ और जाल बनते देखें',
      quiz: [
        { q: 'संरचना निर्माण को क्या चलाता है?', options: ['चुंबकत्व', 'गुरुत्वीय अस्थिरता', 'डार्क एनर्जी', 'दबाव'], answer: 1, why: 'अधिक घने क्षेत्र और पदार्थ खींचकर बढ़ते हैं।' },
        { q: 'ब्रह्मांडीय जाल में आकाशगंगाएँ कहाँ रहती हैं?', options: ['रिक्त स्थानों में', 'तंतुओं की गाँठों पर डार्क मैटर हेलो में', 'समान रूप से फैली', 'केवल किनारे पर'], answer: 1, why: 'आकाशगंगाएँ हेलो के अंदर बनती हैं, ज़्यादातर जहाँ तंतु मिलते हैं।' },
        { q: 'डार्क एनर्जी संरचना की वृद्धि पर क्या असर डालती है?', options: ['तेज़ करती है', 'धीमा करती है', 'कोई असर नहीं', 'उलट देती है'], answer: 1, why: 'तेज़ फैलाव पदार्थ को अलग खींचता है, इसलिए डार्क एनर्जी के हावी होने पर वृद्धि रुक जाती है।' },
      ],
    },
  },
  {
    id: 'darkmatter', icon: '🌑', illus: 'rotation', tryCmd: 'mission.missingmass',
    en: {
      title: 'Dark matter',
      body: [
        'Stars at the edge of galaxies orbit as fast as stars near the middle. With only visible matter they should slow down, like outer planets do.',
        'Something unseen adds mass: dark matter, about 85% of all matter. It also explains how clusters hold together, gravitational lensing and the CMB peaks.',
        'Nobody knows what it is. Alternatives such as modified gravity (MOND) fit galaxy rotation well but struggle with clusters and the CMB.',
      ],
      tryLabel: 'Try The Missing Mass mission',
      quiz: [
        { q: 'What is odd about galaxy rotation curves?', options: ['They rise forever', 'They stay flat far out', 'They drop to zero', 'They oscillate'], answer: 1, why: 'Orbital speed stays roughly constant at large radius instead of falling.' },
        { q: 'Roughly what fraction of matter is dark?', options: ['5%', '50%', '85%', '100%'], answer: 2, why: 'Ωm ≈ 0.31 total vs Ωb ≈ 0.05 ordinary: about 84% is dark.' },
        { q: 'What is dark matter made of?', options: ['Black holes', 'Neutrinos', 'Unknown', 'Gas clouds'], answer: 2, why: 'Many candidates, no detection yet. It is one of the biggest open questions.' },
      ],
    },
    hi: {
      title: 'डार्क मैटर',
      body: [
        'आकाशगंगाओं के किनारे के तारे बीच के तारों जितनी तेज़ी से घूमते हैं। केवल दिखने वाले पदार्थ से उन्हें धीमा होना चाहिए, जैसे बाहरी ग्रह होते हैं।',
        'कोई अदृश्य चीज़ द्रव्यमान जोड़ती है: डार्क मैटर, सारे पदार्थ का लगभग 85%। यह समूहों के एक साथ रहने, गुरुत्वीय लेंसिंग और CMB शिखरों को भी समझाता है।',
        'कोई नहीं जानता कि यह क्या है। संशोधित गुरुत्व (MOND) जैसे विकल्प आकाशगंगा के घूर्णन से मेल खाते हैं पर समूहों और CMB में संघर्ष करते हैं।',
      ],
      tryLabel: 'लापता द्रव्यमान मिशन आज़माएँ',
      quiz: [
        { q: 'आकाशगंगा घूर्णन वक्रों में क्या अजीब है?', options: ['वे हमेशा बढ़ते हैं', 'वे दूर तक सपाट रहते हैं', 'वे शून्य तक गिरते हैं', 'वे दोलन करते हैं'], answer: 1, why: 'बड़ी त्रिज्या पर कक्षीय गति गिरने के बजाय लगभग स्थिर रहती है।' },
        { q: 'पदार्थ का लगभग कितना भाग डार्क है?', options: ['5%', '50%', '85%', '100%'], answer: 2, why: 'कुल Ωm ≈ 0.31 बनाम साधारण Ωb ≈ 0.05: लगभग 84% डार्क है।' },
        { q: 'डार्क मैटर किससे बना है?', options: ['ब्लैक होल', 'न्यूट्रिनो', 'अज्ञात', 'गैस के बादल'], answer: 2, why: 'कई उम्मीदवार, पर अभी तक कोई पहचान नहीं। यह सबसे बड़े खुले प्रश्नों में से एक है।' },
      ],
    },
  },
  {
    id: 'darkenergy', icon: '⌛', illus: 'fate', tryCmd: 'fate',
    en: {
      title: 'Dark energy and the fate of everything',
      body: [
        'In 1998 two teams found distant supernovae fainter than expected: the expansion is speeding up. The cause is called dark energy, ~69% of the universe.',
        'If it is a constant (w = −1) the future is a cold, dark Heat Death. If it grows (w < −1) a Big Rip tears everything apart. If it were negative, a Big Crunch.',
        'Current data favour w ≈ −1, but recent surveys hint it may change over time. The fate of the universe is still an open question.',
      ],
      tryLabel: 'Open the Fate of the Universe panel',
      quiz: [
        { q: 'How was accelerating expansion discovered?', options: ['CMB', 'Distant supernovae looked too faint', 'Black holes', 'Galaxy rotation'], answer: 1, why: 'Type Ia supernovae were dimmer (farther) than a decelerating universe predicts.' },
        { q: 'Which fate follows from w < −1?', options: ['Heat Death', 'Big Rip', 'Big Crunch', 'Steady state'], answer: 1, why: 'Phantom energy grows denser as space expands and eventually unbinds everything.' },
        { q: 'About what fraction of today\'s energy is dark energy?', options: ['5%', '27%', '69%', '95%'], answer: 2, why: 'ΩΛ ≈ 0.69 (Planck 2018).' },
      ],
    },
    hi: {
      title: 'डार्क एनर्जी और सबका भविष्य',
      body: [
        '1998 में दो टीमों ने पाया कि दूर के सुपरनोवा अपेक्षा से धुँधले हैं: फैलाव तेज़ हो रहा है। इसका कारण डार्क एनर्जी कहलाता है, ब्रह्मांड का ~69%।',
        'यदि यह स्थिर है (w = −1) तो भविष्य एक ठंडी, अँधेरी ताप-मृत्यु है। यदि यह बढ़ती है (w < −1) तो बिग रिप सब कुछ फाड़ देता है। यदि यह ऋणात्मक होती, तो बिग क्रंच।',
        'वर्तमान आँकड़े w ≈ −1 के पक्ष में हैं, पर हाल के सर्वेक्षण संकेत देते हैं कि यह समय के साथ बदल सकती है। ब्रह्मांड का भविष्य अभी भी खुला प्रश्न है।',
      ],
      tryLabel: 'ब्रह्मांड का भविष्य पैनल खोलें',
      quiz: [
        { q: 'तेज़ होते फैलाव की खोज कैसे हुई?', options: ['CMB', 'दूर के सुपरनोवा बहुत धुँधले दिखे', 'ब्लैक होल', 'आकाशगंगा घूर्णन'], answer: 1, why: 'टाइप Ia सुपरनोवा धीमे होते ब्रह्मांड की भविष्यवाणी से धुँधले (दूर) थे।' },
        { q: 'w < −1 से कौन सा भविष्य निकलता है?', options: ['ताप-मृत्यु', 'बिग रिप', 'बिग क्रंच', 'स्थिर अवस्था'], answer: 1, why: 'फ़ैंटम ऊर्जा अंतरिक्ष के फैलने पर घनी होती है और अंततः सब कुछ अलग कर देती है।' },
        { q: 'आज की ऊर्जा का लगभग कितना भाग डार्क एनर्जी है?', options: ['5%', '27%', '69%', '95%'], answer: 2, why: 'ΩΛ ≈ 0.69 (प्लैंक 2018)।' },
      ],
    },
  },
  {
    id: 'stars', icon: '⭐', illus: 'star', tryCmd: 'hr',
    en: {
      title: 'Stars: the element factories',
      body: [
        'Stars shine by fusing hydrogen into helium. Heavy stars burn far brighter and die far younger: 20 Sun-masses lasts ~10 million years, the Sun ~10 billion.',
        'Small and Sun-like stars end as white dwarfs. Stars above ~8 Sun-masses explode as supernovae, leaving neutron stars or black holes.',
        'Almost every atom heavier than helium in your body was made inside a star and scattered by its death.',
      ],
      tryLabel: 'Open the stellar evolution lab',
      quiz: [
        { q: 'Which star lives longest?', options: ['A 20 M☉ blue giant', 'The Sun', 'A 0.2 M☉ red dwarf', 'All the same'], answer: 2, why: 'Red dwarfs burn so slowly they outlive the current age of the universe.' },
        { q: 'What does the Sun become?', options: ['A black hole', 'A neutron star', 'A white dwarf', 'Nothing'], answer: 2, why: 'Below ~8 M☉ stars shed their outer layers and leave a white dwarf.' },
        { q: 'Where did the iron in your blood come from?', options: ['The Big Bang', 'Stars and supernovae', 'Earth\'s core', 'Comets'], answer: 1, why: 'The Big Bang made only H, He and traces of Li; heavier elements were forged in stars.' },
      ],
    },
    hi: {
      title: 'तारे: तत्वों के कारखाने',
      body: [
        'तारे हाइड्रोजन को हीलियम में संलयित करके चमकते हैं। भारी तारे बहुत तेज़ जलते हैं और बहुत जल्दी मरते हैं: 20 सूर्य-द्रव्यमान का तारा ~1 करोड़ वर्ष, सूर्य ~10 अरब वर्ष।',
        'छोटे और सूर्य जैसे तारे श्वेत वामन बनकर खत्म होते हैं। ~8 सूर्य-द्रव्यमान से भारी तारे सुपरनोवा में फटते हैं और न्यूट्रॉन तारे या ब्लैक होल छोड़ते हैं।',
        'आपके शरीर में हीलियम से भारी लगभग हर परमाणु किसी तारे के अंदर बना और उसकी मृत्यु से बिखरा।',
      ],
      tryLabel: 'तारकीय विकास प्रयोगशाला खोलें',
      quiz: [
        { q: 'कौन सा तारा सबसे लंबा जीता है?', options: ['20 M☉ नीला दानव', 'सूर्य', '0.2 M☉ लाल वामन', 'सब बराबर'], answer: 2, why: 'लाल वामन इतने धीरे जलते हैं कि वे ब्रह्मांड की वर्तमान आयु से अधिक जीते हैं।' },
        { q: 'सूर्य क्या बनेगा?', options: ['ब्लैक होल', 'न्यूट्रॉन तारा', 'श्वेत वामन', 'कुछ नहीं'], answer: 2, why: '~8 M☉ से कम के तारे अपनी बाहरी परतें छोड़कर श्वेत वामन बन जाते हैं।' },
        { q: 'आपके रक्त का लोहा कहाँ से आया?', options: ['महाविस्फोट', 'तारे और सुपरनोवा', 'पृथ्वी का कोर', 'धूमकेतु'], answer: 1, why: 'महाविस्फोट ने केवल H, He और थोड़ा Li बनाया; भारी तत्व तारों में बने।' },
      ],
    },
  },
  {
    id: 'blackholes', icon: '🕳', illus: 'gw', tryCmd: 'gw',
    en: {
      title: 'Black holes and gravitational waves',
      body: [
        'A black hole is a region where gravity is so strong that not even light escapes. Around it, light bends so much that the hole casts a dark shadow.',
        'When two black holes orbit, they shake spacetime, sending out gravitational waves that carry energy away so the pair spirals together.',
        'In 2015 LIGO heard such a merger: a “chirp” rising to ~250 Hz in a fraction of a second, from 1.3 billion light-years away.',
      ],
      tryLabel: 'Merge two black holes',
      quiz: [
        { q: 'Why is a black hole black?', options: ['It is cold', 'Light cannot escape from inside the horizon', 'It absorbs only red light', 'It is far away'], answer: 1, why: 'Inside the event horizon every path leads inward.' },
        { q: 'What happens to the frequency of the waves as two black holes spiral in?', options: ['It falls', 'It rises (a chirp)', 'It stays constant', 'It stops'], answer: 1, why: 'Closer orbits are faster, so the frequency sweeps upward.' },
        { q: 'When were gravitational waves first detected directly?', options: ['1916', '1974', '2015', '2022'], answer: 2, why: 'LIGO detected GW150914 on 14 September 2015 (Einstein predicted them in 1916).' },
      ],
    },
    hi: {
      title: 'ब्लैक होल और गुरुत्वीय तरंगें',
      body: [
        'ब्लैक होल ऐसा क्षेत्र है जहाँ गुरुत्व इतना तीव्र है कि प्रकाश भी नहीं निकल पाता। उसके चारों ओर प्रकाश इतना मुड़ता है कि वह एक अँधेरी छाया बनाता है।',
        'जब दो ब्लैक होल परिक्रमा करते हैं, वे दिक्-काल को हिलाते हैं और गुरुत्वीय तरंगें भेजते हैं जो ऊर्जा ले जाती हैं, जिससे जोड़ी सर्पिल रूप से पास आती है।',
        '2015 में LIGO ने ऐसा विलय सुना: 1.3 अरब प्रकाश-वर्ष दूर से, एक सेकंड के अंश में ~250 Hz तक बढ़ती "चहचहाहट"।',
      ],
      tryLabel: 'दो ब्लैक होल मिलाएँ',
      quiz: [
        { q: 'ब्लैक होल काला क्यों है?', options: ['वह ठंडा है', 'क्षितिज के अंदर से प्रकाश नहीं निकल सकता', 'वह केवल लाल प्रकाश सोखता है', 'वह बहुत दूर है'], answer: 1, why: 'घटना क्षितिज के अंदर हर रास्ता अंदर की ओर जाता है।' },
        { q: 'दो ब्लैक होल पास आते समय तरंगों की आवृत्ति का क्या होता है?', options: ['घटती है', 'बढ़ती है (चहचहाहट)', 'स्थिर रहती है', 'रुक जाती है'], answer: 1, why: 'पास की कक्षाएँ तेज़ होती हैं, इसलिए आवृत्ति ऊपर उठती है।' },
        { q: 'गुरुत्वीय तरंगें पहली बार सीधे कब पकड़ी गईं?', options: ['1916', '1974', '2015', '2022'], answer: 2, why: 'LIGO ने 14 सितंबर 2015 को GW150914 पकड़ी (आइंस्टीन ने 1916 में भविष्यवाणी की थी)।' },
      ],
    },
  },
  {
    id: 'alone', icon: '👽', illus: 'drake', tryCmd: 'panel.silence',
    en: {
      title: 'Are we alone?',
      body: [
        'The Drake equation multiplies factors: how many stars form, how many have planets, how many planets get life, intelligence, technology, and how long it lasts.',
        'The first factors are now measured: most stars have planets. The later ones (life, intelligence, lifetime) are unknown by many orders of magnitude.',
        'The Fermi paradox asks: if civilisations are common, where is everybody? A “Great Filter” at some step could explain the silence.',
      ],
      tryLabel: 'Open The Great Silence',
      quiz: [
        { q: 'Which Drake factor is best measured today?', options: ['Fraction of planets with life', 'Fraction of stars with planets', 'Lifetime of civilisations', 'Fraction that become intelligent'], answer: 1, why: 'Exoplanet surveys (Kepler, TESS) show most stars host planets.' },
        { q: 'What is the Fermi paradox?', options: ['Aliens visited Earth', 'No evidence of others despite vast numbers of stars', 'Stars are too far', 'Life is impossible'], answer: 1, why: 'Fermi asked “where is everybody?”, given the size and age of the Galaxy.' },
        { q: 'What does the Great Silence panel compute?', options: ['A real alien count', 'A probability distribution from assumed ranges', 'SETI data', 'Nothing'], answer: 1, why: 'A Monte Carlo over your chosen uncertainty ranges: a model, not a detection.' },
      ],
    },
    hi: {
      title: 'क्या हम अकेले हैं?',
      body: [
        'ड्रेक समीकरण कई कारकों को गुणा करता है: कितने तारे बनते हैं, कितनों के ग्रह हैं, कितने ग्रहों पर जीवन, बुद्धि, तकनीक आती है, और वह कितनी देर टिकती है।',
        'पहले कारक अब मापे जा चुके हैं: अधिकांश तारों के ग्रह हैं। बाद वाले (जीवन, बुद्धि, आयु) कई परिमाणों तक अज्ञात हैं।',
        'फ़र्मी विरोधाभास पूछता है: यदि सभ्यताएँ आम हैं, तो सब कहाँ हैं? किसी चरण पर एक "महान छन्नी" इस चुप्पी को समझा सकती है।',
      ],
      tryLabel: 'महान चुप्पी खोलें',
      quiz: [
        { q: 'आज ड्रेक का कौन सा कारक सबसे अच्छी तरह मापा गया है?', options: ['जीवन वाले ग्रहों का अंश', 'ग्रहों वाले तारों का अंश', 'सभ्यताओं की आयु', 'बुद्धिमान बनने का अंश'], answer: 1, why: 'बहिर्ग्रह सर्वेक्षण (केप्लर, TESS) दिखाते हैं कि अधिकांश तारों के ग्रह हैं।' },
        { q: 'फ़र्मी विरोधाभास क्या है?', options: ['एलियंस पृथ्वी पर आए', 'असंख्य तारों के बावजूद दूसरों का कोई प्रमाण नहीं', 'तारे बहुत दूर हैं', 'जीवन असंभव है'], answer: 1, why: 'फ़र्मी ने आकाशगंगा के आकार और आयु को देखते हुए पूछा "सब कहाँ हैं?"' },
        { q: 'महान चुप्पी पैनल क्या गणना करता है?', options: ['एलियंस की वास्तविक गिनती', 'मानी गई सीमाओं से एक प्रायिकता वितरण', 'SETI आँकड़े', 'कुछ नहीं'], answer: 1, why: 'आपकी चुनी अनिश्चितता सीमाओं पर एक मोंटे कार्लो: एक मॉडल, कोई खोज नहीं।' },
      ],
    },
  },
];
