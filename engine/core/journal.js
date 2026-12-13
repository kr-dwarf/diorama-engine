// Edit log for replays. Every change to the world (placing, erasing, roads, land, water, clock,
// season, weather) is written down with the step it happened at. A replay file is the scene as it
// was loaded plus this list; playing it back gives the same world, step for step.
export const REPLAY_FORMAT = 'diorama-replay';
export const REPLAY_VERSION = 1;
export const MAX_EVENTS = 20000;

const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

export function createJournal() {
  let base = null, events = [], full = false;
  return {
    start(scene) { base = clone(scene); events = []; full = false; },
    record(step, op, args = {}) {
      if (!base) return;
      if (events.length >= MAX_EVENTS) { full = true; return; }
      events.push({ step, op, args: clone(args) });
    },
    get events() { return events; },
    get full() { return full; },
    toJSON(meta = {}) { return { format: REPLAY_FORMAT, version: REPLAY_VERSION, ...meta, base: clone(base), events: clone(events) }; },
  };
}

export function isReplay(obj) {
  return !!obj && obj.format === REPLAY_FORMAT && obj.base && typeof obj.base === 'object' && Array.isArray(obj.events);
}
