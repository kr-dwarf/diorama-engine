// Traffic light system: every crossing follows the same cycle.
// z green -> yellow -> all red -> x green -> yellow -> all red -> repeat.
// Broadcasts 'traffic' as { x, z }: x is the light for movers along x, z for movers along z.
// The engine turns it into each part's own frame (by the part's rotation) before passing it on.
export function createTraffic(bus, cfg = {}) {
  const green = Math.min(60, Math.max(3, Number(cfg.green) || 8));
  const YELLOW = 2, ALLRED = 2;
  const steps = [
    [{ x: 'red', z: 'green' }, green],
    [{ x: 'red', z: 'yellow' }, YELLOW],
    [{ x: 'red', z: 'red' }, ALLRED],
    [{ x: 'green', z: 'red' }, green],
    [{ x: 'yellow', z: 'red' }, YELLOW],
    [{ x: 'red', z: 'red' }, ALLRED],
  ];
  let i = 0, left = steps[0][1];
  return {
    get state() { return steps[i][0]; },
    tick(dt) {
      left -= dt;
      let changed = false;
      while (left <= 0) { i = (i + 1) % steps.length; left += steps[i][1]; changed = true; }
      if (changed) bus.emit('traffic', { ...steps[i][0] });
    },
    publish() { bus.emit('traffic', { ...steps[i][0] }); },
    toJSON() { return { green }; },
  };
}
