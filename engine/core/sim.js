// Fixed timestep: the world always moves in steps of exactly STEP seconds, whatever the screen's frame rate.
// The same scene and the same edits at the same steps always give the same world, on any machine.
// Drawing happens between steps; `advance` returns how far (0-1) the screen is into the next step,
// so movers can be drawn smoothly between their last two positions.
export const STEP = 1 / 60;
export const MAX_STEPS_PER_FRAME = 8;

export function createStepper(step = STEP, maxSteps = MAX_STEPS_PER_FRAME) {
  let acc = 0, count = 0;
  return {
    step,
    get count() { return count; },
    get time() { return count * step; },
    // Runs as many whole steps as the real time allows (at most maxSteps, so a slow frame never snowballs).
    advance(realDt, run) {
      acc += Math.max(0, Math.min(realDt, step * maxSteps));
      let n = 0;
      while (acc >= step - 1e-9 && n < maxSteps) { run(step, count); count++; acc -= step; n++; }
      if (n === maxSteps) acc = Math.min(acc, step * 0.999);
      return Math.max(0, Math.min(1, acc / step));
    },
    // Runs exactly n steps (tests, replays, later the video recorder).
    run(n, fn) { for (let i = 0; i < n; i++) { fn(step, count); count++; } acc = 0; },
    reset() { acc = 0; count = 0; },
  };
}
