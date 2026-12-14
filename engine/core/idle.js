// Resting when nothing moves (0.41). Each frame says how busy the world is, and this decides whether to draw:
//   busy    something really moves (time runs, a vehicle or person is out, the land or sky is changing,
//           copies are still taking their own shape): draw every frame, as before.
//   ambient only small things move (trees sway, smoke rises, blades turn): draw every second frame.
//   still   nothing moves: draw only when something changed, the camera moved, or once a second.
// poke() asks for the next picture; the engine pokes on every call made to it, on resize, and when the world changes.
// createEngine(canvas, { idle: false }) or setIdle(false) draws every frame, as before 0.41.
export const AMBIENT_EVERY = 2;
export const HEARTBEAT = 1; // seconds between pictures when nothing moves

export function createIdle({ on = true, ambientEvery = AMBIENT_EVERY, heartbeat = HEARTBEAT } = {}) {
  let enabled = !!on, want = true, since = 0, skip = 0, drawn = 0, rested = 0;
  const lastView = new Float64Array(32).fill(NaN);
  // The camera moved when its place, turn or lens differs from the last picture's
  function viewMoved(camera) {
    if (!camera) return false;
    const a = camera.matrixWorld.elements, b = camera.projectionMatrix.elements;
    let moved = false;
    for (let i = 0; i < 16; i++) {
      if (lastView[i] !== a[i]) { moved = true; lastView[i] = a[i]; }
      if (lastView[16 + i] !== b[i]) { moved = true; lastView[16 + i] = b[i]; }
    }
    return moved;
  }
  return {
    get on() { return enabled; },
    set(v) { enabled = !!v; want = true; },
    poke() { want = true; },
    // mode: 'busy' | 'ambient' | 'still'. Returns true when this frame should be drawn.
    due(dt, mode, camera) {
      since += dt;
      const moved = viewMoved(camera);
      let draw;
      if (!enabled || want || moved || mode === 'busy' || since >= heartbeat) draw = true;
      else if (mode === 'ambient') draw = ++skip >= ambientEvery;
      else draw = false;
      if (draw) { want = false; since = 0; skip = 0; drawn++; } else rested++;
      return draw;
    },
    stats() { return { on: enabled, drawn, rested }; },
  };
}

// Every call made to the engine from outside asks for a fresh picture (0.41), and again when an async call settles,
// so a resting engine never shows an old picture after an edit, a preview or a load.
export function wakeOnCalls(wake, api) {
  for (const [key, d] of Object.entries(Object.getOwnPropertyDescriptors(api))) {
    if (typeof d.value !== 'function' || key === 'THREE') continue;
    const fn = d.value;
    api[key] = function (...a) {
      wake();
      const r = fn.apply(this, a);
      if (r && typeof r.then === 'function') r.then(wake, wake);
      return r;
    };
  }
  return api;
}
