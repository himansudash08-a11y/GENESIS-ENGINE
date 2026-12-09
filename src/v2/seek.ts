import type { App } from '../app';
import { toast } from '../ui/ui';

/**
 * Jump the simulation to scale factor `target`. Forward: steps until reached. Backward: rebuilds from the Big Bang
 * (deterministic from the seed) and fast-forwards. God-tool changes (black holes, injected dark energy) are not replayed.
 */
let token = 0;
export function seekTo(app: App, target: number, opts: { quiet?: boolean; onDone?: () => void } = {}) {
  const my = ++token;
  const wasPlaying = app.playing;
  app.setPlaying(false);
  const goForward = () => {
    let lastA = -1;
    const onState = () => {
      if (my !== token) { app.off('state', onState); return; }
      const stuck = app.state.a === lastA; // e.g. a recollapsing universe halted at H = 0
      lastA = app.state.a;
      if (app.state.a >= target * 0.999 || app.state.a >= app.aMax || stuck) { app.off('state', onState); if (!opts.quiet) toast(`Arrived at z = ${(1 / app.state.a - 1).toFixed(2)}`, 1800); if (wasPlaying) app.setPlaying(true); opts.onDone?.(); return; }
      const remaining = Math.log(target / app.state.a) / app.dlna;
      setTimeout(() => app.requestStep(Math.max(1, Math.min(6, Math.ceil(remaining)))), 0);
    };
    app.on('state', onState);
    app.requestStep(1);
  };
  if (target < app.state.a * 0.999) {
    if (!opts.quiet) toast('Rewinding: rebuilding this universe from the Big Bang…', 2000);
    const once = () => { app.off('ready', once); goForward(); };
    app.on('ready', once);
    app.rebuild();
  } else goForward();
}
