import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const BOX = 100; // render units = Mpc/h

const vert = /* glsl */ `
attribute float dens;
uniform float uSize;
uniform float uPixelRatio;
uniform float uStar;
uniform float uPalette; // v2: 0 = classic (default), 1 = viridis, 2 = cividis, 3 = mono
varying vec3 vColor;
varying float vAlpha;
vec3 ramp(float t){
  // deep blue -> violet -> magenta -> orange -> white
  vec3 c0 = vec3(0.10,0.16,0.55), c1 = vec3(0.45,0.20,0.85), c2 = vec3(0.95,0.30,0.60), c3 = vec3(1.0,0.62,0.25), c4 = vec3(1.0,0.97,0.88);
  t = clamp(t,0.0,1.0)*4.0;
  if (t<1.0) return mix(c0,c1,t);
  if (t<2.0) return mix(c1,c2,t-1.0);
  if (t<3.0) return mix(c2,c3,t-2.0);
  return mix(c3,c4,t-3.0);
}
// v2 colour-blind-safe palettes: viridis (published polynomial fit), cividis (5-sample interpolation)
vec3 viridis(float t){
  const vec3 c0=vec3(0.2777,0.0054,0.3341),c1=vec3(0.1051,1.4046,1.3846),c2=vec3(-0.3309,0.2148,0.0951),c3=vec3(-4.6342,-5.7991,-19.3324),c4=vec3(6.2283,14.1799,56.6906),c5=vec3(4.7764,-13.7451,-65.3530),c6=vec3(-5.4355,4.6459,26.3124);
  return c0+t*(c1+t*(c2+t*(c3+t*(c4+t*(c5+t*c6)))));
}
vec3 cividis(float t){ // piecewise-linear through 5 samples of matplotlib cividis
  vec3 a0=vec3(0.000,0.133,0.306), a1=vec3(0.231,0.286,0.424), a2=vec3(0.486,0.482,0.471), a3=vec3(0.737,0.686,0.435), a4=vec3(0.996,0.910,0.220);
  t = clamp(t,0.0,1.0)*4.0;
  if (t<1.0) return mix(a0,a1,t); if (t<2.0) return mix(a1,a2,t-1.0); if (t<3.0) return mix(a2,a3,t-2.0); return mix(a3,a4,t-3.0);
}
vec3 paletteColor(float t){
  if (uPalette < 0.5) return ramp(t);
  if (uPalette < 1.5) return viridis(t);
  if (uPalette < 2.5) return cividis(t);
  return vec3(0.25 + 0.75 * t);
}
void main(){
  vec3 p = (position - 0.5) * ${BOX.toFixed(1)};
  vec4 mv = modelViewMatrix * vec4(p,1.0);
  gl_Position = projectionMatrix * mv;
  float ld = log(max(1.0 + dens, 0.05)) / log(10.0); // log10(1+δ)
  float t = clamp((ld + 0.6) / 2.6, 0.0, 1.0);
  // "starlight": the hottest colours only appear if stars can ignite (fine-tuning mission)
  float tt = mix(min(t, 0.45), t, uStar);
  vColor = paletteColor(tt);
  vAlpha = 0.18 + 0.82 * t;
  float s = uSize * (0.7 + 1.1 * t * t);
  gl_PointSize = clamp(s * uPixelRatio * (120.0 / -mv.z), 1.0, 10.0 * uPixelRatio);
}`;

const frag = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
uniform float uBright;
void main(){
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d,d)*4.0;
  if (r2 > 1.0) discard;
  float g = exp(-r2*3.0);
  gl_FragColor = vec4(vColor * g * vAlpha * uBright, 1.0);
}`;

let dotTex: THREE.Texture | null = null;
function dot(): THREE.Texture {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

export class Universe3D {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  points: THREE.Points | null = null;
  material: THREE.ShaderMaterial;
  private bodyGroup = new THREE.Group();
  private haloGroup = new THREE.Group();
  private civGroup = new THREE.Group();
  private selRing: THREE.Mesh;
  private keys = new Set<string>();
  flyMode = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x02030a, 1);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 2000);
    this.camera.position.set(95, 70, 120);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.25;
    this.material = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: { uSize: { value: 1.6 }, uPixelRatio: { value: this.renderer.getPixelRatio() }, uStar: { value: 1 }, uBright: { value: 0.75 }, uPalette: { value: 0 } },
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    });
    const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(BOX, BOX, BOX)), new THREE.LineBasicMaterial({ color: 0x223355, transparent: true, opacity: 0.5 }));
    this.scene.add(box, this.bodyGroup, this.haloGroup, this.civGroup);
    this.selRing = new THREE.Mesh(new THREE.RingGeometry(1, 1.15, 48), new THREE.MeshBasicMaterial({ color: 0x66e0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
    this.selRing.visible = false;
    this.scene.add(this.selRing);
    window.addEventListener('keydown', (e) => { if (!(e.target instanceof HTMLInputElement)) this.keys.add(e.key.toLowerCase()); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setParticles(pos: Float32Array, dens: Float32Array) {
    const n = dens.length;
    if (!this.points || (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).count !== n) {
      if (this.points) { this.scene.remove(this.points); this.points.geometry.dispose(); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('dens', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), BOX);
      this.points = new THREE.Points(g, this.material);
      this.points.frustumCulled = false;
      this.scene.add(this.points);
    }
    const pa = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const da = this.points.geometry.getAttribute('dens') as THREE.BufferAttribute;
    (pa.array as Float32Array).set(pos); pa.needsUpdate = true;
    (da.array as Float32Array).set(dens); da.needsUpdate = true;
  }

  static toWorld(x: number, y: number, z: number) { return new THREE.Vector3((x - 0.5) * BOX, (y - 0.5) * BOX, (z - 0.5) * BOX); }

  setBodies(bodies: number[][]) {
    while (this.bodyGroup.children.length < bodies.length) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.6, 48), new THREE.MeshBasicMaterial({ color: 0xffaa55, side: THREE.DoubleSide, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending }));
      ring.rotation.x = Math.PI / 2.4;
      g.add(core, ring);
      this.bodyGroup.add(g);
    }
    this.bodyGroup.children.forEach((c, i) => {
      const b = bodies[i];
      c.visible = !!b;
      if (b) c.position.copy(Universe3D.toWorld(b[0], b[1], b[2]));
    });
  }

  setHaloMarkers(list: { cx: number; cy: number; cz: number; rms: number }[]) {
    this.haloGroup.clear();
    if (!list.length) return;
    const pos = new Float32Array(list.length * 3);
    list.forEach((h, i) => { const v = Universe3D.toWorld(h.cx, h.cy, h.cz); pos[3 * i] = v.x; pos[3 * i + 1] = v.y; pos[3 * i + 2] = v.z; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: 0x66e0ff, size: 6, map: dot(), sizeAttenuation: false, transparent: true, opacity: 0.45, depthWrite: false });
    this.haloGroup.add(new THREE.Points(g, m));
  }

  setCivs(list: { x: number; y: number; z: number; age: number }[]) {
    this.civGroup.clear();
    if (!list.length) return;
    const pos = new Float32Array(list.length * 3), col = new Float32Array(list.length * 3);
    list.forEach((c, i) => {
      const v = Universe3D.toWorld(c.x, c.y, c.z);
      pos.set([v.x, v.y, v.z], 3 * i);
      col.set([0.15 + 0.35 * c.age, 1, 0.35], 3 * i);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.civGroup.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 11, map: dot(), sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, depthTest: false })));
  }

  select(h: { cx: number; cy: number; cz: number; rmax: number } | null) {
    this.selRing.visible = !!h;
    if (h) {
      this.selRing.position.copy(Universe3D.toWorld(h.cx, h.cy, h.cz));
      const s = Math.max(1.5, h.rmax * BOX * 1.3);
      this.selRing.scale.set(s, s, s);
    }
  }

  /** Screen-space pick: returns index of nearest item within 24px. */
  pick(clientX: number, clientY: number, items: { cx: number; cy: number; cz: number }[]): number {
    const r = this.canvas.getBoundingClientRect();
    let best = -1, bd = 24 * 24;
    const v = new THREE.Vector3();
    items.forEach((h, i) => {
      v.copy(Universe3D.toWorld(h.cx, h.cy, h.cz)).project(this.camera);
      if (v.z > 1) return;
      const sx = ((v.x + 1) / 2) * r.width + r.left, sy = ((1 - v.y) / 2) * r.height + r.top;
      const d = (sx - clientX) ** 2 + (sy - clientY) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  /** Point in front of the camera at the orbit target, in code units [0,1). */
  targetCode(): [number, number, number] {
    const t = this.controls.target;
    const f = (u: number) => { const x = u / BOX + 0.5; return x - Math.floor(x); };
    return [f(t.x), f(t.y), f(t.z)];
  }

  focus(x: number, y: number, z: number) {
    const p = Universe3D.toWorld(x, y, z);
    const off = this.camera.position.clone().sub(this.controls.target).setLength(40);
    this.controls.target.copy(p);
    this.camera.position.copy(p).add(off);
  }

  frame(dt: number) {
    if (this.keys.size) {
      const sp = (this.keys.has('shift') ? 60 : 25) * dt;
      const fwd = new THREE.Vector3();
      this.camera.getWorldDirection(fwd);
      const right = new THREE.Vector3().crossVectors(fwd, this.camera.up).normalize();
      const mv = new THREE.Vector3();
      if (this.keys.has('w')) mv.add(fwd);
      if (this.keys.has('s') && !this.keys.has('control')) mv.sub(fwd);
      if (this.keys.has('a')) mv.sub(right);
      if (this.keys.has('d')) mv.add(right);
      if (this.keys.has('q')) mv.y -= 1;
      if (this.keys.has('e')) mv.y += 1;
      if (mv.lengthSq() > 0) {
        mv.normalize().multiplyScalar(sp);
        this.camera.position.add(mv);
        this.controls.target.add(mv);
        this.controls.autoRotate = false;
      }
    }
    this.selRing.lookAt(this.camera.position);
    this.bodyGroup.children.forEach((g) => (g.children[1].rotation.z += dt * 2));
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  screenshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL('image/png');
  }
}
