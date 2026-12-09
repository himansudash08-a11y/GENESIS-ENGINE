import * as THREE from 'three';
import { el, button, slider, Panel, lineChart, toast } from '../ui/ui';
import type { V2Ctx } from './index';
import { tag, block, canvas2d } from './ui2';
import { chirpMass, waveform, fISCO, separationM } from './science/gw';
import { CRITICAL_B } from './science/lensing';
import { lifecycle, fate, hrState, bbColor, spectralClass, sampleIMF, msLifetime, HRStar } from './science/stars';
import { habitableZone, generateSystem, mainSequenceStar, assess, Planet } from './science/planets';
import { Collision } from './science/collision';
import { RNG } from '../physics/rng';

export function installPhase3b(ctx: V2Ctx) {
  gwLab(ctx);
  lensingView(ctx);
  hrLab(ctx);
  exoplanets(ctx);
  collisionLab(ctx);
}

// ------------------------------------------------------------------ gravitational waves
function gwLab({ v2 }: V2Ctx) {
  const P = new Panel('v2-gw', 'Gravitational waves: black hole merger', 'right');
  let m1 = 36, m2 = 29;
  const orb = el('canvas', { style: 'width:100%;height:180px;display:block;border-radius:6px;background:#02030a', role: 'img', 'aria-label': 'Two black holes spiralling together' });
  const wave = el('canvas', { class: 'chart', style: 'height:150px', role: 'img', 'aria-label': 'Gravitational-wave strain waveform' });
  const info = el('div', { class: 'note', 'aria-live': 'polite' });
  let anim = 0, ac: AudioContext | null = null;
  const calc = () => waveform(m1, m2, 25, 4096);
  const drawWave = () => {
    const w = calc();
    const step = Math.max(1, Math.floor(w.h.length / 600));
    const xs: number[] = [], ys: number[] = [];
    for (let i = 0; i < w.h.length; i += step) { xs.push(i / 4096 - w.tInspiral); ys.push(w.h[i]); }
    lineChart(wave, [{ x: xs, y: ys, color: '#66e0ff', label: 'strain h (relative)' }], { xLabel: 'time from merger (s)', yLabel: 'h', yMin: -1.1, yMax: 1.1 });
    const Mc = chirpMass(m1, m2);
    info.textContent = `Chirp mass 𝓜 = ${Mc.toFixed(1)} M☉. Heard from 25 Hz, the inspiral lasts ${w.tInspiral.toFixed(2)} s and ends near ${w.fEnd.toFixed(0)} Hz (innermost stable orbit). The final black hole (${w.rd.Mf.toFixed(0)} M☉, spin ${w.rd.af.toFixed(2)}) rings at ≈ ${w.rd.f.toFixed(0)} Hz. GW150914 (36 + 29 M☉) was measured at ≈ 250 Hz ringdown, final spin 0.67.`;
    return w;
  };
  const play = () => {
    const w = drawWave();
    cancelAnimationFrame(anim);
    // visual: two holes on the orbit, separation from Kepler at each f, slowed down 6×
    const slow = 6, t0 = performance.now(), M = m1 + m2;
    const r0 = separationM(25, M);
    const frame = () => {
      const t = ((performance.now() - t0) / 1000) / slow;
      const i = Math.min(w.f.length - 1, Math.floor(t * 4096));
      const { c, W, H } = canvas2d(orb, 180);
      c.fillStyle = '#02030a'; c.fillRect(0, 0, W, H);
      const merged = i >= w.f.length * (w.tInspiral / (w.h.length / 4096)) - 1;
      const sep = merged ? 0 : separationM(w.f[i], M) / r0;
      // phase: accumulate from sample index
      let ph = 0; for (let k = 0; k < i; k += 8) ph += (2 * Math.PI * w.f[k] * 8) / 4096 / 2;
      const R = 70 * sep;
      // ripples
      c.strokeStyle = `rgba(102,224,255,${0.15 + 0.6 * Math.abs(w.h[i])})`;
      for (let k = 1; k < 6; k++) { c.beginPath(); c.arc(W / 2, H / 2, (k * 28 + (t * 400) % 28), 0, 2 * Math.PI); c.stroke(); }
      const bh = (x: number, y: number, m: number) => { c.fillStyle = '#000'; c.strokeStyle = '#ffb45c'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 4 + m / 6, 0, 2 * Math.PI); c.fill(); c.stroke(); };
      if (merged) bh(W / 2, H / 2, w.rd.Mf * 0.9);
      else { bh(W / 2 + R * (m2 / M) * Math.cos(ph), H / 2 + R * (m2 / M) * Math.sin(ph) * 0.6, m1); bh(W / 2 - R * (m1 / M) * Math.cos(ph), H / 2 - R * (m1 / M) * Math.sin(ph) * 0.6, m2); }
      c.fillStyle = '#c8d3ea'; c.font = '12px system-ui';
      c.fillText(`f = ${w.f[i].toFixed(0)} Hz  (shown ${slow}× slower)`, 8, 16);
      if (i < w.f.length - 1) anim = requestAnimationFrame(frame);
    };
    frame();
    // audio: real-time chirp (frequencies are already audible), plus a 6× slowed, 4× pitched version is not used
    try {
      ac = ac ?? new AudioContext();
      const buf = ac.createBuffer(1, w.h.length, 4096 * (ac.sampleRate / 4096 > 1 ? 1 : 1));
      void buf;
      const sr = ac.sampleRate, n = Math.floor((w.h.length / 4096) * sr);
      const b = ac.createBuffer(1, n, sr), d = b.getChannelData(0);
      for (let k = 0; k < n; k++) d[k] = 0.4 * w.h[Math.min(w.h.length - 1, Math.floor((k / sr) * 4096))];
      // replay 3 times so the short chirp is audible
      for (let rep = 0; rep < 3; rep++) { const s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(ac.currentTime + 0.1 + rep * (n / sr + 0.4)); }
    } catch { toast('Audio is not available in this browser.'); }
    v2.track('gw');
  };
  P.body.append(
    tag('REAL', 'Inspiral uses the real leading-order chirp relation.'), ' ', tag('APPROXIMATION', 'Merger and ringdown are a fitted damped sinusoid, not numerical relativity.'),
    slider({ label: 'Black hole 1 (M☉)', min: 5, max: 100, step: 1, value: m1, fmt: (v) => v + ' M☉', onInput: (v) => { m1 = v; drawWave(); } }).root,
    slider({ label: 'Black hole 2 (M☉)', min: 5, max: 100, step: 1, value: m2, fmt: (v) => v + ' M☉', onInput: (v) => { m2 = v; drawWave(); } }).root,
    el('div', { class: 'v2-row' }, button('▶ Merge (with sound)', play, { cls: 'btn primary' }), button('GW150914', () => { m1 = 36; m2 = 29; P.hide(); P.show(); })),
    orb, wave, info,
    block('The physics', 'REAL', el('p', {}, 'As two black holes orbit, they radiate gravitational waves, lose energy and spiral in faster. The frequency rises as f(τ) = (1/π)(5/256τ)^{3/8}(G𝓜/c³)^{−5/8}, where τ is the time left and 𝓜 = (m₁m₂)^{3/5}/(m₁+m₂)^{1/5} is the chirp mass. LIGO measured exactly this “chirp” on 14 September 2015. The sound you hear is the waveform itself: these frequencies are already in the audible range, so it is played at real speed.')),
  );
  const show = P.show.bind(P);
  P.show = () => { show(); setTimeout(drawWave, 0); };
  const hide = P.hide.bind(P);
  P.hide = () => { hide(); cancelAnimationFrame(anim); };
  void fISCO;
  v2.explore({ id: 'gw', icon: '〰', label: () => 'Gravitational waves', group: 'Science views', open: () => P.show() });
  v2.addCommand({ id: 'gw', label: '〰 Gravitational waves: black hole merger chirp', cat: 'panel', keywords: 'ligo chirp merger sound', run: () => P.show() });
}

// ------------------------------------------------------------------ black hole lensing (ray-marched)
const LENS_FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec3 uCam; uniform float uDisk; uniform float uIncl; uniform float uDoppler;
varying vec2 vUv;
float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
vec3 sky(vec3 d){
  // stars + faint grid so the bending is visible
  vec3 q = d*220.0; vec3 f = floor(q); float h = hash(f);
  float star = step(0.9985, h) * smoothstep(0.5, 0.0, length(fract(q)-0.5));
  float lat = asin(clamp(d.y,-1.,1.)), lon = atan(d.z, d.x);
  float grid = smoothstep(0.985, 1.0, cos(lat*18.0)) + smoothstep(0.985, 1.0, cos(lon*18.0));
  return vec3(star) * vec3(1.0,0.95,0.85) + grid * vec3(0.05,0.08,0.16) + vec3(0.004,0.006,0.012);
}
vec3 bb(float t){ // temperature 0..1 -> colour
  return clamp(vec3(1.0, 0.35 + 0.6*t, 0.08 + 0.9*t*t), 0.0, 1.0);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5*uRes)/uRes.y;
  vec3 ro = uCam; vec3 fw = normalize(-ro); vec3 rt = normalize(cross(fw, vec3(0,1,0))); vec3 up = cross(rt, fw);
  vec3 rd = normalize(fw + uv.x*rt*0.9 + uv.y*up*0.9);
  vec3 p = ro, v = rd; float h2 = dot(cross(p,v),cross(p,v));
  vec3 col = vec3(0.0); float alpha = 1.0; bool hit = false;
  for (int i=0;i<420;i++){
    float r = length(p);
    if (r < 1.0) { hit = true; break; }
    if (r > 40.0 && dot(p,v) > 0.0) break;
    float dt = 0.06*clamp(r,0.6,12.0);
    vec3 a = -1.5*h2*p/pow(r,5.0);
    vec3 np = p + v*dt + 0.5*a*dt*dt;
    vec3 a2 = -1.5*h2*np/pow(length(np),5.0);
    v += 0.5*(a+a2)*dt;
    if (uDisk > 0.5 && p.y*np.y <= 0.0) {
      vec3 q = mix(p, np, p.y/(p.y-np.y)); float rr = length(q.xz);
      if (rr > 3.0 && rr < 14.0) {
        float T = pow(rr,-0.75)*pow(1.0-sqrt(3.0/rr),0.25)/0.488;
        // Keplerian orbital velocity beta = sqrt(1/(2(r-1))) (Schwarzschild, r_s units); approximate Doppler beaming
        vec3 vel = normalize(vec3(-q.z, 0.0, q.x)) * sqrt(0.5/(rr-1.0));
        float g = sqrt(1.0 - 1.0/rr); // gravitational redshift
        float dop = 1.0/(1.0 - dot(vel, -normalize(v))) ;
        float boost = mix(1.0, pow(dop*g, 3.0), uDoppler);
        float swirl = 0.75 + 0.25*sin(18.0*log(rr) - atan(q.z,q.x)*3.0 + uTime*sqrt(0.5/pow(rr,3.0))*6.0);
        vec3 c = bb(clamp(T*mix(1.0,dop*g,uDoppler),0.0,1.4)) * T * boost * swirl * 1.6;
        col += alpha * c * 0.9; alpha *= 0.12;
      }
    }
    p = np;
  }
  if (!hit) col += alpha * sky(normalize(v));
  col = col/(1.0+col); col = pow(col, vec3(0.85));
  gl_FragColor = vec4(col, 1.0);
}`;

function lensingView({ v2 }: V2Ctx) {
  const P = new Panel('v2-lens', 'Black hole lensing', 'center');
  const holder = el('div', { style: 'width:100%;aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:#000', role: 'img', 'aria-label': 'Ray-traced black hole with accretion disk; light from behind is bent around it' });
  let renderer: THREE.WebGLRenderer | null = null, mat: THREE.ShaderMaterial | null = null, raf = 0;
  const st = { dist: 22, incl: 8, disk: true, doppler: true, spin: true, az: 0 };
  const start = () => {
    if (renderer) return;
    try { renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); } catch { holder.textContent = 'WebGL is not available for this view.'; return; }
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
    holder.append(renderer.domElement);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    mat = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: LENS_FRAG, uniforms: { uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uDisk: { value: 1 }, uIncl: { value: 0 }, uDoppler: { value: 1 } } });
    const scene = new THREE.Scene(); scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    const cam = new THREE.Camera();
    const t0 = performance.now();
    const loop = () => {
      if (!renderer || !mat) return;
      const W = holder.clientWidth, H = holder.clientHeight;
      renderer.setSize(W, H, false);
      const pr = renderer.getPixelRatio();
      mat.uniforms.uRes.value.set(W * pr, H * pr);
      const t = (performance.now() - t0) / 1000;
      mat.uniforms.uTime.value = t;
      if (st.spin && !document.body.classList.contains('v2-reduced')) st.az += 0.0015;
      const inc = (st.incl * Math.PI) / 180;
      mat.uniforms.uCam.value.set(st.dist * Math.cos(inc) * Math.sin(st.az), st.dist * Math.sin(inc), -st.dist * Math.cos(inc) * Math.cos(st.az));
      mat.uniforms.uDisk.value = st.disk ? 1 : 0; mat.uniforms.uDoppler.value = st.doppler ? 1 : 0;
      renderer.render(scene, cam);
      raf = requestAnimationFrame(loop);
    };
    loop();
  };
  const stop = () => { cancelAnimationFrame(raf); renderer?.dispose(); renderer?.forceContextLoss(); renderer?.domElement.remove(); renderer = null; mat?.dispose(); mat = null; };
  const chk = (label: string, key: 'disk' | 'doppler' | 'spin') => { const i = el('input', { type: 'checkbox' }); i.checked = st[key]; i.addEventListener('change', () => (st[key] = i.checked)); return el('label', { class: 'v2-check' }, i, ' ', label); };
  P.body.append(
    tag('APPROXIMATION', 'Schwarzschild (non-rotating) geodesics; thin-disk colours and Doppler beaming simplified.'), holder,
    el('div', { class: 'grid2' },
      slider({ label: 'Camera distance (r_s)', min: 6, max: 40, step: 0.5, value: st.dist, fmt: (v) => v.toFixed(1), onInput: (v) => (st.dist = v) }).root,
      slider({ label: 'Viewing angle above disk', min: 1, max: 89, step: 1, value: st.incl, fmt: (v) => v + '°', onInput: (v) => (st.incl = v) }).root),
    el('div', { class: 'v2-row' }, chk('Accretion disk', 'disk'), chk('Doppler beaming + gravitational redshift', 'doppler'), chk('Orbit the camera', 'spin')),
    block('What you are seeing', 'MODEL', el('p', {}, `Every pixel follows a light ray backwards, bending it with the exact Schwarzschild orbit equation (u'' + u = 3/2 r_s u²). Rays with impact parameter below ${CRITICAL_B.toFixed(3)} r_s fall in, creating the shadow (about 2.6× the horizon radius). The far side of the disk appears above and below the hole because its light is bent over the top. One side is brighter because the gas moves towards you (Doppler beaming). The Event Horizon Telescope images of M87* and Sgr A* show this shadow and bright ring. Simplifications: no black-hole spin (Kerr), no time delays or polarisation, and a toy disk temperature/colour model.`)),
  );
  const show = P.show.bind(P), hide = P.hide.bind(P);
  P.show = () => { show(); setTimeout(start, 0); v2.track('lensing'); };
  P.hide = () => { hide(); stop(); };
  v2.explore({ id: 'lens', icon: '🕳', label: () => 'Black hole lensing', group: 'Science views', open: () => P.show() });
  v2.addCommand({ id: 'lens', label: '🕳 Black hole lensing (ray-marched accretion disk)', cat: 'panel', keywords: 'schwarzschild shadow event horizon interstellar', run: () => P.show() });
}

// ------------------------------------------------------------------ stellar evolution lab
function hrLab({ v2 }: V2Ctx) {
  const P = new Panel('v2-hr', 'Stellar evolution lab', 'right');
  const cv = el('canvas', { style: 'width:100%;height:300px;display:block;border-radius:6px;background:#05070f;cursor:crosshair', role: 'img', 'aria-label': 'Hertzsprung–Russell diagram: luminosity against temperature. Click a star to inspect it.' });
  const info = el('div', { 'aria-live': 'polite' });
  let age = 4.6, stars: HRStar[] = [];
  const pop = () => { const r = new RNG('hr-' + v2.app.params.seed); stars = Array.from({ length: 1800 }, () => ({ M: sampleIMF(r, 0.1, 60), b: r.next() * 13 })).map((s) => hrState(s.M, Math.max(0, age - (13 - s.b) * (age / 13)))); };
  // axes: T from 40000 (left) to 2000 (right), log; L 1e-5 to 1e6 log
  const X = (T: number, W: number) => 40 + ((Math.log10(40000) - Math.log10(T)) / (Math.log10(40000) - Math.log10(2000))) * (W - 50);
  const Y = (L: number, H: number) => 10 + ((6 - Math.log10(L)) / 11) * (H - 40);
  const draw = () => {
    const { c, W, H } = canvas2d(cv, 300);
    c.fillStyle = '#05070f'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#8fa0c0'; c.font = '10px system-ui';
    for (const T of [30000, 10000, 6000, 3000]) c.fillText(T + ' K', X(T, W) - 14, H - 14);
    for (let e = -4; e <= 6; e += 2) c.fillText(`10${e < 0 ? '⁻' : ''}${String(Math.abs(e)).split('').map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]).join('')} L☉`, 2, Y(10 ** e, H) + 3);
    c.fillText('← hotter      temperature      cooler →', W / 2 - 90, H - 2);
    for (const s of stars) {
      if (s.phase === 'ns' || s.phase === 'bh' || s.L <= 0) continue;
      const [r, g, b] = bbColor(s.T);
      c.fillStyle = `rgb(${r},${g},${b})`;
      const rad = Math.max(1, Math.min(5, 1 + Math.log10(Math.max(1, s.R)) * 1.4));
      c.beginPath(); c.arc(X(s.T, W), Y(s.L, H), rad, 0, 2 * Math.PI); c.fill();
    }
    const sun = hrState(1, Math.min(age, 4.6));
    c.strokeStyle = '#fff'; c.beginPath(); c.arc(X(sun.T, W), Y(sun.L, H), 6, 0, 2 * Math.PI); c.stroke();
    c.fillStyle = '#fff'; c.fillText('Sun', X(sun.T, W) + 8, Y(sun.L, H) - 6);
    const dead = stars.filter((s) => s.phase === 'ns' || s.phase === 'bh').length, wd = stars.filter((s) => s.phase === 'wd').length;
    c.fillStyle = '#c8d3ea'; c.fillText(`Population age ${age.toFixed(1)} Gyr · ${wd} white dwarfs · ${dead} neutron stars / black holes (not plotted)`, 44, 20);
  };
  const inspect = (M: number) => {
    const f = fate(M), stages = lifecycle(M), t = msLifetime(M);
    const ms = hrState(M, 0);
    info.innerHTML = '';
    info.append(
      el('h3', { style: 'margin:6px 0' }, `${M.toFixed(2)} M☉ star · class ${spectralClass(ms.T)} · ${ms.T.toFixed(0)} K · ${ms.L < 0.01 ? ms.L.toExponential(1) : ms.L.toFixed(2)} L☉`),
      el('p', {}, `Main-sequence lifetime ≈ ${t > 1000 ? (t / 1000).toFixed(1) + ' trillion' : t >= 1 ? t.toFixed(1) + ' billion' : (t * 1000).toFixed(0) + ' million'} years. ${f.death}`),
      el('ol', {}, ...stages.map((s) => el('li', {}, `${s.name}${Number.isFinite(s.Gyr) && s.Gyr > 0 ? ` (~${s.Gyr >= 1 ? s.Gyr.toFixed(1) + ' Gyr' : (s.Gyr * 1000).toFixed(1) + ' Myr'})` : ''}`))),
      M >= 8 ? el('p', {}, '💥 Supernova remnant: an expanding shell of debris (like the Crab Nebula, from the supernova of 1054) seeds space with oxygen, silicon and iron, the raw material for planets and life.') : M >= 0.5 ? el('p', {}, '🌫 Planetary nebula: the outer layers drift away as a glowing shell (like the Ring Nebula), returning carbon and nitrogen to space.') : '',
    );
    v2.track('star');
  };
  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect(), W = r.width, H = 300;
    let best: HRStar | null = null, bd = 12;
    for (const s of stars) { if (s.L <= 0) continue; const d = Math.hypot(X(s.T, W) - (e.clientX - r.left), Y(s.L, H) - (e.clientY - r.top)); if (d < bd) { bd = d; best = s; } }
    if (best) inspect(best.M);
  });
  const massSlider = slider({ label: 'Or pick a mass (M☉)', min: -1.1, max: 1.9, step: 0.01, value: 0, fmt: (v) => (10 ** v).toFixed(2) + ' M☉', onInput: (v) => inspect(10 ** v) });
  P.body.append(
    tag('MODEL', 'Textbook scaling relations for single stars of solar metallicity.'), cv,
    slider({ label: 'Age of the star cluster', min: 0.01, max: 13, step: 0.01, value: age, fmt: (v) => v.toFixed(2) + ' Gyr', onInput: (v) => { age = v; pop(); draw(); } }).root,
    massSlider.root, info,
    block('How it works', 'APPROXIMATION', el('p', {}, 'Stars are drawn from the Salpeter mass function with ages spread over the cluster\'s history. Main-sequence luminosity follows L ∝ M^(2.3–4), lifetime ≈ 10 Gyr × M/L; the giant branch and white-dwarf cooling (L ∝ t^−1.4) are schematic. Mass thresholds for white dwarfs, neutron stars and black holes are approximate: real outcomes depend on mass loss, rotation, metallicity and binary companions.')),
  );
  const show = P.show.bind(P);
  P.show = () => { show(); setTimeout(() => { pop(); draw(); inspect(1); }, 0); };
  v2.explore({ id: 'hr', icon: '⭐', label: () => 'Stellar evolution lab', group: 'Science views', open: () => P.show() });
  v2.addCommand({ id: 'hr', label: '⭐ Stellar evolution: HR diagram, lifecycles, supernovae', cat: 'panel', keywords: 'star hertzsprung russell white dwarf neutron supernova', run: () => P.show() });
}

// ------------------------------------------------------------------ exoplanet / habitable zone explorer
function exoplanets({ v2 }: V2Ctx) {
  const P = new Panel('v2-exo', 'Habitable zone & exoplanets', 'right');
  let M = 1, seed = 1;
  const cv = el('canvas', { style: 'width:100%;height:220px;display:block;border-radius:6px;background:#03050c', role: 'img', 'aria-label': 'Planetary system with the habitable zone shaded green' });
  const list = el('ul', { class: 'v2-list' });
  const head = el('div', { 'aria-live': 'polite' });
  let planets: Planet[] = [];
  const draw = () => {
    const star = mainSequenceStar(M), hz = habitableZone(star.L, star.T);
    const { c, W, H } = canvas2d(cv, 220);
    c.fillStyle = '#03050c'; c.fillRect(0, 0, W, H);
    const lo = Math.log10(0.01), hi = Math.log10(40);
    const X = (a: number) => 30 + ((Math.log10(a) - lo) / (hi - lo)) * (W - 40);
    c.fillStyle = 'rgba(80,200,120,0.12)'; c.fillRect(X(hz.optIn), 20, X(hz.optOut) - X(hz.optIn), H - 50);
    c.fillStyle = 'rgba(80,200,120,0.28)'; c.fillRect(X(hz.consIn), 20, X(hz.consOut) - X(hz.consIn), H - 50);
    const [r, g, b] = bbColor(star.T);
    c.fillStyle = `rgb(${r},${g},${b})`; c.beginPath(); c.arc(14, H / 2 - 10, 10, 0, 2 * Math.PI); c.fill();
    c.fillStyle = '#8fa0c0'; c.font = '10px system-ui';
    for (const a of [0.01, 0.1, 1, 10]) c.fillText(a + ' AU', X(a) - 10, H - 12);
    c.fillText('habitable zone (dark = conservative)', X(hz.consIn), 14);
    planets.forEach((p, i) => {
      const col = p.verdict === 'potentially habitable' ? '#6dff9e' : p.verdict === 'marginal' ? '#ffd166' : p.M > 50 ? '#e3a86a' : '#8b98bb';
      c.fillStyle = col; c.beginPath(); c.arc(X(p.a), H / 2 - 10, Math.max(2, Math.min(12, 2 + 2.2 * p.R)), 0, 2 * Math.PI); c.fill();
      c.fillStyle = '#c8d3ea'; c.fillText(String(i + 1), X(p.a) - 3, H / 2 + 14 + (i % 2) * 10);
    });
    // Earth reference for Sun-like stars
    head.innerHTML = '';
    head.append(el('p', {}, `Star: ${M.toFixed(2)} M☉, class ${spectralClass(star.T)}, ${star.T.toFixed(0)} K, ${star.L < 0.01 ? star.L.toExponential(1) : star.L.toFixed(2)} L☉, lives ${star.lifetimeGyr > 100 ? '>100' : star.lifetimeGyr.toFixed(1)} Gyr. Conservative habitable zone ${hz.consIn.toFixed(2)}–${hz.consOut.toFixed(2)} AU.`));
    list.innerHTML = '';
    planets.forEach((p, i) => list.append(el('li', {},
      el('span', {}, el('b', {}, `${i + 1}. `), `${p.a.toFixed(2)} AU · ${p.M < 10 ? p.M.toFixed(2) : p.M.toFixed(0)} M⊕ · ${p.R.toFixed(1)} R⊕ · T_eq ${p.Teq.toFixed(0)} K · ${p.zone}`, el('br'), el('small', { class: 'v2-muted' }, p.reasons.join(' '))),
      el('b', { style: `color:${p.verdict === 'potentially habitable' ? '#6dff9e' : p.verdict === 'marginal' ? '#ffd166' : '#ff8a8a'}` }, p.verdict))));
  };
  const gen = () => { planets = generateSystem(mainSequenceStar(M), `${v2.app.params.seed}-${M.toFixed(2)}-${seed}`); draw(); };
  const earth = () => { M = 1; planets = [assess(mainSequenceStar(1), 0.387, 0.055), assess(mainSequenceStar(1), 0.723, 0.815), assess(mainSequenceStar(1), 1, 1), assess(mainSequenceStar(1), 1.524, 0.107), assess(mainSequenceStar(1), 5.2, 317.8)]; draw(); };
  const ms = slider({ label: 'Star mass', min: 0.1, max: 3, step: 0.01, value: M, fmt: (v) => v.toFixed(2) + ' M☉', onInput: (v) => { M = v; gen(); } });
  P.body.append(
    tag('REAL', 'Habitable-zone boundaries: Kopparapu et al. (2014) fits.'), ' ', tag('MODEL', 'Planets are randomly generated; rules are necessary, not sufficient, for life.'),
    ms.root, el('div', { class: 'v2-row' }, button('🎲 New system', () => { seed++; gen(); }, { cls: 'btn primary' }), button('☀ Our Solar System (inner + Jupiter)', earth)),
    head, cv, list,
    block('The rules', 'MODEL', el('ul', {},
      el('li', {}, 'Liquid water possible: inside the habitable zone (runaway-greenhouse to maximum-greenhouse limits; optimistic zone = Venus/early-Mars limits).'),
      el('li', {}, 'Rocky: radius < 1.6 R⊕ (Rogers 2015); radius from mass via Chen & Kipping (2017).'),
      el('li', {}, 'Holds an atmosphere: mass ≥ 0.1 M⊕ (rough).'),
      el('li', {}, 'Time for life: star lives ≥ 1 billion years.'),
      el('li', {}, 'Warnings: red dwarfs bring tidal locking and flares.'),
      el('li', {}, '“Potentially habitable” means surface water is possible, not that anything lives there. We know of exactly one inhabited planet.'))),
  );
  const show = P.show.bind(P);
  P.show = () => { show(); setTimeout(gen, 0); v2.track('exo'); };
  v2.explore({ id: 'exo', icon: '🪐', label: () => 'Habitable zone & exoplanets', group: 'Science views', open: () => P.show() });
  v2.addCommand({ id: 'exo', label: '🪐 Habitable zone & exoplanet explorer', cat: 'panel', keywords: 'planet goldilocks life water', run: () => P.show() });
}

// ------------------------------------------------------------------ galaxy collision lab
function collisionLab({ v2 }: V2Ctx) {
  const P = new Panel('v2-collide', 'Galaxy collision lab', 'center');
  const cv = el('canvas', { style: 'width:100%;aspect-ratio:16/10;display:block;border-radius:8px;background:#000', role: 'img', 'aria-label': 'Two disk galaxies colliding, forming tidal tails' });
  const status = el('div', { class: 'note', 'aria-live': 'polite' });
  const o = { massRatio: 1, inclinationDeg: 30, pericenter: 1.2, retrograde: false, view: 25 };
  let sim: Collision | null = null, raf = 0, running = false;
  const reset = () => { sim = new Collision({ ...o, nPerDisk: v2.app.testMode ? 400 : 3000, seed: 'collide-' + v2.app.params.seed }); drawFrame(); };
  const drawFrame = () => {
    if (!sim) return;
    const W = (cv.width = cv.clientWidth * Math.min(2, devicePixelRatio) || 800), H = (cv.height = (W * 10) / 16);
    const c = cv.getContext('2d')!;
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    const cx = (sim.cores[0][0] * sim.cores[0][6] + sim.cores[1][0] * sim.cores[1][6]) / (sim.cores[0][6] + sim.cores[1][6]);
    const cy = (sim.cores[0][1] * sim.cores[0][6] + sim.cores[1][1] * sim.cores[1][6]) / (sim.cores[0][6] + sim.cores[1][6]);
    const sc = W / 16, tilt = (o.view * Math.PI) / 180;
    const proj = (x: number, y: number, z: number) => [W / 2 + (x - cx) * sc, H / 2 + ((y - cy) * Math.cos(tilt) - z * Math.sin(tilt)) * sc];
    for (let i = 0; i < sim.n; i++) {
      const p = 6 * i, [X, Y] = proj(sim.s[p], sim.s[p + 1], sim.s[p + 2]);
      c.fillStyle = sim.owner[i] ? 'rgba(255,170,90,0.55)' : 'rgba(110,200,255,0.55)';
      c.fillRect(X, Y, 1.6, 1.6);
    }
    for (const k of sim.cores) { const [X, Y] = proj(k[0], k[1], k[2]); const g = c.createRadialGradient(X, Y, 0, X, Y, 14); g.addColorStop(0, 'rgba(255,255,230,0.9)'); g.addColorStop(1, 'rgba(255,255,230,0)'); c.fillStyle = g; c.fillRect(X - 14, Y - 14, 28, 28); }
    c.globalCompositeOperation = 'source-over';
    status.textContent = `t = ${(sim.t * 0.47).toFixed(2)} × 10⁸ yr (scaled to a Milky-Way-size disk) · stars in tidal tails/bridges: ${(sim.tidalFraction() * 100).toFixed(0)}%`;
  };
  const loop = () => { if (!running || !sim) return; for (let k = 0; k < 4; k++) sim.step(0.01); drawFrame(); raf = requestAnimationFrame(loop); };
  const play = () => { if (!sim) reset(); running = !running; if (running) loop(); v2.track('collide'); };
  const chk = el('input', { type: 'checkbox' });
  chk.addEventListener('change', () => { o.retrograde = chk.checked; reset(); });
  P.body.append(
    tag('APPROXIMATION', 'Restricted N-body (Toomre & Toomre 1972): stars are test particles around two point-mass cores.'), cv, status,
    el('div', { class: 'grid2' },
      slider({ label: 'Mass ratio (orange / blue)', min: 0.1, max: 1, step: 0.05, value: o.massRatio, fmt: (v) => v.toFixed(2), onInput: (v) => { o.massRatio = v; reset(); } }).root,
      slider({ label: 'Impact angle (tilt of orange disk)', min: 0, max: 180, step: 5, value: o.inclinationDeg, fmt: (v) => v + '°', onInput: (v) => { o.inclinationDeg = v; reset(); } }).root,
      slider({ label: 'Closest approach (disk radii)', min: 0.5, max: 4, step: 0.1, value: o.pericenter, fmt: (v) => v.toFixed(1), onInput: (v) => { o.pericenter = v; reset(); } }).root,
      slider({ label: 'View tilt', min: 0, max: 90, step: 1, value: o.view, fmt: (v) => v + '°', onInput: (v) => { o.view = v; drawFrame(); } }).root),
    el('div', { class: 'v2-row' }, button('▶ / ❚❚ Run', play, { cls: 'btn primary' }), button('↺ Reset', () => { running = false; reset(); }), el('label', { class: 'v2-check' }, chk, ' Orange disk spins backwards (retrograde)'), button('Antennae-like', () => { o.massRatio = 1; o.inclinationDeg = 60; o.pericenter = 1; running = false; reset(); })),
    block('What to notice', 'MODEL', el('p', {}, 'Long tidal tails form when a disk spins the same way as the encounter (prograde): stars on the far side are flung out. Retrograde disks barely react. Unequal masses give one-sided tails and bridges. Real collisions also have dark-matter halos that cause dynamical friction (so the galaxies merge within ~1 billion years), gas that collides and forms new stars, and self-gravity of the stars, none of which are in this toy. In ~4.5 billion years the Milky Way and Andromeda will collide.')),
  );
  const show = P.show.bind(P), hide = P.hide.bind(P);
  P.show = () => { show(); setTimeout(reset, 0); };
  P.hide = () => { hide(); running = false; cancelAnimationFrame(raf); };
  v2.explore({ id: 'collide', icon: '🌀', label: () => 'Galaxy collision lab', group: 'Science views', open: () => P.show() });
  v2.addCommand({ id: 'collide', label: '🌀 Galaxy collision lab (tidal tails)', cat: 'panel', keywords: 'merger antennae andromeda toomre', run: () => P.show() });
}
