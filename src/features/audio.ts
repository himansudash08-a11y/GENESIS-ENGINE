import { App } from '../app';

/**
 * Sonification (WebAudio, no samples):
 *  - drone pitch follows the expansion rate H(a) (faster expansion → higher),
 *  - low-pass filter brightness and loudness follow structure growth σδ,
 *  - a soft bell for every newly found batch of halos, pitched by the mass of the biggest one.
 */
export class Sonifier {
  ctx: AudioContext | null = null;
  private osc: OscillatorNode[] = [];
  private filter!: BiquadFilterNode;
  private gain!: GainNode;
  private lastHalos = 0;
  on = false;

  constructor(private app: App) {
    app.on('state', () => this.update());
    app.on('halos', (hs: any[]) => this.halos(hs));
    app.on('godEvent', () => this.boom());
  }

  toggle(): boolean {
    if (!this.ctx) this.init();
    this.on = !this.on;
    const t = this.ctx!.currentTime;
    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setTargetAtTime(this.on ? 0.12 : 0, t, 0.3);
    if (this.on) this.ctx!.resume();
    return this.on;
  }

  private init() {
    const ctx = (this.ctx = new AudioContext());
    this.gain = ctx.createGain(); this.gain.gain.value = 0;
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 300; this.filter.Q.value = 6;
    const comp = ctx.createDynamicsCompressor();
    this.filter.connect(this.gain).connect(comp).connect(ctx.destination);
    [1, 1.5, 2.005, 3.01].forEach((m, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'sawtooth' : 'triangle';
      o.frequency.value = 55 * m;
      const g = ctx.createGain(); g.gain.value = 0.25 / (i + 1);
      o.connect(g).connect(this.filter);
      o.start();
      this.osc.push(o);
    });
  }

  private update() {
    if (!this.on || !this.ctx) return;
    const s = this.app.state;
    const t = this.ctx.currentTime;
    const base = 40 + 25 * Math.log2(1 + s.E); // H(a)/H0 → pitch
    this.osc.forEach((o, i) => o.frequency.setTargetAtTime(base * [1, 1.5, 2.005, 3.01][i], t, 0.4));
    this.filter.frequency.setTargetAtTime(180 + 900 * Math.min(4, s.sigma), t, 0.3);
    this.gain.gain.setTargetAtTime(0.06 + 0.03 * Math.min(3, s.sigma), t, 0.5);
  }

  private bell(freq: number, vol = 0.15) {
    if (!this.on || !this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 2.6);
  }

  private halos(hs: { mass: number }[]) {
    if (hs.length > this.lastHalos && hs.length) {
      const f = 880 / Math.max(1, Math.log10(hs[0].mass) - 11); // heavier → lower
      this.bell(f);
      if (hs.length > this.lastHalos + 10) setTimeout(() => this.bell(f * 1.5, 0.08), 180);
    }
    this.lastHalos = hs.length;
  }

  private boom() { this.bell(70, 0.3); this.bell(105, 0.2); }
}
