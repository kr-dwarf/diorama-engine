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
const SIGNAL_GAP = 0.35; // a train stops this far before a junction when its signal is red
const RED_GIVE_UP = 6;   // seconds at a red signal, with the trains in the way stuck too, before a train turns back
export const BRIDGE_MAX = 8; // the longest stretch of water a rail bridge can span (cells)

export const railAxis = r => (Math.abs(r.to[0] - r.from[0]) >= Math.abs(r.to[1] - r.from[1]) ? 'x' : 'z');
export const railsWithAxis = rails => rails.map(r => ({ from: [...r.from], to: [...r.to], width: 1, axis: railAxis(r) }));
export function railCellsOf(r, w, d) { return roadCells({ ...r, width: 1, axis: railAxis(r) }, w, d); }
export function buildRailNetwork(rails) { return buildNetwork(railsWithAxis(rails)); }

// Point on an edge's center line
const at = (e, t) => ({ x: e.from.x + e.dx * t, z: e.from.z + e.dz * t });

// Round corners (0.55): where exactly two rails meet at a right angle (an L), the track bends on a quarter circle
// through the corner cell instead of a sharp right angle, and trains follow it. Crossings and junctions stay square.
export const isCorner = n => !!n && n.edges.length === 2 && n.edges[0].axis !== n.edges[1].axis;
const CORNER = 0.5; // the bend starts this far before the corner node (half a cell), radius 0.5
// Point and heading on the bend at node P, coming in along (ax, az) and going out along (bx, bz); u from -0.5 to 0.5
function bendAt(P, ax, az, bx, bz, u) {
  const th = (u / CORNER + 1) * Math.PI / 4;
  const cx = P.x - CORNER * ax + CORNER * bx, cz = P.z - CORNER * az + CORNER * bz;
  const c = Math.cos(th), s = Math.sin(th);
  return { x: cx - CORNER * bx * c + CORNER * ax * s, z: cz - CORNER * bz * c + CORNER * az * s, dx: bx * s + ax * c, dz: bz * s + az * c };
}
// Point and heading t cells along edge e, rounded at corners
export function trackPoint(e, t) {
  if (t > e.len - CORNER && t <= e.len && isCorner(e.to)) {
    const f = e.to.edges.find(o => o !== e.reverse);
    if (f) return bendAt(e.to, e.dx, e.dz, f.dx, f.dz, t - e.len);
  }
  if (t < CORNER && t >= 0 && isCorner(e.from)) {
    const g = e.from.edges.find(o => o !== e);
    if (g) return bendAt(e.from, -g.dx, -g.dz, e.dx, e.dz, t);
  }
  const p = at(e, t);
  return { x: p.x, z: p.z, dx: e.dx, dz: e.dz };
}

// Joining a new rail to the rails near its ends (0.55). People often start the next stretch one cell past a corner
// or stop one cell short of another rail; before, that left two dead ends side by side. For each end of the new
// rail r that is not on a rail yet:
// - the cell straight ahead is on a rail: the end reaches into it (a corner, a T, or two lines that touch);
// - a rail of the other direction ends in the cell beside it, pointing at it: that rail reaches over to make a corner;
// - a rail of the other direction ends diagonally ahead: both reach into the cell where they meet, making a corner.
// Gives back { rail, changed: [{ index, rail }] } with the rails as they would be (nothing is changed here).
export function joinNearEnds(r, rails) {
  const ax = railAxis(r), i = ax === 'x' ? 0 : 1, j = 1 - i;
  const list = railsWithAxis(rails);
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  const onRail = (x, z) => list.some(q => {
    const qi = q.axis === 'x' ? 0 : 1, qj = 1 - qi, p = [x, z];
    return near(p[qj], q.from[qj]) && p[qi] >= Math.min(q.from[qi], q.to[qi]) - 1e-6 && p[qi] <= Math.max(q.from[qi], q.to[qi]) + 1e-6;
  });
  const out = { from: [...r.from], to: [...r.to] };
  const changed = new Map();
  for (const key of ['from', 'to']) {
    const E = out[key], other = out[key === 'from' ? 'to' : 'from'];
    if (onRail(E[0], E[1])) continue;
    const u = Math.sign(E[i] - other[i]) || 1; // outward along the new rail
    const ahead = [...E]; ahead[i] += u;
    if (onRail(ahead[0], ahead[1])) { out[key] = ahead; continue; }
    let done = false;
    for (let k = 0; k < list.length && !done; k++) {
      const q = changed.get(k) ? { ...changed.get(k), axis: list[k].axis } : list[k];
      if (q.axis === ax) continue;
      for (const qk of ['from', 'to']) {
        const Q = q[qk], qo = q[qk === 'from' ? 'to' : 'from'];
        const w = Math.sign(Q[j] - qo[j]) || 1; // outward along that rail (its axis is j)
        // Beside: that rail's end, one step on, lands on E
        if (near(Q[i], E[i]) && near(Q[j] + w, E[j])) {
          const nq = { from: [...q.from], to: [...q.to] }; nq[qk] = [...E]; changed.set(k, nq); done = true; break;
        }
        // Diagonal: both meet one step on from each end
        if (near(Q[i], E[i] + u) && near(Q[j] + w, E[j])) {
          const G = [...E]; G[i] += u;
          if (onRail(G[0], G[1])) continue;
          const nq = { from: [...q.from], to: [...q.to] }; nq[qk] = G; changed.set(k, nq); out[key] = [...G]; done = true; break;
        }
      }
    }
  }
  return { rail: out, changed: [...changed].map(([index, rail]) => ({ index, rail })) };
}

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
      return trackPoint(seg.edge, Math.max(-0.5, t));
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
    m.cleared = null; m.red = null;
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
  m.cleared = null; m.red = null; m.claim = null; m.redWait = 0;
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
  const p = trackPoint(m.edge, m.t);
  return { x: p.x, z: p.z, heading: Math.atan2(p.dx, p.dz) };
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
  m.cleared = null; m.red = null; m.claim = null; m.redWait = 0;
}

// Is there room to drive back the other way? (not when the line behind ends in less than a cell and a half).
// Works on a copy, so the train itself is left as it is.
function canBackUp(m) {
  const c = { ...m, hist: m.hist.map(s => ({ ...s })), rng: () => 0.5 };
  turnBack(c);
  const blk = blockOf(c.edge);
  const room = deadEnd(blk) ? blk.reduce((a, e) => a + e.len, 0) - c.t : Infinity;
  return room > 1.5;
}

// Signals (0.32). A junction is a node where a train can go more than one way. The track from a junction up to the
// next junction (or the end of the line) is one block. Before a train runs into a junction it looks at the blocks
// it could take: a block with a train coming the other way (or promised to one) is closed. It takes a free block
// (its own pick first, then straight on, then any), or one where trains only run its way, and promises that block
// to itself. With no open block the signal stays red and it waits before the junction. So on a line with a second
// track beside it, two trains going opposite ways take a track each and pass.
export const isJunctionEnd = e => outsOf(e).length >= 2;
const deadEnd = blk => blk.length > 0 && outsOf(blk[blk.length - 1]).length === 0;
export function blockOf(f) {
  const out = [];
  let e = f, n = 0;
  while (e && n++ < 400 && !out.includes(e)) {
    out.push(e);
    const o = outsOf(e);
    if (o.length !== 1) break;
    e = o[0];
  }
  return out;
}
// 'free', 'follow' (only trains going the same way) or 'against'. others: [{ m, pts }]. by: the trains coming the
// other way are added to this list when it is given.
export function blockState(f, me, others, by = null) {
  const blk = blockOf(f);
  const fwd = new Set(blk), rev = new Set(blk.map(e => e.reverse).filter(Boolean));
  let st = 'free';
  const against = o => { if (by && !by.includes(o)) by.push(o); st = 'against'; };
  for (const { m: o, pts } of others) {
    if (o === me) continue;
    let hit = false;
    // A train going toward the end of the line will come back: following it would leave the two face to face
    const back = !!o.endWait || deadEnd(blk) || (o.claim && deadEnd(o.claim));
    if (o.claim) for (const c of o.claim) { if (rev.has(c) || (fwd.has(c) && back)) { against(o); hit = true; break; } if (fwd.has(c) && st === 'free') st = 'follow'; }
    if (hit) { if (!by) return st; continue; }
    scan: for (const p of pts) {
      for (const e of blk) {
        const along = (p.x - e.from.x) * e.dx + (p.z - e.from.z) * e.dz;
        if (along < 0.1 || along > e.len - 0.1) continue;
        if (Math.abs((p.x - e.from.x) * e.dz - (p.z - e.from.z) * e.dx) > 0.3) continue;
        if (back || p.dx * e.dx + p.dz * e.dz <= 0) { against(o); if (!by) return st; break scan; }
        if (st === 'free') st = 'follow';
        break;
      }
    }
  }
  return st;
}
// The block to take at the end of e, or null (red). by: filled with the trains in the way when it is red.
function chooseAtSignal(m, e, others, by = null) {
  const outs = outsOf(e);
  const straight = outs.find(o => o.dx === e.dx && o.dz === e.dz);
  const order = [m.next && m.next.from === e.to ? m.next : null, straight, ...outs].filter((o, i, a) => o && a.indexOf(o) === i);
  let follow = null;
  for (const o of order) {
    const st = blockState(o, m, others);
    if (st === 'free') return o;
    if (st === 'follow' && !follow) follow = o;
  }
  if (follow) return follow;
  if (by) for (const o of order) blockState(o, m, others, by);
  return null;
}
// Signal posts: one before each junction on every track that runs into it. [{ edge, x, z }] (the post stands beside
// the track, half a cell before the junction, on the train's right)
export function railSignals(net) {
  const out = [];
  for (const e of net.edges) {
    if (!isJunctionEnd(e) || e.len < 1) continue;
    const t = e.len - 0.6;
    out.push({ edge: e, x: e.from.x + e.dx * t - e.dz * 0.42, z: e.from.z + e.dz * t + e.dx * 0.42, heading: Math.atan2(e.dx, e.dz) });
  }
  return out;
}
// Signal lamps for drawing (trains decide by themselves): green when a train there has been let through, or when a
// train coming now would find a free block; red while a train waits there or every block ahead has a train in it.
export function signalStates(signals, list) {
  const others = list.map(m => ({ m, pts: trainPoints(m) }));
  const ghost = {};
  return signals.map(sg => {
    const e = sg.edge;
    if (list.some(m => m.red === e)) return false;
    if (list.some(m => m.edge === e && m.cleared === e)) return true;
    return outsOf(e).some(o => blockState(o, ghost, others) === 'free');
  });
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
  const others = list.map(m => ({ m, pts: pts.get(m) }));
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
    // A junction ahead: wait at a red signal, or take the block that is open
    const toEnd = m.edge.len - m.t;
    if (isJunctionEnd(m.edge) && m.cleared !== m.edge && toEnd <= m.v * m.v / (2 * B) + 2) {
      const by = [];
      const f = chooseAtSignal(m, m.edge, others, by);
      if (f) { m.next = f; m.cleared = m.edge; m.claim = blockOf(f); m.red = null; m.redWait = 0; m.redBy = null; }
      else { m.red = m.edge; m.redBy = by; room = Math.min(room, Math.max(0, toEnd - SIGNAL_GAP)); }
    }
    // Another train ahead on the same line
    let trainAhead = false;
    for (const [o, op] of pts) {
      if (o === m) continue;
      for (const p of op) {
        const s = (p.x - head.x) * dx + (p.z - head.z) * dz, lat = Math.abs((p.x - head.x) * dz - (p.z - head.z) * dx);
        if (s > 0.05 && lat < 0.6 && s - 1.2 < room) { room = Math.max(0, s - 1.2); trainAhead = o; }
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
      if (m.red) {
        // Give up only when every train in the way is stuck as well (waiting at a red signal or behind a train):
        // then nobody would ever move, so this one goes back the way it came
        const stuck = (m.redBy || []).every(o => o.red || (o.blocked || 0) > 0);
        m.redWait = stuck ? (m.redWait || 0) + dt : 0;
        if (m.redWait > RED_GIVE_UP + (m.patience || 0) * 2) { turnBack(m); }
        continue;
      }
      if (trainAhead) {
        // Only while the train in front stands still too: one that is moving will clear the way (0.32)
        m.blocked = trainAhead.v > 0.05 || trainAhead.dwell > 0 ? 0 : (m.blocked || 0) + dt;
        // Face to face on one line: the one that waited long enough turns back
        // (unless it has no room to back into: then it waits and the other one goes back)
        if (m.blocked > 3 + (m.patience || 0) && canBackUp(m)) { m.blocked = 0; turnBack(m); }
      }
    } else { m.blocked = 0; if (!m.red) m.redWait = 0; }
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

// Bridges (0.32). A rail may cross water when both its ends are on land and no stretch of water along it is longer
// than BRIDGE_MAX cells. The water stretches of one rail: [{ i0, i1 }] (first and last water cell, counted along
// the rail's axis), or null when the rail cannot be laid there.
export function railWaterRuns(r, w, d, isWater) {
  const ax = railAxis(r);
  const cells = railCellsOf(r, w, d).slice().sort((a, b) => (ax === 'x' ? a[0] - b[0] : a[1] - b[1]));
  if (!cells.length) return [];
  const wet = cells.map(([x, z]) => isWater(x, z));
  if (wet[0] || wet[wet.length - 1]) return null;
  const runs = [];
  for (let k = 0; k < cells.length; k++) {
    if (!wet[k]) continue;
    let e = k;
    while (e + 1 < cells.length && wet[e + 1]) e++;
    if (e - k + 1 > BRIDGE_MAX) return null;
    const at = c => (ax === 'x' ? c[0] : c[1]);
    runs.push({ i0: at(cells[k]), i1: at(cells[e]) });
    k = e;
  }
  return runs;
}

// Bridge spans: [{ axis, c (the center line across), a0, a1 (bank cell centers along), y0, y1 (track height on the
// banks), clear (lowest deck height: the water surface and a little room) }]
export function railBridges(rails, w, d, ground) {
  const out = [];
  for (const r of rails) {
    const runs = railWaterRuns(r, w, d, ground.isWater);
    if (!runs || !runs.length) continue;
    const axis = railAxis(r), c = axis === 'x' ? r.from[1] : r.from[0];
    const pt = a => (axis === 'x' ? [a, c] : [c, a]);
    for (const { i0, i1 } of runs) {
      const a0 = i0 - 0.5, a1 = i1 + 1.5;
      const mid = pt((a0 + a1) / 2);
      out.push({ axis, c, a0, a1, y0: ground.heightAt(...pt(a0)), y1: ground.heightAt(...pt(a1)), clear: ground.waterLevelAt(...mid) + 0.3 });
    }
  }
  return out;
}

// Height of the track at a point: the ground, or the deck where a bridge spans the water. The deck runs straight
// from bank to bank and rises over the water where that line would be too low.
export function bridgeDeckAt(b, a) {
  const f = Math.max(0, Math.min(1, (a - b.a0) / (b.a1 - b.a0)));
  const line = b.y0 + (b.y1 - b.y0) * f;
  const ramp = Math.max(0, Math.min(1, (a - b.a0) / 0.8, (b.a1 - a) / 0.8));
  return line + Math.max(0, b.clear - line) * ramp;
}
export function trackHeight(bridges, heightAt) {
  if (!bridges.length) return heightAt;
  return (x, z) => {
    for (const b of bridges) {
      const along = b.axis === 'x' ? x : z, across = b.axis === 'x' ? z : x;
      if (Math.abs(across - b.c) <= 0.55 && along >= b.a0 && along <= b.a1) return Math.max(heightAt(x, z), bridgeDeckAt(b, along));
    }
    return heightAt(x, z);
  };
}

// Double track (0.32): the rail drawn, a second one beside it (side +1 or -1: across the axis) and a crossover
// at each end, so trains going opposite ways can pass. r: a normalized rail.
export function doubleTrack(r, side) {
  const axis = railAxis(r);
  if (axis === 'x') {
    const z = r.from[1], z2 = z + side, x0 = Math.min(r.from[0], r.to[0]), x1 = Math.max(r.from[0], r.to[0]);
    return { main: r, second: { from: [x0, z2], to: [x1, z2] }, links: [{ from: [x0, z], to: [x0, z2] }, { from: [x1, z], to: [x1, z2] }] };
  }
  const x = r.from[0], x2 = x + side, z0 = Math.min(r.from[1], r.to[1]), z1 = Math.max(r.from[1], r.to[1]);
  return { main: r, second: { from: [x2, z0], to: [x2, z1] }, links: [{ from: [x, z0], to: [x2, z0] }, { from: [x, z1], to: [x2, z1] }] };
}
