// Rails and trains (0.31). Pure math, no rendering (no THREE).
// Rails are one cell wide straight lines along x or z, stored like width-1 roads ({ from, to }), so the rail
// network (nodes at ends, corners and crossings; one edge per direction) comes from the same buildNetwork as roads.
// A train runs on the center line of the rails. Its cars follow the head along the exact path it took, so a train
// bends through a corner car by car. At a dead end it waits, then drives back the other way (the cars keep their
// order on the track, so the locomotive ends up at the back, like a real push-pull train).
// Trains stop beside parts with meta.railStop (a station), slow down for corners, keep clear of other trains,
// and close level crossings (where a rail crosses a road) while they pass.
import { buildNetwork, roadCells } from '../roads/roads.js';

const A = 0.9;        // acceleration (cells/s²)
const B = 1.1;        // comfortable braking (cells/s²)
const V_TURN = 0.9;   // speed through a corner (cells/s)
const DWELL = 4;      // seconds at a station
const END_WAIT = 2.5; // seconds at a dead end before going back
const CLOSE_AHEAD = 7; // a crossing closes when a train head is this close (cells)

export const railAxis = r => (Math.abs(r.to[0] - r.from[0]) >= Math.abs(r.to[1] - r.from[1]) ? 'x' : 'z');
export const railsWithAxis = rails => rails.map(r => ({ from: [...r.from], to: [...r.to], width: 1, axis: railAxis(r) }));
export function railCellsOf(r, w, d) { return roadCells({ ...r, width: 1, axis: railAxis(r) }, w, d); }
export function buildRailNetwork(rails) { return buildNetwork(railsWithAxis(rails)); }

// Point on an edge's center line
const at = (e, t) => ({ x: e.from.x + e.dx * t, z: e.from.z + e.dz * t });

// Level crossings: every point where a rail crosses a road at a right angle.
// { x, z, railAxis, roadHalf (half the road width), roadAxis }
export function levelCrossings(rails, roads) {
  const out = [];
  for (const r of railsWithAxis(rails)) {
    const i = r.axis === 'x' ? 0 : 1, j = 1 - i;
    const lo = Math.min(r.from[i], r.to[i]), hi = Math.max(r.from[i], r.to[i]);
    for (const road of roads) {
      if (road.axis === r.axis) continue;
      const c = road.from[i]; // the road's center line across the rail
      const rlo = Math.min(road.from[j], road.to[j]), rhi = Math.max(road.from[j], road.to[j]);
      const rc = r.from[j];
      if (c > lo && c < hi && rc > rlo && rc < rhi) {
        const p = i === 0 ? { x: c, z: rc } : { x: rc, z: c };
        if (!out.some(o => Math.abs(o.x - p.x) < 1e-6 && Math.abs(o.z - p.z) < 1e-6)) out.push({ ...p, railAxis: r.axis, roadAxis: road.axis, roadHalf: road.width / 2 });
      }
    }
  }
  return out;
}

// Rails may cross a road only at a right angle; a rail along a road is refused
export function railOverRoad(rail, roads, w, d) {
  const ax = railAxis(rail);
  const cells = new Set(railCellsOf(rail, w, d).map(([x, z]) => `${x},${z}`));
  for (const road of roads) {
    if (road.axis !== ax) continue;
    if (roadCells(road, w, d).some(([x, z]) => cells.has(`${x},${z}`))) return true;
  }
  return false;
}

// Nearest point on the rail network: { edge, t, dist }
// dir: a heading to prefer between the two ways along the same rail
export function nearestRail(net, gx, gz, dir = null) {
  let best = null, bd = Infinity;
  for (const e of net.edges) {
    const t = Math.max(0, Math.min(e.len, (gx - e.from.x) * e.dx + (gz - e.from.z) * e.dz));
    const p = at(e, t);
    const dd = Math.hypot(p.x - gx, p.z - gz);
    const same = best && Math.abs(dd - bd) < 1e-6 && best.edge.reverse === e;
    if (dd < bd - 1e-6 || (same && dir && e.dx * dir[0] + e.dz * dir[1] > best.edge.dx * dir[0] + best.edge.dz * dir[1])) { bd = Math.min(bd, dd); best = { edge: e, t, dist: dd }; }
  }
  return best;
}

const outsOf = e => e.to.edges.filter(o => o !== e.reverse);
// Next edge at the end of e: straight on more often than turning; null at a dead end
function pickNextRail(e, rng) {
  const outs = outsOf(e);
  if (!outs.length) return null;
  const straight = outs.find(o => o.dx === e.dx && o.dz === e.dz);
  if (straight && (outs.length === 1 || rng() < 0.65)) return straight;
  const turns = outs.filter(o => o !== straight);
  return turns.length ? turns[Math.floor(rng() * turns.length) % turns.length] : straight;
}

// Cars of a train part: the direct children marked userData.car with userData.length; otherwise the whole part is one car.
export function carsOf(obj, len) {
  const cars = obj ? obj.children.filter(c => c.userData && c.userData.car) : [];
  if (!cars.length) return { list: [{ obj, length: len }], whole: true };
  return { list: cars.map(c => ({ obj: c, length: Number.isFinite(c.userData.length) ? c.userData.length : 2 })), whole: false };
}
export const GAP = 0.12; // between cars
export const trainLength = lengths => lengths.reduce((a, b) => a + b, 0) + GAP * Math.max(0, lengths.length - 1);

// The path the head took, newest last: [{ edge, t0, t1 }]. Point s cells behind the head.
export function pointBehind(m, s) {
  const h = m.hist;
  for (let i = h.length - 1; i >= 0; i--) {
    const seg = h[i], L = seg.t1 - seg.t0;
    if (s <= L + 1e-9 || i === 0) {
      const t = seg.t1 - s; // may run past the oldest piece (only right after seating)
      const p = at(seg.edge, Math.max(-0.5, t));
      return { x: p.x, z: p.z, dx: seg.edge.dx, dz: seg.edge.dz };
    }
    s -= L;
  }
  return { x: 0, z: 0, dx: 0, dz: 1 };
}
function trim(m, keep) {
  let total = 0;
  for (let i = m.hist.length - 1; i >= 0; i--) {
    const seg = m.hist[i];
    total += seg.t1 - seg.t0;
    if (total >= keep) {
      seg.t0 = Math.max(seg.t0, seg.t1 - (seg.t1 - seg.t0 - (total - keep)));
      m.hist = m.hist.slice(i);
      return;
    }
  }
}
const histLen = m => m.hist.reduce((a, s) => a + (s.t1 - s.t0), 0);

// Moves the head d cells along the track (no stops); returns how far it got
function advance(m, d) {
  let left = d;
  while (left > 1e-9) {
    const e = m.edge, room = e.len - m.t;
    if (left <= room) { m.t += left; m.hist[m.hist.length - 1].t1 = m.t; left = 0; break; }
    m.t = e.len; m.hist[m.hist.length - 1].t1 = m.t; left -= room;
    const f = m.next && m.next.from === e.to ? m.next : pickNextRail(e, m.rng);
    if (!f) break;
    m.prevAxis = e.axis; m.turnOdo = e.axis !== f.axis ? 0 : m.turnOdo;
    m.edge = f; m.t = 0; m.hist.push({ edge: f, t0: 0, t1: 0 });
    m.next = pickNextRail(f, m.rng);
  }
  return d - left;
}

// Puts a train on the track near (x, z) with its head facing the way of the nearest edge
export function seatTrain(m, net, x, z, dir = null) {
  const hit = nearestRail(net, x, z, dir);
  if (!hit) return false;
  m.edge = hit.edge; m.t = hit.t; m.v = 0; m.a = 0;
  m.hist = [{ edge: m.edge, t0: m.t, t1: m.t }];
  m.dwell = 0; m.wait = 0; m.served = null; m.odo = 0; m.turnOdo = 99; m.blocked = 0;
  m.next = pickNextRail(m.edge, m.rng);
  // Build the path behind the head: back along the track as far as the train is long
  let need = m.len, e = m.edge, t = m.t;
  const back = [];
  while (need > 1e-9) {
    const take = Math.min(need, t);
    back.unshift({ edge: e, t0: t - take, t1: t });
    need -= take;
    if (need <= 1e-9) break;
    const ins = e.from.edges.filter(o => o !== e).map(o => o.reverse).filter(Boolean);
    const p = ins.find(o => o.dx === e.dx && o.dz === e.dz) || ins[0];
    if (!p) break;
    e = p; t = p.len;
  }
  m.hist = back.length ? back : m.hist;
  // Short of room behind (a dead end): pull the head forward
  if (need > 1e-9) advance(m, need);
  return true;
}

// Car centers: { x, z, heading } for each car, head first (or reversed order when the train has turned back)
export function carPoses(m, lengths) {
  const out = [];
  let s = 0;
  const order = m.flip ? [...lengths.keys()].reverse() : [...lengths.keys()];
  const poses = new Array(lengths.length);
  for (const k of order) {
    const L = lengths[k];
    const front = pointBehind(m, s + L * 0.18), rear = pointBehind(m, s + L * 0.82), mid = pointBehind(m, s + L / 2);
    let h = Math.atan2(front.x - rear.x, front.z - rear.z);
    if (!Number.isFinite(h) || (front.x === rear.x && front.z === rear.z)) h = Math.atan2(mid.dx, mid.dz);
    poses[k] = { x: (front.x + rear.x) / 2, z: (front.z + rear.z) / 2, heading: m.flip ? h + Math.PI : h };
    s += L + GAP;
  }
  for (const p of poses) out.push(p);
  return out;
}
export function trainHead(m) {
  const p = at(m.edge, m.t);
  return { x: p.x, z: p.z, heading: Math.atan2(m.edge.dx, m.edge.dz) };
}

// Points along a train every half cell, from the head back
export function trainPoints(m) {
  const pts = [];
  for (let s = 0; s <= m.len + 1e-6; s += 0.5) pts.push(pointBehind(m, s));
  return pts;
}

// Turns the train around: the old tail becomes the head
function turnBack(m) {
  trim(m, m.len);
  m.hist = m.hist.slice().reverse().map(s => ({ edge: s.edge.reverse || s.edge, t0: s.edge.len - s.t1, t1: s.edge.len - s.t0 }));
  const last = m.hist[m.hist.length - 1];
  m.edge = last.edge; m.t = last.t1;
  m.next = pickNextRail(m.edge, m.rng);
  m.flip = !m.flip;
  m.served = null; // the same station again on the way back
  m.v = 0; m.a = 0; m.blocked = 0; m.turnOdo = 0;
}

// Stops: [{ id, x, z, axis }] (a station's middle, projected onto the rails beside it)
// Distance from the head to where the head should stop so the train's middle stands at the stop, or Infinity
function stopAhead(m, stops) {
  let best = Infinity, which = null;
  const look = (e, base) => {
    if (!e) return;
    for (const s of stops) {
      if (s.axis !== e.axis || s.id === m.served) continue;
      const along = (s.x - e.from.x) * e.dx + (s.z - e.from.z) * e.dz;
      const lat = Math.abs((s.x - e.from.x) * e.dz - (s.z - e.from.z) * e.dx);
      if (lat > 0.05 || along < -0.01 || along > e.len + 0.01) continue;
      const d = base + along + m.len / 2 - m.t;
      if (d > -0.05 && d < best) { best = d; which = s.id; }
    }
  };
  look(m.edge, 0);
  if (m.next) look(m.next, m.edge.len);
  return { d: best, id: which };
}

// Distance to the end of the track ahead (two edges of look-ahead), or Infinity
function endAhead(m) {
  if (!m.next) return m.edge.len - m.t;
  const after = outsOf(m.next).length;
  if (!after) return m.edge.len - m.t + m.next.len;
  return Infinity;
}

// One step of every train. ctx: { stops, blocked: [{x,z}] (level crossings with a car on them), rng }
export function stepTrains(list, dt, ctx) {
  if (dt <= 0) return;
  const pts = new Map(list.map(m => [m, trainPoints(m)]));
  for (const m of list) {
    m.odo = m.odo || 0;
    if (m.served && m.odo - (m.servedOdo || 0) > m.len + 3) m.served = null;
    // Waiting: at a station, or at a dead end before turning back
    if (m.dwell > 0) { m.dwell -= dt; m.v = 0; m.a = 0; if (m.dwell <= 0) { m.dwell = 0; if (m.endWait) { m.endWait = false; turnBack(m); } } continue; }
    const head = at(m.edge, m.t);
    const dx = m.edge.dx, dz = m.edge.dz;
    let room = Infinity;
    // The end of the line
    const end = endAhead(m);
    room = Math.min(room, end);
    // A station
    const st = stopAhead(m, ctx.stops || []);
    if (st.d < room) room = st.d;
    // Another train ahead on the same line
    let trainAhead = false;
    for (const [o, op] of pts) {
      if (o === m) continue;
      for (const p of op) {
        const s = (p.x - head.x) * dx + (p.z - head.z) * dz, lat = Math.abs((p.x - head.x) * dz - (p.z - head.z) * dx);
        if (s > 0.05 && lat < 0.6 && s - 1.2 < room) { room = Math.max(0, s - 1.2); trainAhead = true; }
      }
    }
    // A level crossing with a car still on it, ahead and not yet reached
    for (const c of ctx.blocked || []) {
      const s = (c.x - head.x) * dx + (c.z - head.z) * dz, lat = Math.abs((c.x - head.x) * dz - (c.z - head.z) * dx);
      if (lat < 0.3 && s > 1.2 && s - 1.6 < room) room = s - 1.6;
    }
    // Speed: up to its top speed, slower for corners, never more than it can stop in
    let vt = m.vmax;
    const k = m.next && m.next.axis !== m.edge.axis;
    if (k) vt = Math.min(vt, Math.sqrt(V_TURN * V_TURN + 2 * B * Math.max(0, m.edge.len - m.t)));
    if ((m.turnOdo || 0) < m.len) vt = Math.min(vt, V_TURN);
    if (Number.isFinite(room)) vt = Math.min(vt, Math.sqrt(2 * B * Math.max(0, room - 0.02)));
    let v = m.v < vt ? Math.min(vt, m.v + A * dt) : Math.max(vt, m.v - B * 2.5 * dt);
    if (Number.isFinite(room)) v = Math.min(v, Math.max(0, room) / dt);
    const d = v * dt;
    const moved = advance(m, d);
    m.a = (moved / dt - m.v) / dt;
    m.v = moved / dt;
    m.odo += moved;
    m.turnOdo = (m.turnOdo || 0) + moved;
    trim(m, m.len + 2);
    // Arrived?
    if (m.v < 0.02) {
      if (st.id && st.d - moved < 0.06) { m.dwell = DWELL; m.served = st.id; m.servedOdo = m.odo; m.stopsMade = (m.stopsMade || 0) + 1; continue; }
      if (end - moved < 0.06) { m.dwell = END_WAIT; m.endWait = true; continue; }
      if (trainAhead) {
        m.blocked = (m.blocked || 0) + dt;
        // Face to face on one line: the one that waited long enough turns back
        if (m.blocked > 3 + (m.patience || 0)) { m.blocked = 0; turnBack(m); }
      }
    } else m.blocked = 0;
  }
}

// Is this crossing closed? A train on it, or a train head coming toward it
export function crossingClosed(c, trains) {
  for (const m of trains) {
    const head = at(m.edge, m.t);
    const dx = m.edge.dx, dz = m.edge.dz;
    const s = (c.x - head.x) * dx + (c.z - head.z) * dz, lat = Math.abs((c.x - head.x) * dz - (c.z - head.z) * dx);
    if (lat < 0.3 && s > -0.5 && s < CLOSE_AHEAD && (m.v > 0.05 || s < c.roadHalf + 2.5)) return true;
    for (const p of trainPoints(m)) {
      if (Math.abs(p.x - c.x) < (c.railAxis === 'x' ? c.roadHalf + 0.7 : 0.3) && Math.abs(p.z - c.z) < (c.railAxis === 'z' ? c.roadHalf + 0.7 : 0.3)) return true;
    }
  }
  return false;
}

// For a road mover: the t on its edge where it must stop before a closed crossing (like pedestrianHold)
export function crossingHold(m, closed) {
  let hold = Infinity;
  const look = (e, base) => {
    if (!e) return;
    for (const c of closed) {
      if (c.roadAxis !== e.axis) continue;
      const s = (c.x - e.from.x) * e.dx + (c.z - e.from.z) * e.dz;
      const lat = Math.abs((c.x - e.from.x) * e.dz - (c.z - e.from.z) * e.dx);
      if (lat > 0.1 || s < -0.6 || s > e.len + 0.6) continue;
      const stop = base + s - 0.5 - 0.55 - m.len / 2; // the near rail edge, a little gap, half the car
      if (stop < m.t - 0.05 || stop > m.t + 12) continue; // already on it: drive on
      hold = Math.min(hold, stop);
    }
  };
  look(m.edge, 0);
  look(m.next, m.edge.len);
  return hold;
}

// Stops for stations: the middle of each railStop part, moved onto the rail line beside it (within 1.6 cells of
// its long side and parallel to it). parts: [{ id, at: [x, z], fw, fd }]
export function stationStops(parts, net) {
  const out = [];
  for (const p of parts) {
    const cx = p.at[0] + p.fw / 2, cz = p.at[1] + p.fd / 2;
    const axis = p.fw >= p.fd ? 'x' : 'z';
    let best = null, bd = Infinity;
    for (const e of net.edges) {
      if (e.axis !== axis || e.dx + e.dz < 0) continue;
      const along = (cx - e.from.x) * e.dx + (cz - e.from.z) * e.dz;
      if (along < 0 || along > e.len) continue;
      const lat = Math.abs((cx - e.from.x) * e.dz - (cz - e.from.z) * e.dx);
      const reach = (axis === 'x' ? p.fd : p.fw) / 2 + 1.6;
      if (lat <= reach && lat < bd) { bd = lat; const q = at(e, along); best = { id: p.id, x: q.x, z: q.z, axis }; }
    }
    if (best) out.push(best);
  }
  return out;
}
