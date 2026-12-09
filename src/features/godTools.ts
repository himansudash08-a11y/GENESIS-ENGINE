import * as THREE from 'three';
import { App } from '../app';
import { Panel, el, button, slider, approx, toast, sci } from '../ui/ui';
import { particleMass } from '../physics/halos';

export function godTools(app: App) {
  const P = new Panel('god', 'God Tools', 'right');
  let bhMass = 3e15; // Msun/h
  let placing = false;
  const status = el('div', { class: 'note', 'aria-live': 'polite' });
  const deLabel = el('div', { class: 'note' });

  const sM = slider({ label: 'Black hole mass (M☉/h)', min: 14, max: 16.5, step: 0.1, value: Math.log10(bhMass), fmt: (v) => sci(10 ** v, 1), onInput: (v) => (bhMass = 10 ** v) });
  const placeBtn = button('🕳 Place black hole (click in view)', () => { placing = !placing; placeBtn.setAttribute('aria-pressed', String(placing)); status.textContent = placing ? 'Click anywhere in the 3D view to drop it (B drops it at the orbit centre).' : ''; }, { cls: 'btn' });

  function massInParticles() {
    const mp = particleMass(app.params.dm === 'mond' ? app.params.Ob : app.params.Om, app.params.nPart ** 3);
    return bhMass / mp;
  }
  function drop(x: number, y: number, z: number) {
    app.send({ type: 'blackHole', x, y, z, mass: massInParticles() });
    toast(`Black hole of ${sci(bhMass, 1)} M☉/h dropped (${massInParticles().toFixed(0)} particle masses). Press Play to watch it feed.`);
    app.emit('godEvent', 'blackhole');
  }
  const dropAtTarget = () => { const [x, y, z] = app.view.targetCode(); drop(x, y, z); };

  app.emitPick = (e: PointerEvent) => {
    if (!placing) return false;
    const r = app.view.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, app.view.camera);
    const n = new THREE.Vector3();
    app.view.camera.getWorldDirection(n);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, app.view.controls.target);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, hit)) return true;
    const f = (u: number) => { const v = u / 100 + 0.5; return v - Math.floor(v); };
    drop(f(hit.x), f(hit.y), f(hit.z));
    placing = false; placeBtn.setAttribute('aria-pressed', 'false'); status.textContent = '';
    return true;
  };

  const inject = (amt: number) => {
    app.send({ type: 'darkEnergy', amount: amt });
    setTimeout(() => (deLabel.textContent = `Injected dark energy: ΔΩΛ = ${app.state.deltaOL.toFixed(2)}`), 200);
    toast(amt > 0 ? 'Dark energy injected: expansion accelerates and new structure stops growing.' : 'Dark energy removed.');
    app.emit('godEvent', 'darkenergy');
  };
  const collide = () => { app.send({ type: 'collide' }); app.setPlaying(true); app.emit('godEvent', 'collide'); };

  P.body.append(
    el('h3', {}, 'Drop a black hole'), sM.root, el('div', { class: 'row' }, placeBtn, button('Drop at centre (B)', dropAtTarget)), status,
    approx('A single point mass on the force mesh: its gravity is smoothed over ~1.5 Mpc/h, so it behaves like a compact dark clump, not a relativistic black hole (no horizon, no accretion physics). Real supermassive black holes reach ~10¹⁰ M☉; the masses here are exaggerated so the effect is visible.'),
    el('h3', {}, 'Inject dark energy'),
    el('div', { class: 'row' }, button('+ ΔΩΛ = 0.5 (J)', () => inject(0.5), { cls: 'btn danger' }), button('+ ΔΩΛ = 3', () => inject(3), { cls: 'btn danger' }), button('Remove all', () => inject(-app.state.deltaOL))),
    deLabel,
    approx('Adds a constant to H²/H₀² from this moment, keeping curvature fixed. It is instantaneous, which no real field could do.'),
    el('h3', {}, 'Collide two clusters'),
    el('div', { class: 'row' }, button('💥 Launch the two biggest halos at each other (K)', collide, { cls: 'btn primary' })),
    approx('Adds ~1000 km/s towards each other to every particle of the two most massive halos (closing speed ~2000 km/s, like observed cluster mergers). Collisionless dark matter only: no gas shocks, so there is no X-ray "bullet".'),
  );
  Object.assign(app.shortcuts, { b: dropAtTarget, j: () => inject(0.5), k: collide });
  return P;
}
