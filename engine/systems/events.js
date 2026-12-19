// Small events (0.76): deliveries, fires and someone taken ill.
// Deliveries. In the day, vans and carts take goods round the shops. Each one heads for a shop, steering at each crossing toward
// it, stops beside it on its own side of the road for a few seconds, and then heads for another. One that cannot get
// to its shop in time picks another, and one that passes another shop it has not been to for a while stops there
// too. At night, and in scenes with nowhere to deliver, they drive about as before.
import { lanePoint } from '../roads/roads.js';
import { hashString } from '../core/rng.js';
import { fallIll, boardAmbulance, helpUp, admit, evacuate, dropRiders } from './people.js';

// The vehicles that deliver: a box truck, a three-wheeler, a horse or ox cart, a cargo pod
export const DELIVERY = ['truck-basic', 'three-wheeler', 'horse-cart', 'ox-cart', 'cargo-pod'];
export const isDelivery = meta => !!meta && meta.kind === 'mover' && (meta.travel || 'road') === 'road' && DELIVERY.includes(meta.name);

const DROP = 4;          // seconds stopped at a shop
const GIVE_UP = 120;     // seconds to reach a shop before trying another
const AGAIN = 90;        // seconds before a shop passed on the way takes another delivery from the same vehicle
export const DELIVERY_HOURS = [7, 19];

// Where on edge e a vehicle stops for place pl: beside it, on its own side of the road, with the place no more than
// REACH cells beyond the road's edge (goods are carried a little way); null when it does not pass the place
const REACH = 3.5;
// anySide: either side of the road will do (a fire engine or an ambulance stops where it is needed)
export function dropAlong(e, pl, anySide = false) {
  const s = (pl.cx - e.from.x) * e.dx + (pl.cz - e.from.z) * e.dz;
  if (s < 0.6 || s > e.len - 0.6) return null;
  const lane = lanePoint(e, s);
  const cx = e.from.x + e.dx * s, cz = e.from.z + e.dz * s;
  if (!anySide && (pl.cx - cx) * (lane.x - cx) + (pl.cz - cz) * (lane.z - cz) <= 0) return null;
  return Math.hypot(pl.cx - cx, pl.cz - cz) <= e.width / 2 + REACH ? s : null;
}
// The shops a vehicle can stop beside on some road, worked out again when the world changes
const reachable = new WeakMap();
function shopsOf(ctx, edges) {
  const had = reachable.get(ctx.places);
  if (had && had.ver === ctx.ver && had.n === edges.length) return had.list;
  const list = [...ctx.places.values()].filter(pl => pl.spots.shop && edges.some(e => dropAlong(e, pl) !== null)).sort((a, b) => (a.id < b.id ? -1 : 1));
  reachable.set(ctx.places, { ver: ctx.ver, n: edges.length, list });
  return list;
}
const workHours = ctx => ctx.hour >= DELIVERY_HOURS[0] && ctx.hour < DELIVERY_HOURS[1];

// The next shop for van v: from a hash of its id and how many drops it has made, never the one it just left
function nextShop(v, m, shops) {
  if (!shops.length) return null;
  const pool = shops.length > 1 ? shops.filter(pl => pl.id !== m.lastDrop) : shops;
  const k = hashString(`${v.id}|drop|${m.drops || 0}|${m.tries || 0}`) % pool.length;
  return pool[k].id;
}
// At the end of edge e, the way on that ends nearest the shop (a dead end turns round)
function toward(e, pl) {
  const outs = e.to.edges.filter(o => o !== e.reverse);
  if (!outs.length) return e.reverse || e;
  let best = outs[0], bd = Infinity;
  for (const o of outs) {
    // Count the far end of the next road and a little of its own length, so a road that passes the shop wins
    const mid = o.len / 2;
    const d = Math.min(Math.hypot(o.to.x - pl.cx, o.to.z - pl.cz), Math.hypot(o.from.x + o.dx * mid - pl.cx, o.from.z + o.dz * mid - pl.cz));
    if (d < bd - 1e-9) { bd = d; best = o; }
  }
  return best;
}

// One step for the delivery vehicles. vans: [{ id, m, x, z }]. Sets m.dropHold (a t on its edge to stop at) or null.
export function stepDeliveries(vans, ctx, dt, edges) {
  const shops = shopsOf(ctx, edges);
  for (const v of vans) {
    const m = v.m;
    m.dropHold = null;
    if (m.dropT > 0) {
      m.dropT -= dt;
      m.dropHold = m.t;
      if (m.dropT <= 0) { m.dropT = 0; m.dropAt = null; }
      continue;
    }
    if (!shops.length || !workHours(ctx)) { m.dropTo = null; continue; }
    m.dropFor = (m.dropFor || 0) + dt;
    let to = m.dropTo && ctx.places.get(m.dropTo);
    if (!to || !shops.includes(to) || m.dropFor > GIVE_UP) {
      if (to && m.dropFor > GIVE_UP) m.tries = (m.tries || 0) + 1;
      m.dropTo = nextShop(v, m, shops); m.dropFor = 0;
      to = m.dropTo && ctx.places.get(m.dropTo);
      if (!to) continue;
    }
    // Steer toward the shop once on each road, before the turn at its end is under way
    if (m.steered !== m.edge && m.next && m.next.from === m.edge.to) {
      m.steered = m.edge;
      m.next = toward(m.edge, to);
      m.next2 = toward(m.next, to);
    }
    // A shop on this road on its own side: its own, or another not served lately
    m.served = m.served || {};
    let target = null, ts = Infinity;
    for (const pl of shops) {
      if (pl.id !== m.dropTo && (pl.id === m.lastDrop || (ctx.now || 0) - (m.served[pl.id] ?? -Infinity) < AGAIN)) continue;
      const s = dropAlong(m.edge, pl);
      if (s === null) continue;
      if (m.dropAt !== pl.id && ((s - m.t) < (m.v * m.v) / (2 * 2.0) + 0.15 || s < m.t - 0.15)) continue;
      if (s < ts) { ts = s; target = pl; }
    }
    if (!target) { m.dropAt = null; continue; }
    m.dropAt = target.id;
    m.dropHold = ts;
    if (Math.abs(m.t - ts) < 0.12 && m.v < 0.05) {
      m.dropT = DROP;
      m.drops = (m.drops || 0) + 1;
      m.lastDrop = target.id;
      m.served[target.id] = ctx.now || 0;
      target.deliveries = (target.deliveries || 0) + 1;
      m.tries = 0;
      m.dropTo = nextShop(v, m, shops); m.dropFor = 0;
    }
  }
}

// ---- Fires and the ambulance ----
// Fire engines and ambulances (meta.emergency 'fire' or 'medical') answer calls. Now and then in the day a house
// catches fire, or someone out walking is taken ill, but only in a scene with a vehicle to answer it, so other
// scenes go on as before. The vehicle finds the shortest way over the roads, drives a little faster with its
// lights flashing, and stops on the road beside the place. The fire engine stays until the fire is out; the
// ambulance takes the person to the clinic (with no clinic, they are helped on the spot). Between calls the
// vehicles drive about near their fire station or clinic.
export const isEmergency = meta => !!meta && meta.kind === 'mover' && (meta.travel || 'road') === 'road' && (meta.emergency === 'fire' || meta.emergency === 'medical');
export const EVENT_HOURS = [8, 21];
const ODDS = { fire: 0.08, medical: 0.15 }; // the chance, each hour of the day, of a new call when none is open
// in a town of TOWN_HOUSES houses or TOWN_PEOPLE people or more (0.77): a smaller town has fewer, down to a fifth,
// so ten people no longer see two or three of them taken ill each day
const TOWN_HOUSES = 20, TOWN_PEOPLE = 40;
export function eventOdds(ctx, edges) {
  const scale = (n, full) => Math.max(0.2, Math.min(1, n / full));
  const people = (ctx.people || []).length;
  return { fire: ODDS.fire * scale(houses(ctx, edges).length, TOWN_HOUSES), medical: ODDS.medical * scale(people, TOWN_PEOPLE) };
}
const SPRAY = 15;       // seconds of water to put a fire out
const BURN = 240;       // a fire nobody comes to burns out by itself after this many seconds
const SMOKE = 20;       // seconds of smoke after the fire is out
const LOAD = 3;         // seconds to help someone into the ambulance, or out of it
const CALL_MAX = 200;   // seconds to reach a call before giving up on it
const NEAR_BASE = 20;   // between calls, a vehicle farther than this from its base heads back

// The shortest way from the end of edge `from` to an edge in `goals` (a Set), as the list of edges to drive,
// or null. Turning round only at dead ends, as the movers do.
export function routeTo(from, goals) {
  const dist = new Map(), back = new Map(), heap = [];
  const push = (e, d) => { heap.push([d, e]); let i = heap.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (heap[j][0] <= heap[i][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let k = i; if (l < heap.length && heap[l][0] < heap[k][0]) k = l; if (r < heap.length && heap[r][0] < heap[k][0]) k = r; if (k === i) break; [heap[i], heap[k]] = [heap[k], heap[i]]; i = k; } } return top; };
  const outs = e => { const o = e.to.edges.filter(x => x !== e.reverse); return o.length ? o : [e.reverse || e]; };
  for (const o of outs(from)) if (!dist.has(o)) { dist.set(o, o.len); back.set(o, null); push(o, o.len); }
  let seen = 0;
  while (heap.length && seen++ < 20000) {
    const [d, e] = pop();
    if (d > dist.get(e)) continue;
    if (goals.has(e)) { const path = []; for (let x = e; x; x = back.get(x)) path.unshift(x); return path; }
    for (const o of outs(e)) { const nd = d + o.len; if (!dist.has(o) || nd < dist.get(o) - 1e-9) { dist.set(o, nd); back.set(o, e); push(o, nd); } }
  }
  return null;
}
// The edges a vehicle can stop on beside `to` ({ cx, cz }): far enough along each to stop in time when it comes in
// at full speed, or, where there is no such edge, any
const ROOM = 2;
function stopEdges(edges, to) {
  const all = edges.filter(e => dropAlong(e, to, true) !== null);
  const roomy = all.filter(e => dropAlong(e, to, true) >= ROOM);
  return new Set(roomy.length ? roomy : all);
}
// Braking as hard as a vehicle on a call may (cells/s²)
const BRAKE = 3.5;

// Drive toward `to`: once on each road, set the turns at its end along the shortest way. Returns the t on this
// edge to stop at, or null while not yet beside it.
export function drive(m, to, edges, stop) {
  if (!m.goals || m.goalsFor !== to) { m.goals = stopEdges(edges, to); m.goalsFor = to; m.steered = null; }
  const s = dropAlong(m.edge, to, true);
  if (stop && s !== null && (m.callAt === to || s - m.t > (m.v * m.v) / (2 * BRAKE) + 0.15)) { m.callAt = to; return s; }
  if (m.steered !== m.edge && m.next && m.next.from === m.edge.to) {
    m.steered = m.edge;
    const path = routeTo(m.edge, m.goals);
    if (path) { m.next = path[0]; if (path[1]) m.next2 = path[1]; else if (m.next2 && m.next2.from !== m.next.to) m.next2 = m.next.to.edges.find(o => o !== m.next.reverse) || m.next.reverse || m.next; }
  }
  return null;
}

// The open calls and what came of them. One per scene, kept by the engine.
export function createEvents() {
  return { fires: new Map(), ill: new Map(), slot: null, counts: { fires: 0, putOut: 0, burntOut: 0, ill: 0, toClinic: 0, helped: 0 } };
}

// Houses a fire engine can stop beside
const houses = (ctx, edges) => [...ctx.places.values()].filter(pl => pl.spots.home && edges.some(e => dropAlong(e, pl, true) !== null)).sort((a, b) => (a.id < b.id ? -1 : 1));
// People out walking (not on the road) an ambulance can stop beside
const walkers = (ctx, edges) => ctx.people.filter(p => p.visible && p.state === 'walk' && !p.with && !ctx.roadAt(Math.floor(p.x), Math.floor(p.z)) && edges.some(e => dropAlong(e, { cx: p.x, cz: p.z }, true) !== null)).sort((a, b) => (a.id < b.id ? -1 : 1));

// Start a fire at house placeId (or one picked by k); returns the place id or null
export function startFire(ev, ctx, edges, placeId = null, k = 0) {
  let pl = placeId ? ctx.places.get(placeId) : null;
  if (placeId && (!pl || !pl.spots.home)) return null;
  if (!pl) { const list = houses(ctx, edges).filter(h => !ev.fires.has(h.id)); if (!list.length) return null; pl = list[k % list.length]; }
  if (ev.fires.has(pl.id)) return null;
  ev.fires.set(pl.id, { place: pl.id, cx: pl.cx, cz: pl.cz, t: 0, spray: 0, out: false, outT: 0, crew: null });
  ev.counts.fires++;
  pl.burning = true;
  evacuate(pl.id, ctx);
  return pl.id;
}
// Someone (personId, or one picked by k) is taken ill; returns the person id or null
export function takeIll(ev, ctx, edges, personId = null, k = 0) {
  let p = personId ? ctx.byId.get(personId) : null;
  if (personId && (!p || !p.visible || p.state === 'ride' || p.state === 'sick')) return null;
  if (!p) { const list = walkers(ctx, edges); if (!list.length) return null; p = list[k % list.length]; }
  fallIll(p, ctx);
  ev.ill.set(p.id, { person: p.id, crew: null });
  ev.counts.ill++;
  return p.id;
}

function endCall(m, done) {
  m.call = null; m.callHold = null; m.callAt = null; m.goals = null; m.goalsFor = null;
  if (done) m.calls = (m.calls || 0) + 1;
}

// One step of the events. crews: [{ id, m, kind: 'fire' | 'medical' }]. Sets m.callHold (a t to stop at) or null.
export function stepEvents(ev, crews, ctx, dt, edges, seed) {
  const has = { fire: crews.some(c => c.kind === 'fire'), medical: crews.some(c => c.kind === 'medical') };
  // New calls, at most one open of each kind, rolled once each hour of the day while the clock runs
  const slot = Math.floor((ctx.day || 0) * 24 + ctx.hour);
  if (ev.slot === null) ev.slot = slot;
  if (slot !== ev.slot) {
    ev.slot = slot;
    if (ctx.rate > 0 && ctx.hour >= EVENT_HOURS[0] && ctx.hour < EVENT_HOURS[1]) {
      const roll = what => (hashString(`${seed}|${what}|${slot}`) % 1000) / 1000;
      const pick = what => hashString(`${seed}|${what}-pick|${slot}`);
      const odds = eventOdds(ctx, edges);
      if (has.fire && !ev.fires.size && roll('fire') < odds.fire) startFire(ev, ctx, edges, null, pick('fire'));
      if (has.medical && !ev.ill.size && roll('ill') < odds.medical) takeIll(ev, ctx, edges, null, pick('ill'));
    }
  }
  // Fires burn; a fire with nobody coming burns out by itself, then smokes a while
  for (const [id, f] of ev.fires) {
    const pl = ctx.places.get(id);
    if (!pl) { ev.fires.delete(id); continue; }
    f.t += dt;
    if (!f.out && f.t > BURN) { f.out = true; f.burnt = true; ev.counts.burntOut++; }
    if (f.out) { f.outT += dt; if (f.outT > SMOKE) { ev.fires.delete(id); pl.burning = false; continue; } }
    pl.burning = !f.out;
  }
  // Someone ill who got up again, or went, is no longer waiting
  for (const [id, c] of ev.ill) {
    const p = ctx.byId.get(id);
    if (!p || (p.state !== 'sick' && !(p.state === 'ride' && p.rideMode === 'ambulance'))) ev.ill.delete(id);
  }
  // A vehicle taken away leaves its call open for another
  const ids = new Set(crews.map(c => c.id));
  for (const f of ev.fires.values()) if (f.crew && !ids.has(f.crew)) f.crew = null;
  for (const s of ev.ill.values()) if (s.crew && !ids.has(s.crew)) s.crew = null;
  for (const c of crews) {
    const m = c.m;
    if (m.vBase === undefined) m.vBase = m.vmax;
    m.callHold = null;
    // Answer a call nobody is answering yet
    if (!m.call) {
      if (c.kind === 'fire') { for (const f of ev.fires.values()) if (!f.out && !f.crew) { f.crew = c.id; m.call = { kind: 'fire', id: f.place, to: { cx: f.cx, cz: f.cz }, phase: 'go', t: 0 }; break; } }
      else for (const s of ev.ill.values()) if (!s.crew) { const p = ctx.byId.get(s.person); if (!p) continue; s.crew = c.id; m.call = { kind: 'medical', id: p.id, to: { cx: p.x, cz: p.z }, phase: 'go', t: 0 }; break; }
    }
    const call = m.call;
    if (!call) {
      m.vmax = m.vBase; m.urgent = false;
      // Between calls: back toward the base when far from it
      const base = baseOf(c, ctx);
      if (base && Math.hypot(base.cx - c.x, base.cz - c.z) > NEAR_BASE) drive(m, base, edges, false);
      else { m.goals = null; m.goalsFor = null; }
      continue;
    }
    call.t += dt;
    m.urgent = call.phase === 'go' || call.phase === 'carry';
    m.vmax = m.vBase * (m.urgent ? 1.3 : 1);
    if (call.kind === 'fire') {
      const f = ev.fires.get(call.id);
      if (!f || f.out) { endCall(m, c); continue; }
      if (call.phase === 'go') {
        if (call.t > CALL_MAX) { f.crew = null; endCall(m); continue; }
        const s = drive(m, call.to, edges, true);
        if (s === null) continue;
        m.callHold = s;
        if (Math.abs(m.t - s) < 0.12 && m.v < 0.05) { call.phase = 'work'; call.t = 0; }
        continue;
      }
      // Putting it out
      m.callHold = m.t;
      f.spray += dt;
      if (f.spray >= SPRAY) { f.out = true; f.putOut = true; ev.counts.putOut++; endCall(m, c); }
      continue;
    }
    // The ambulance
    const p = ctx.byId.get(call.id);
    if (call.phase === 'go' || call.phase === 'help') {
      if (!p || p.state !== 'sick') { const s = ev.ill.get(call.id); if (s) s.crew = null; endCall(m); continue; }
      if (call.phase === 'go') {
        if (call.t > CALL_MAX) { ev.ill.get(call.id).crew = null; endCall(m); continue; }
        const s = drive(m, call.to, edges, true);
        if (s === null) continue;
        m.callHold = s;
        if (Math.abs(m.t - s) < 0.12 && m.v < 0.05) { call.phase = 'help'; call.t = 0; }
        continue;
      }
      m.callHold = m.t;
      if (call.t < LOAD) continue;
      const clinic = clinicOf(ctx, edges, c);
      if (!clinic) { ev.ill.delete(p.id); helpUp(p, ctx); ev.counts.helped++; endCall(m, c); continue; }
      boardAmbulance(p, c.id);
      m.riders = [...(m.riders || []), p.id];
      call.phase = 'carry'; call.t = 0; call.clinic = clinic.id; call.to = clinic;
      continue;
    }
    // On the way to the clinic, and helping them in
    const clinic = ctx.places.get(call.clinic);
    if (!p || p.state !== 'ride') { m.riders = (m.riders || []).filter(r => r !== call.id); ev.ill.delete(call.id); endCall(m); continue; }
    if (!clinic || (call.phase === 'carry' && call.t > CALL_MAX)) { dropRiders(m, ctx, c.x, c.z); ev.ill.delete(call.id); endCall(m); continue; }
    if (call.phase === 'carry') {
      const s = drive(m, clinic, edges, true);
      if (s === null) continue;
      m.callHold = s;
      if (Math.abs(m.t - s) < 0.12 && m.v < 0.05) { call.phase = 'unload'; call.t = 0; }
      continue;
    }
    m.callHold = m.t;
    if (call.t < LOAD) continue;
    m.riders = (m.riders || []).filter(r => r !== p.id);
    admit(p, clinic, ctx);
    ev.ill.delete(p.id);
    ev.counts.toClinic++;
    endCall(m, c);
  }
}
// Where a vehicle waits between calls: the nearest fire station for a fire engine, the nearest clinic for an ambulance
function baseOf(c, ctx) {
  let best = null, bd = Infinity;
  for (const pl of ctx.places.values()) {
    if (c.kind === 'fire' ? pl.name !== 'fire-station' : !(pl.jobs && pl.jobs.includes('doctor'))) continue;
    const d = Math.hypot(pl.cx - c.x, pl.cz - c.z);
    if (d < bd - 1e-9) { bd = d; best = pl; }
  }
  return best;
}
// The nearest clinic the ambulance can stop beside, or null
function clinicOf(ctx, edges, c) {
  let best = null, bd = Infinity;
  for (const pl of ctx.places.values()) {
    if (!(pl.jobs && pl.jobs.includes('doctor')) || !Object.keys(pl.spots).length || !edges.some(e => dropAlong(e, pl, true) !== null)) continue;
    const d = Math.hypot(pl.cx - c.x, pl.cz - c.z);
    if (d < bd - 1e-9) { bd = d; best = pl; }
  }
  return best;
}
