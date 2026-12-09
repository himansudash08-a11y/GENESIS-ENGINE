import { Universe3D } from './render/scene';
import { SimParams, paramsFromHash, paramsToHash } from './physics/params';
import { timeOfA, hubbleTimeGyr } from './physics/cosmology';
import type { FromWorker, ToWorker, HaloInfo } from './protocol';
import { toast } from './ui/ui';

export interface SimState { a: number; sigma: number; steps: number; bodies: number[][]; E: number; deltaOL: number; tGyr: number; Ok: number }

type Listener<T> = (v: T) => void;

/** Central app state + worker bridge. Feature modules subscribe to events. */
export class App {
  view: Universe3D;
  worker!: Worker;
  params: SimParams;
  playing = false;
  dlna = 0.02;
  aMax = 3;
  state: SimState = { a: 0.02, sigma: 0, steps: 0, bodies: [], E: 1, deltaOL: 0, tGyr: 0, Ok: 0 };
  halos: HaloInfo[] = [];
  selected: HaloInfo | null = null;
  stepMs = 0;
  /** v2: automated-check mode (?test=1) */
  testMode = false;
  /** v2: last IC-building progress message (for the loading screen) */
  lastProgress: { stage: string; frac: number; n: number } | null = null;
  private pending = false;
  private listeners: Record<string, Listener<any>[]> = {};
  /** history of (a, sigma) for audio/graphs */
  growth: { a: number; sigma: number }[] = [];
  /** keyboard shortcuts (lower-case key -> action); features add to this */
  shortcuts: Record<string, () => void> = {};
  /** optional canvas click interceptor (god tools); return true if handled */
  emitPick?: (e: PointerEvent) => boolean;
  addTool(b: HTMLElement) { document.getElementById('tools')!.append(b); }

  constructor(canvas: HTMLCanvasElement) {
    this.view = new Universe3D(canvas);
    this.params = paramsFromHash(location.hash);
    // v2: ?test=1 — tiny universe (17³ ≈ 4.9k particles, 16³ mesh) for automated checks. Query string, so the # seed format is untouched.
    this.testMode = new URLSearchParams(location.search).get('test') === '1';
    if (this.testMode) Object.assign(this.params, { nPart: 17, grid: 16 });
    this.spawnWorker();
  }

  on<T = any>(ev: string, fn: Listener<T>) { (this.listeners[ev] ??= []).push(fn); }
  /** v2: unsubscribe */
  off(ev: string, fn: Listener<any>) { const l = this.listeners[ev]; if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } }
  emit(ev: string, v?: any) { for (const f of this.listeners[ev] ?? []) f(v); }

  private spawnWorker() {
    this.worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<FromWorker>) => this.onMsg(e.data);
    this.worker.onerror = (e) => this.emit('workerError', e); // v2: friendly error overlay listens
  }

  send(m: ToWorker, t: Transferable[] = []) { this.worker.postMessage(m, t); }

  private onMsg(m: FromWorker) {
    switch (m.type) {
      case 'ready':
        this.emit('ready', m);
        break;
      case 'timing':
        this.stepMs = m.ms;
        break;
      case 'state': {
        this.view.setParticles(m.pos, m.dens);
        this.view.setBodies(m.bodies);
        const tGyr = timeOfA(m.a, { H0: this.params.H0, Om: this.params.dm === 'mond' ? this.params.Ob : this.params.Om, OL: this.params.OL + m.deltaOL, Ok: m.Ok }, 400) * hubbleTimeGyr(this.params.H0);
        this.state = { a: m.a, sigma: m.sigma, steps: m.steps, bodies: m.bodies, E: m.E, deltaOL: m.deltaOL, tGyr, Ok: m.Ok };
        this.growth.push({ a: m.a, sigma: m.sigma });
        this.send({ type: 'return', pos: m.pos, dens: m.dens }, [m.pos.buffer, m.dens.buffer]);
        this.pending = false;
        this.emit('state', this.state);
        if (this.playing) this.requestStep();
        if (this.state.a >= this.aMax && this.playing) { this.setPlaying(false); toast('Reached a = 3 (the far future). Rebuild or rewind to start again.'); }
        break;
      }
      case 'halos':
        this.halos = m.halos;
        this.emit('halos', m.halos);
        break;
      case 'rotcurve':
        this.emit('rotcurve', m);
        break;
      case 'notice':
        toast(m.text, 6000);
        break;
      case 'progress':
        this.lastProgress = m;
        this.emit('progress', m);
        break;
      case 'halt':
        this.playing = false;
        this.emit('playing', false);
        break;
    }
  }

  requestStep(count = 1) {
    if (this.pending) return;
    this.pending = true;
    this.send({ type: 'step', dlna: this.dlna, count, aMax: this.aMax });
  }

  setPlaying(p: boolean) {
    this.playing = p;
    if (p) this.requestStep();
    this.emit('playing', p);
  }

  rebuild(p?: Partial<SimParams>) {
    if (p) Object.assign(this.params, p);
    this.syncHash();
    this.halos = []; this.selected = null; this.growth = [];
    this.view.setHaloMarkers([]); this.view.select(null); this.view.setCivs([]);
    this.pending = true;
    this.send({ type: 'init', params: { ...this.params, ...(this.testMode ? { nPart: 17, grid: 16 } : {}) } });
    this.pending = false;
    this.emit('rebuild', this.params);
    this.emit('halos', []);
  }

  /** Live (no rebuild) physics change. */
  live(p: Partial<SimParams>) {
    Object.assign(this.params, p);
    this.syncHash();
    this.send({ type: 'setParams', params: p });
    this.emit('params', this.params);
  }

  syncHash() { history.replaceState(null, '', paramsToHash(this.params)); }

  findHalos() { this.send({ type: 'halos' }); }
}
