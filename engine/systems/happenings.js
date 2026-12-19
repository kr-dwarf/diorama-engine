// More happenings in town (0.88): a lost child, a bus that breaks down, a moving truck, and the airport's fuel truck.
// Each one needs its vehicle in the scene, so other scenes go on exactly as before:
// - A police car (meta.emergency 'police'): now and then in the day a child out walking gets lost. They stand still
//   and look about. The police car drives to them, takes them in and brings them home; they walk in at the door.
//   With nobody coming within LOST_WAIT seconds they find their own way.
// - A tow truck (meta.emergency 'tow'): now and then a bus breaks down. It stops where it is and its riders get off.
//   The tow truck drives to it, hooks it up and tows it to the nearest gas station (the garage), where it is left
//   mended. With no garage it is mended on the spot; with no tow truck coming within BROKEN_WAIT it starts again.
// - A moving truck (moving-truck): from 9:00 to 17:00 it goes from house to house, stops in front of each for a
//   while with its back open, and drives on.
// - A fuel truck (fuel-truck): a plane waiting on the runway waits for it (up to FUEL_WAIT seconds); it drives up
//   beside the plane (or, where no road comes near, to the terminal), stops while it fills the plane, and goes.
// The choices come from hashes of the seed and the hour, never from a person's or a vehicle's own stream.
import { hashString } from '../core/rng.js';
import { dropAlong, drive } from './events.js';
import { getLost, pickUpLost, bringHome, dropRiders } from './people.js';

const road = meta => !!meta && meta.kind === 'mover' && (meta.travel || 'road') === 'road';
export const HAPPENING_KIND = meta => {
  if (!road(meta)) return null;
  if (meta.emergency === 'police' || meta.emergency === 'tow') return meta.emergency;
  if (meta.name === 'moving-truck') return 'moving';
  if (meta.name === 'fuel-truck') return 'fuel';
  return null;
};
export const HAPPENING_HOURS = [8, 20];
const ODDS = { lost: 0.12, breakdown: 0.1 }; // the chance, each hour, of a new one when none is open
export const LOST_WAIT = 300;
export const BROKEN_WAIT = 300;
export const FUEL_WAIT = 60;
const LOAD = 3, HOOK = 5, UNLOAD_HOUSE = 30, FILL = 10, CALL_MAX = 200, NEAR_BASE = 20;
export const MOVING_HOURS = [9, 17];

export function createHappenings() {
  return { lost: new Map(), broken: new Map(), slot: null, news: [], counts: { lost: 0, broughtHome: 0, ownWay: 0, breakdowns: 0, towed: 0, mendedOnSpot: 0, selfStarted: 0, moves: 0, refuels: 0 } };
}

// Children out walking, not on the road, that a police car can stop beside
const lostable = (ctx, edges) => ctx.people.filter(p => p.child && p.visible && p.state === 'walk' && !p.with && !ctx.roadAt(Math.floor(p.x), Math.floor(p.z)) && edges.some(e => dropAlong(e, { cx: p.x, cz: p.z }, true) !== null)).sort((a, b) => (a.id < b.id ? -1 : 1));
// Houses a moving truck can stop beside, on its own side of the road
const houses = (ctx, edges) => [...ctx.places.values()].filter(pl => pl.spots.home && !pl.burning && edges.some(e => dropAlong(e, pl) !== null)).sort((a, b) => (a.id < b.id ? -1 : 1));

// A child (personId, or one picked by k) gets lost; returns the person id or null
export function loseChild(hp, ctx, edges, personId = null, k = 0) {
  let p = personId ? ctx.byId.get(personId) : null;
  if (personId && (!p || !p.child || !p.visible || p.state === 'ride' || p.state === 'lost' || p.state === 'sick')) return null;
  if (!p) { const list = lostable(ctx, edges); if (!list.length) return null; p = list[k % list.length]; }
  getLost(p, ctx, LOST_WAIT);
  hp.lost.set(p.id, { person: p.id, crew: null });
  hp.counts.lost++;
  hp.news.push({ kind: 'lost', id: p.id, x: p.x, z: p.z });
  return p.id;
}
// A bus (busId, or one picked by k) breaks down where it is; returns its id or null
export function breakDown(hp, buses, ctx, busId = null, k = 0) {
  const ok = b => !b.m.broken && !b.m.breakSoon && !b.m.towedBy && b.m.edge;
  let b = busId ? buses.find(x => x.id === busId) : null;
  if (busId && (!b || !ok(b))) return null;
  if (!b) { const list = buses.filter(ok).sort((a, c) => (a.id < c.id ? -1 : 1)); if (!list.length) return null; b = list[k % list.length]; }
  // It pulls over in the middle of a road, never in or next to a crossing (where a tow truck could not stop beside it)
  if (!midRoad(b.m)) { b.m.breakSoon = true; hp.broken.set(b.id, { bus: b.id, crew: null, soon: true }); hp.counts.breakdowns++; return b.id; }
  stopBus(hp, b, ctx);
  hp.broken.set(b.id, { bus: b.id, crew: null });
  hp.counts.breakdowns++;
  return b.id;
}
const midRoad = m => m.edge && m.t > 2 && m.t < m.edge.len - 4.5;
function stopBus(hp, b, ctx) {
  const m = b.m;
  m.broken = true; m.breakSoon = false; m.brokenT = 0; m.v = 0;
  m.busStop = null; m.dwell = 0;
  if (ctx) dropRiders(m, ctx, b.x, b.z);
  hp.news.push({ kind: 'breakdown', id: b.id, x: b.x, z: b.z });
}

// Where the tow truck stops: on the road just in front of the bus, its hook to the bus's nose
function ahead(b, m) {
  const e = b.m.edge, gap = (b.m.len || 3.5) / 2 + (m.len || 2.6) / 2 + 0.3;
  const t = Math.min(e.len - 0.8, b.m.t + gap);
  return { cx: e.from.x + e.dx * t, cz: e.from.z + e.dz * t };
}
function endCall(m, done) {
  m.call = null; m.callAt = null; m.goals = null; m.goalsFor = null;
  if (done) m.calls = (m.calls || 0) + 1;
}
const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) <= r;
const arrived = (m, s) => s !== null && Math.abs(m.t - s) < 0.12 && m.v < 0.05;
function nearest(ctx, c, test) {
  let best = null, bd = Infinity;
  for (const pl of ctx.places.values()) {
    if (!test(pl)) continue;
    const d = Math.hypot(pl.cx - c.x, pl.cz - c.z);
    if (d < bd - 1e-9 || (Math.abs(d - bd) <= 1e-9 && best && pl.id < best.id)) { bd = d; best = pl; }
  }
  return best;
}
function nearestOf(list, c, test) {
  let best = null, bd = Infinity;
  for (const pl of list) {
    if (!test(pl)) continue;
    const d = Math.hypot(pl.cx - c.x, pl.cz - c.z);
    if (d < bd - 1e-9) { bd = d; best = pl; }
  }
  return best;
}
// A point on the road next to a place that stands back from the road or past the end of one (a garage on a corner):
// the nearest point a little way along any road, when within `far` cells; otherwise null
export function roadsideOf(edges, pl, far = 6) {
  let best = null, bd = Infinity;
  for (const e of edges) {
    if (e.len < 3) continue;
    const s = Math.max(2, Math.min(e.len - 0.8, (pl.cx - e.from.x) * e.dx + (pl.cz - e.from.z) * e.dz));
    const x = e.from.x + e.dx * s, z = e.from.z + e.dz * s, d = Math.hypot(pl.cx - x, pl.cz - z);
    if (d < bd - 1e-9) { bd = d; best = { cx: x, cz: z }; }
  }
  return bd <= far ? best : null;
}
const reach = (edges, to) => edges.some(e => dropAlong(e, to, true) !== null);

// One step. crews: [{ id, m, kind, x, z }]; more: { buses: [{ id, m, x, z }], planes: [{ id, m, x, z }], garages: [{ id, cx, cz }] }.
// Sets m.callHold (a t to stop at) or null on each crew, m.breakHold on a broken bus, m.unloading on a moving truck.
export function stepHappenings(hp, crews, ctx, dt, edges, seed, more = {}) {
  const buses = more.buses || [], planes = more.planes || [], garages = more.garages || [];
  const has = k => crews.some(c => c.kind === k);
  // New ones, at most one open of each kind, rolled once each hour of the day while the clock runs
  const slot = Math.floor((ctx.day || 0) * 24 + ctx.hour);
  if (hp.slot === null) hp.slot = slot;
  if (slot !== hp.slot) {
    hp.slot = slot;
    if (ctx.rate > 0 && ctx.hour >= HAPPENING_HOURS[0] && ctx.hour < HAPPENING_HOURS[1]) {
      const roll = what => (hashString(`${seed}|${what}|${slot}`) % 1000) / 1000;
      const pick = what => hashString(`${seed}|${what}-pick|${slot}`);
      if (has('police') && !hp.lost.size && roll('lost') < ODDS.lost) loseChild(hp, ctx, edges, null, pick('lost'));
      if (has('tow') && !hp.broken.size && buses.length && roll('breakdown') < ODDS.breakdown) breakDown(hp, buses, ctx, null, pick('breakdown'));
    }
  }
  // A lost child who found their way, or went, is no longer waiting
  for (const [id] of hp.lost) {
    const p = ctx.byId.get(id);
    if (!p || (p.state !== 'lost' && !(p.state === 'ride' && p.rideMode === 'police'))) {
      if (p && p.lostEnd === 'own') { hp.counts.ownWay++; p.lostEnd = null; }
      hp.lost.delete(id);
    }
  }
  // A broken bus: pulled over where it stopped until hooked; with nobody coming it starts again by itself
  for (const [id, s] of hp.broken) {
    const b = buses.find(x => x.id === id);
    if (!b) { hp.broken.delete(id); continue; }
    if (s.soon) { if (midRoad(b.m)) { s.soon = false; stopBus(hp, b, ctx); } else continue; }
    b.m.brokenT = (b.m.brokenT || 0) + dt;
    if (!s.crew && !b.m.towedBy && b.m.brokenT > BROKEN_WAIT) { b.m.broken = false; hp.broken.delete(id); hp.counts.selfStarted++; }
  }
  const ids = new Set(crews.map(c => c.id));
  for (const s of hp.lost.values()) if (s.crew && !ids.has(s.crew)) s.crew = null;
  for (const s of hp.broken.values()) if (s.crew && !ids.has(s.crew)) { s.crew = null; const b = buses.find(x => x.id === s.bus); if (b && b.m.towedBy) { b.m.towedBy = null; b.m.reseat = true; } }

  for (const c of crews) {
    const m = c.m;
    if (m.vBase === undefined) m.vBase = m.vmax;
    m.callHold = null;
    if (c.kind === 'moving') { moveStep(hp, c, ctx, dt, edges); continue; }
    if (c.kind === 'fuel') { fuelStep(hp, c, ctx, dt, edges, planes); continue; }
    // Answer a call nobody is answering yet
    if (!m.call) {
      if (c.kind === 'police') { for (const s of hp.lost.values()) if (!s.crew) { const p = ctx.byId.get(s.person); if (!p) continue; s.crew = c.id; m.call = { kind: 'lost', id: p.id, to: { cx: p.x, cz: p.z }, phase: 'go', t: 0 }; break; } }
      else for (const s of hp.broken.values()) if (!s.crew && !s.soon) { const b = buses.find(x => x.id === s.bus); if (!b) continue; s.crew = c.id; m.call = { kind: 'tow', id: b.id, to: ahead(b, m), phase: 'go', t: 0 }; break; }
    }
    const call = m.call;
    if (!call) {
      m.vmax = m.vBase; m.urgent = false;
      const base = c.kind === 'police' ? nearest(ctx, c, pl => pl.jobs && pl.jobs.includes('police')) : nearestOf(garages, c, () => true);
      const at = base && (reach(edges, base) ? base : roadsideOf(edges, base, 12));
      if (at && Math.hypot(at.cx - c.x, at.cz - c.z) > NEAR_BASE) drive(m, at, edges, false);
      else { m.goals = null; m.goalsFor = null; }
      continue;
    }
    call.t += dt;
    m.urgent = call.phase === 'go';
    m.vmax = m.vBase * (m.urgent ? 1.3 : 1);
    if (call.kind === 'lost') { policeStep(hp, c, call, ctx, edges); continue; }
    towStep(hp, c, call, ctx, edges, buses, garages);
  }
}

function policeStep(hp, c, call, ctx, edges) {
  const m = c.m, p = ctx.byId.get(call.id);
  if (call.phase === 'go' || call.phase === 'help') {
    if (!p || p.state !== 'lost') { const s = hp.lost.get(call.id); if (s) s.crew = null; endCall(m); return; }
    if (call.phase === 'go') {
      if (call.t > CALL_MAX) { hp.lost.get(call.id).crew = null; endCall(m); return; }
      const s = drive(m, call.to, edges, true);
      if (s === null) return;
      m.callHold = s;
      if (arrived(m, s)) { call.phase = 'help'; call.t = 0; }
      return;
    }
    m.callHold = m.t;
    if (call.t < LOAD) return;
    const home = p.home && ctx.places.get(p.home);
    if (!home || !home.spots.home || !reach(edges, home)) { hp.lost.delete(p.id); bringHome(p, null, ctx); hp.counts.broughtHome++; endCall(m, true); return; }
    pickUpLost(p, c.id);
    m.riders = [...(m.riders || []), p.id];
    call.phase = 'carry'; call.t = 0; call.home = home.id; call.to = home;
    return;
  }
  const home = ctx.places.get(call.home);
  if (!p || p.state !== 'ride') { m.riders = (m.riders || []).filter(r => r !== call.id); hp.lost.delete(call.id); endCall(m); return; }
  if (!home || (call.phase === 'carry' && call.t > CALL_MAX)) { m.riders = (m.riders || []).filter(r => r !== p.id); hp.lost.delete(p.id); dropRiders({ riders: [p.id] }, ctx, c.x, c.z); bringHome(p, null, ctx); endCall(m); return; }
  if (call.phase === 'carry') {
    const s = drive(m, home, edges, true);
    if (s === null) return;
    m.callHold = s;
    if (arrived(m, s)) { call.phase = 'unload'; call.t = 0; }
    return;
  }
  m.callHold = m.t;
  if (call.t < LOAD) return;
  m.riders = (m.riders || []).filter(r => r !== p.id);
  dropRiders({ riders: [p.id] }, ctx, c.x, c.z);
  bringHome(p, home, ctx);
  hp.lost.delete(p.id);
  hp.counts.broughtHome++;
  hp.news.push({ kind: 'home', id: p.id, x: home.cx, z: home.cz });
  endCall(m, true);
}

function towStep(hp, c, call, ctx, edges, buses, garages) {
  const m = c.m, b = buses.find(x => x.id === call.id), s0 = hp.broken.get(call.id);
  if (!b || !s0) { endCall(m); return; }
  if (call.phase === 'go') {
    if (call.t > CALL_MAX) { s0.crew = null; endCall(m); return; }
    const s = drive(m, call.to, edges, true);
    if (s === null) return;
    m.callHold = s;
    if (arrived(m, s)) { call.phase = 'hook'; call.t = 0; }
    return;
  }
  if (call.phase === 'hook') {
    m.callHold = m.t;
    if (call.t < HOOK) return;
    const garage = nearestOf(garages, c, pl => !!roadsideOf(edges, pl));
    if (!garage) { b.m.broken = false; hp.broken.delete(b.id); hp.counts.mendedOnSpot++; endCall(m, true); return; }
    b.m.towedBy = c.id;
    hp.counts.towed++;
    call.phase = 'tow'; call.t = 0; call.to = roadsideOf(edges, garage); call.garage = garage.id;
    return;
  }
  const garage = garages.find(g => g.id === call.garage);
  if (call.phase === 'tow') {
    if (!garage || call.t > CALL_MAX * 2) { b.m.towedBy = null; b.m.reseat = true; b.m.broken = false; hp.broken.delete(b.id); endCall(m, true); return; }
    const s = drive(m, call.to, edges, true);
    if (s === null) return;
    m.callHold = s;
    if (arrived(m, s)) { call.phase = 'leave'; call.t = 0; }
    return;
  }
  // At the garage: unhooked and mended, it goes back to its round
  m.callHold = m.t;
  if (call.t < HOOK) return;
  b.m.towedBy = null; b.m.reseat = true; b.m.broken = false; b.m.mended = (b.m.mended || 0) + 1;
  hp.broken.delete(b.id);
  hp.news.push({ kind: 'mended', id: b.id, x: garage.cx, z: garage.cz });
  endCall(m, true);
}

// The moving truck: in the day, from house to house, stopping in front of each with its back open
function moveStep(hp, c, ctx, dt, edges) {
  const m = c.m;
  m.unloading = false;
  if (m.unloadT > 0) {
    m.unloadT -= dt;
    m.callHold = m.t;
    m.unloading = true;
    if (m.unloadT <= 0) { m.unloadT = 0; m.moveTo = null; m.goals = null; m.goalsFor = null; m.callAt = null; }
    return;
  }
  if (ctx.hour < MOVING_HOURS[0] || ctx.hour >= MOVING_HOURS[1]) { m.moveTo = null; m.goals = null; m.goalsFor = null; return; }
  const list = houses(ctx, edges);
  if (!list.length) return;
  let to = m.moveTo && ctx.places.get(m.moveTo);
  m.moveFor = (m.moveFor || 0) + dt;
  if (!to || !list.includes(to) || m.moveFor > CALL_MAX) {
    const pool = list.length > 1 ? list.filter(pl => pl.id !== m.lastMove) : list;
    to = pool[hashString(`${c.id}|move|${m.moves || 0}|${m.moveTries || 0}`) % pool.length];
    if (m.moveFor > CALL_MAX) m.moveTries = (m.moveTries || 0) + 1;
    m.moveTo = to.id; m.moveFor = 0; m.callAt = null;
  }
  const s = drive(m, to, edges, true);
  if (s === null) return;
  m.callHold = s;
  if (arrived(m, s)) {
    m.unloadT = UNLOAD_HOUSE; m.unloading = true;
    m.moves = (m.moves || 0) + 1; m.lastMove = to.id; m.moveTries = 0;
    to.moves = (to.moves || 0) + 1;
    hp.counts.moves++;
    hp.news.push({ kind: 'moving', id: c.id, place: to.id, x: to.cx, z: to.cz });
  }
}

// The fuel truck: to a plane waiting on the runway, beside it (or to the terminal where no road comes near)
function fuelStep(hp, c, ctx, dt, edges, planes) {
  const m = c.m;
  if (m.fillT > 0) {
    m.fillT -= dt;
    m.callHold = m.t;
    const pl = planes.find(q => q.id === m.fuelFor);
    if (pl && pl.m.phase === 'wait') pl.m.fuelWait = Math.max(pl.m.fuelWait || 0, m.fillT + 0.5);
    if (m.fillT <= 0) { m.fillT = 0; if (pl && pl.m.phase === 'wait') { pl.m.fuelWait = 0; pl.m.fuelled = (pl.m.fuelled || 0) + 1; hp.counts.refuels++; } m.lastFuel = m.fuelFor; m.fuelFor = null; m.goals = null; m.goalsFor = null; m.callAt = null; }
    return;
  }
  // A plane that has just stopped to wait waits for the truck
  for (const q of planes) {
    if (q.m.phase === 'wait' && !q.m.fuelAsked) { q.m.fuelAsked = true; q.m.fuelWait = FUEL_WAIT; }
    if (q.m.phase !== 'wait') q.m.fuelAsked = false;
  }
  let pl = m.fuelFor && planes.find(q => q.id === m.fuelFor);
  if (!pl || pl.m.phase !== 'wait' || !(pl.m.fuelWait > 0)) {
    m.fuelFor = null;
    const want = planes.filter(q => q.m.phase === 'wait' && q.m.fuelWait > 0).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z) || (a.id < b.id ? -1 : 1));
    pl = want[0];
    if (!pl) { m.goals = null; m.goalsFor = null; return; }
    m.fuelFor = pl.id;
    const at = { cx: pl.x, cz: pl.z };
    m.fuelTo = reach(edges, at) ? at : nearest(ctx, c, q => q.board === 'plane' && reach(edges, q));
    m.callAt = null;
  }
  if (!m.fuelTo) return;
  const s = drive(m, m.fuelTo, edges, true);
  if (s === null) return;
  m.callHold = s;
  if (arrived(m, s)) m.fillT = FILL;
}
