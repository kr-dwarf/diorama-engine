// Road mover (bus, car) motion. Pure math, no rendering (no THREE), and no physics engine.
// Speed follows the Intelligent Driver Model (IDM): one smooth rule that blends "speed up toward my cruising speed"
// with "keep a safe, speed-dependent gap to whatever is ahead". Whatever is ahead can be another mover,
// a red light's stop line or a busy crossing; the last two count as a virtual mover standing still.
// Movers drive in the right-hand lane along road-network edges and pick the next edge at each node.
// They slow down before turns and drive through crossings on a curve (see moverPose).
// Each mover has a small temperament (m.style): calmer drivers keep longer gaps and pull away more gently.
import { lanePoint } from '../roads/roads.js';

const A = 1.4;       // comfortable acceleration (cells/s²)
const B = 2.4;       // comfortable braking (cells/s²)
const HARD = 6;      // hardest braking ever used (cells/s²)
const T = 0.8;       // time gap kept to the mover ahead (s)
const S0 = 0.3;      // standing gap (cells), on top of GAP
const GAP = 0.7;     // bumper gap to the mover ahead (cells)
const LINE = 0.25;   // from the crossing edge back to the stop line (cells)
const V_TURN = 1.3;  // speed through a 90° turn (cells/s)
const V_UTURN = 0.9; // speed through a U-turn at a dead end (cells/s)
const WAIT_GHOST = 6;  // seconds movers wait on each other in a ring before one drives through (0.62)
const GHOST_TIME = 4;  // seconds it then drives on without waiting for that one

// Distance from a node to the crossing edge: half the width of the crossing road
function halfAt(n, axis) {
  if (!n.cross) return 0;
  return (axis === 'x' ? n.crossWidth.z : n.crossWidth.x) / 2;
}
const crossHalf = e => halfAt(e.to, e.axis);

// Is the mover inside crossing n? Past the stop line on the way in, or not yet clear of it on the way out
function inBox(m, n) {
  const e = m.edge;
  if (e.to === n && m.t > stopT(e, m.len) + 0.01) return true;
  if (e.from === n && m.t < halfAt(n, e.axis) + m.len / 2 + LINE) return true;
  return false;
}

// Is crossing e.to taken by a mover from another approach (inside it, or committed to entering it)?
// A mover on this same road going the other way (0.62) keeps to its own lane: it does not block the crossing for us,
// even while its tail is still in it. Before, a long vehicle turning round in a short dead end could sit "in" the
// crossing while it waited behind the one coming out, and the two waited on each other for ever.
function boxBusy(m, e, list) {
  const n = e.to;
  return list.find(o => o !== m && o !== m.ghost && o.edge !== e && o.edge !== m.next &&
    (inBox(o, n) || (o.commit === o.edge && o.edge.to === n)));
}

// Is there room past crossing e.to on the next edge? A mover never enters a crossing it cannot leave,
// so a queue never blocks the crossing for the other roads.
function exitBlocked(m, e, list) {
  const f = m.next, n = e.to;
  if (!n.cross || !f) return null;
  const need = halfAt(n, f.axis) + LINE + m.len + GAP * 0.5;
  // Behind one standing still, room for its whole body and the full gap (0.79: with half the gap the longer vehicles
  // stood with their tail in the crossing, holding up the cross road); one still moving off needs only half
  // A convoy vehicle on the move in front of a convoy vehicle is the one it follows, easing off until this one
  // catches up (0.79: the longer army vehicles each waited on the other at the crossing): it makes room as it goes
  // Not into a dead end (a U-turn at the end of the next road): there the one in front comes back towards us
  const deadEnd = turnOf(f, m.next2) === 2;
  return list.find(o => o !== m && o !== m.ghost && o.edge === f && o.v < 1.5 && o.t - o.len / 2 < need + (o.v < 0.3 ? GAP * 0.5 + 0.05 : 0) &&
    !(m.convoy && o.convoy && o.v > 0.1 && !deadEnd));
}

// t where the nose stops at the stop line
export function stopT(e, len) {
  return e.len - crossHalf(e) - LINE - len / 2;
}

export function pickNext(e, rng) {
  const outs = e.to.edges.filter(o => o !== e.reverse);
  if (!outs.length) return e.reverse || e;
  return outs[Math.floor(rng() * outs.length) % outs.length];
}

// ── Turns ──────────────────────────────────────────────
// Turning round at a dead end (0.56): instead of flipping across in the width of the lane, the mover swings out to
// the edge of the road, goes round a circle in the end of the road and comes back into the other lane, the way a car
// turns in a cul-de-sac. R is the circle's radius, D the length of road it takes to swing out to it, and the circle
// stops just short of the end of the road. Roads too narrow or too short for it keep the old tight turn.
export function turnLoop(e) {
  if (!e || !e.to || e.to.edges.length !== 1) return null;
  const o = e.width / 4, R = e.width / 2 - 0.3;
  if (R < o + 0.1) return null;
  // c: from the end of the road back to the circle's center, so a car's side stays on the road at the far point
  const D = Math.max(0.8, 3 * (R - o)), c = R + 0.2, r = c + D;
  if (r > e.len / 2 - 0.05) return null;
  return { o, R, D, c, r };
}

// How sharply a mover turns going from edge e onto edge f: 0 straight, 1 a right angle, 2 a U-turn
export function turnOf(e, f) {
  if (!e || !f) return 0;
  const dot = e.dx * f.dx + e.dz * f.dz;
  return dot > 0.99 ? 0 : dot < -0.99 ? 2 : 1;
}
// Length of road the curve takes on each side of the node
export function curveR(e, f) {
  const k = turnOf(e, f);
  if (!k) return 0;
  const loop = k === 2 && turnLoop(e);
  if (loop) return loop.r;
  const r = Math.max(halfAt(e.to, e.axis), halfAt(e.to, f.axis), k === 2 ? 0.6 : 0.3) + 0.2;
  return Math.max(0.05, Math.min(r, e.len / 2 - 0.05, f.len / 2 - 0.05));
}
const turnSpeed = k => (k === 2 ? V_UTURN : k === 1 ? V_TURN : Infinity);

// Temperament from a number in [0, 1): 0 calm, 1 brisk
export function driverStyle(u) {
  return { accel: 0.85 + 0.3 * u, gap: 1.2 - 0.4 * u };
}

// m: { edge, t, v, vmax, len, next, next2 (the edge after next, picked early to plan for its turn), prev, a, style, commit }
export function placeMover(m, hit, rng) {
  const e = hit.edge;
  m.edge = e;
  m.t = Math.min(e.len, Math.max(0, hit.t));
  // Out of the crossings (0.79): a vehicle placed or saved with its body in a crossing starts just short of it (or
  // just past the one behind), so two now longer vehicles never start inside one crossing together. With no length
  // known, or an edge too short for it, the old place is kept.
  if (m.len > 0) {
    const lo = e.from.cross ? halfAt(e.from, e.axis) + LINE + m.len / 2 : 0;
    const hi = e.to.cross ? stopT(e, m.len) : e.len;
    if (lo <= hi) m.t = Math.min(hi, Math.max(lo, m.t));
  }
  m.v = 0;
  m.a = 0;
  m.prev = null;
  m.commit = null;
  m.next = pickNext(m.edge, rng);
  m.next2 = pickNext(m.next, rng);
}

// IDM acceleration toward cruising speed v0, with an obstacle `gap` cells ahead moving at `vAhead`
export function idm(v, v0, gap, vAhead, style = null) {
  const a = A * (style ? style.accel : 1), tg = T * (style ? style.gap : 1);
  const free = 1 - Math.pow(Math.max(0, v) / Math.max(0.01, v0), 4);
  if (!Number.isFinite(gap)) return a * free;
  const want = S0 + Math.max(0, v * tg + (v * (v - vAhead)) / (2 * Math.sqrt(a * B)));
  const s = Math.max(0.01, gap + S0);
  return a * (free - (want / s) ** 2);
}

// ── Convoys (0.58) ──────────────────────────────────────
// A convoy vehicle (meta.convoy) that has another convoy vehicle a short way ahead of it on its road follows it:
// it takes the same turns, so the column stays together through the crossings. The way is copied only while the
// follower is still short of its own turn, so its path never jumps. The whole column cruises at the speed of its
// slowest vehicle. When one has dropped back, every vehicle in front of it eases off, the more the wider the gap,
// down to a crawl but never to a stop, so nothing ever waits on a column that waits on it; the one that dropped
// back keeps the column's speed.
export const CONVOY_LOOK = 7;   // how far ahead (cells, nose to nose) a follower looks for the vehicle it follows
const CONVOY_CLOSE = 1.6;       // a gap (cells, bumper to bumper) wider than this and the column waits for it
export function convoyLeader(m, list) {
  let best = null, bestD = CONVOY_LOOK;
  for (const o of list) {
    if (o === m || !o.convoy || !o.edge) continue;
    let d = null;
    if (o.edge === m.edge && o.t > m.t) d = o.t - m.t;
    else if (o.edge === m.next) d = m.edge.len - m.t + o.t;
    if (d !== null && d < bestD) { bestD = d; best = o; }
  }
  return best ? { o: best, d: bestD } : null;
}
function followConvoy(list) {
  const links = [];
  for (const m of list) { m.convoyCap = Infinity; m.convoyWait = 1; m.convoyLag = false; m.following = false; }
  for (const m of list) {
    if (!m.convoy || !m.edge) continue;
    const hit = convoyLeader(m, list);
    if (!hit) continue;
    const L = hit.o;
    m.following = true;
    const over = hit.d - (L.len + m.len) / 2 - CONVOY_CLOSE;
    m.convoyLag = over > 0;
    links.push([m, L, over > 0 ? Math.max(0.3, 1 - over / 3) : 1]);
    if (L.edge === m.edge) {
      // Same road: take its next two roads, while still short of the turn and not yet committed to the crossing
      const before = m.edge.len - curveR(m.edge, m.next) - m.t > 0.3;
      if (before && m.commit !== m.edge && L.next && L.next.from === m.edge.to) {
        m.next = L.next;
        m.next2 = L.next2 && L.next2.from === L.next.to ? L.next2 : m.next2;
      }
    } else if (L.edge === m.next && L.next && L.next.from === m.next.to) m.next2 = L.next;
  }
  if (!links.length) return;
  // The column's speed, and its waiting, passed along the links until nothing changes (a column is short)
  for (const m of list) if (m.convoy) m.convoyCap = m.vmax;
  for (let k = 0; k < 8; k++) {
    let changed = false;
    for (const [f, L, lag] of links) {
      const cap = Math.min(f.convoyCap, L.convoyCap);
      if (cap < f.convoyCap || cap < L.convoyCap) { f.convoyCap = L.convoyCap = cap; changed = true; }
      // How much the one in front eases off: for this gap, or for any gap further back in the column
      const wait = Math.min(lag, f.convoyLag ? 1 : f.convoyWait);
      if (wait < L.convoyWait) { L.convoyWait = wait; changed = true; }
    }
    if (!changed) break;
  }
}

// One step. light(axis) -> 'green' | 'yellow' | 'red' (signalized crossings only)
// others (0.66): movers from the zones next door, which this step moves nothing of but which the movers in list
// still see, wait for and keep their distance from. A big ground steps its traffic zone by zone this way.
export function stepMovers(list, dt, light, rng, others = null) {
  if (dt <= 0) return;
  const seen = others && others.length ? list.concat(others) : list;
  if (seen.some(m => m.convoy)) followConvoy(seen);
  // Move the front movers first, ordered by position on their edge
  const order = [...list].sort((a, b) => b.t - a.t);
  for (const m of order) {
    const e = m.edge;
    let limit = Infinity, vAhead = 0; // farthest t allowed on this edge, and the speed of what stands there
    let blocker = null; // the mover whose place (ahead, or in the crossing) sets the limit, if one does
    // A stop line acts as a standing mover; if it shows up too late, the mover stops just past it at HARD braking
    const stopAt = (t, who = null) => { t = Math.max(t, m.t + (m.v * m.v) / (2 * HARD)); if (t < limit) { limit = t; vAhead = 0; blocker = who; } };
    // Waits in a ring (0.62): when the movers this one waits on wait in turn on this one, as two long vehicles in a
    // dead-end road too short for both do, or a truck in a crossing that waits for the car in the dead end that
    // waits for the truck turning round, nothing would ever move. After a while the one with the lowest id stops
    // waiting for the one in front of it and drives through, the way boats do.
    if (!m.ghost && (m.waited || 0) > WAIT_GHOST && m.blockedBy) {
      const ring = [m];
      for (let o = m.blockedBy; o && o !== m && ring.length < 8; o = o.blockedBy) ring.push(o);
      const closed = ring.length < 8 && ring[ring.length - 1].blockedBy === m;
      // Never through one standing in front in its own lane (0.79): in a ring of longer vehicles round a short block,
      // the one that drives through is one held up by a crossing, so no two vehicles ever drive into each other
      const inLane = o => o.blockedBy && (o.blockedBy.edge === o.edge || (o.blockedBy.edge === o.next && o.blockedBy.prev === o.edge));
      const free = ring.filter(o => !inLane(o));
      const pick = (free.length ? free : ring).reduce((a, o) => (String(o.id) < String(a.id) ? o : a));
      if (closed && ring.every(o => (o.waited || 0) > WAIT_GHOST) && pick === m) { m.ghost = m.blockedBy; m.ghostFor = GHOST_TIME; }
    }
    // Point of no return: once a mover is too close to the stop line to stop comfortably, it is committed
    // to crossing. A committed mover ignores a light that turns yellow or red, and claims the crossing.
    if (e.to.cross && m.commit !== e) {
      const st = stopT(e, m.len);
      // A fire engine or an ambulance on a call (m.urgent, 0.76) goes on red too, once the crossing is clear
      const go = e.to.signal ? light(e.axis) !== 'red' || !!m.urgent : true;
      if (go && m.v > 0.05 && m.t <= st + 0.05 && (st - m.t) <= (m.v * m.v) / (2 * B) * 1.6) {
        if (!boxBusy(m, e, seen) && !exitBlocked(m, e, seen)) m.commit = e;
      }
    }
    const committed = m.commit === e;
    // Held by the engine: a bus at its stop, or a person on the road ahead (m.holdAt is a t on this edge)
    if (Number.isFinite(m.holdAt)) stopAt(m.holdAt);
    // Signal: stop at the stop line on yellow and red, unless committed
    if (e.to.cross && e.to.signal && !committed && !m.urgent && light(e.axis) !== 'green') {
      const st = stopT(e, m.len);
      if (m.t <= st + 0.05) stopAt(st);
    }
    // Box lock: at the stop line, wait while a mover from another approach is inside or has claimed the crossing,
    // or while there is no room to leave it
    if (e.to.cross && !committed) {
      const st = stopT(e, m.len);
      const who = m.t <= st + 0.01 ? boxBusy(m, e, seen) || exitBlocked(m, e, seen) : null;
      if (who) stopAt(st, who);
    }
    // Mover ahead (same edge, or the start of the next edge)
    const uTurn = turnOf(e, m.next) === 2;
    for (const o of seen) {
      if (o === m) continue;
      let ahead = null;
      if (o.edge === e && o.t > m.t) ahead = o.t;
      else if (o.edge === m.next) {
        // Before a U-turn (0.62) on a dead-end road too short for both, the next edge is the other lane of this road:
        // a mover there counts as ahead only while it is still in the turn. Further along it is beside us, not in
        // front, and the two long vehicles would otherwise each wait for the other to move on. Longer roads keep the
        // old rule, so ordinary traffic drives exactly as before.
        if (uTurn && e.len < m.len + o.len + 2 * GAP && o.t - o.len / 2 > curveR(e, m.next) + GAP) continue;
        ahead = e.len + o.t;
      }
      if (ahead === null) continue;
      if (o === m.ghost) continue;
      // A mover that turns in just ahead may eat into the gap, never into the bumper: no emergency stop for it
      const touch = ahead - (o.len + m.len) / 2;
      const hardAt = m.t + (m.v * m.v) / (2 * HARD);
      let at = Math.max(touch - GAP, Math.min(touch - 0.05, hardAt));
      // One that came into the next road from another road (0.79): its tail is still swinging round in the crossing,
      // off to one side, not in our lane, which the straight measure here does not see. A long bus turning out in
      // front would otherwise seem to stand right on our bumper: brake for it, but never harder than HARD.
      if (o.edge === m.next && o.prev && o.prev !== e) at = Math.max(at, hardAt);
      if (at < limit) { limit = at; vAhead = Math.max(0, o.v); blocker = o; }
    }
    // Cruising speed: its own top speed, lowered before and through turns
    let v0 = Math.min(m.vmax, m.convoyCap ?? Infinity) * (m.convoyLag ? 1 : m.convoyWait ?? 1);
    const kIn = turnOf(e, m.next);
    if (kIn) {
      const toCurve = Math.max(0, e.len - curveR(e, m.next) - m.t);
      v0 = Math.min(v0, Math.sqrt(turnSpeed(kIn) ** 2 + 2 * B * 0.6 * toCurve));
    }
    const k2 = turnOf(m.next, m.next2);
    if (k2 && m.next !== e) {
      const toCurve2 = Math.max(0, e.len - m.t + m.next.len - curveR(m.next, m.next2));
      v0 = Math.min(v0, Math.sqrt(turnSpeed(k2) ** 2 + 2 * B * 0.6 * toCurve2));
    }
    const kOut = turnOf(m.prev, e);
    if (kOut && m.t < curveR(m.prev, e)) v0 = Math.min(v0, turnSpeed(kOut));
    // Speed: IDM, never braking harder than HARD, never past the stopping point
    let a = idm(m.v, v0, limit - m.t, vAhead, m.style);
    a = Math.max(-HARD, Math.min(A * 1.2, a));
    let v = Math.max(0, m.v + a * dt);
    // Never past the stopping point: the speed after this step must still let it stop there at HARD braking
    if (Number.isFinite(limit)) {
      const d = Math.max(0, limit - m.t);
      v = Math.min(v, HARD * (Math.sqrt(dt * dt + 2 * d / HARD) - dt));
    }
    let nt = m.t + v * dt;
    if (nt > limit) nt = Math.max(m.t, limit);
    const nv = (nt - m.t) / dt;
    m.a = (nv - m.v) / dt;
    m.v = nv;
    m.t = nt;
    m.blockedBy = nv < 0.05 ? blocker : null;
    m.waited = nv < 0.05 ? (m.waited || 0) + dt : 0;
    if (m.ghostFor > 0 && (m.ghostFor -= dt) <= 0) m.ghost = null;
    // Past the end of the edge: move on to the next edge
    let guard = 0;
    while (m.t >= m.edge.len && guard++ < 4) {
      m.t -= m.edge.len;
      m.prev = m.edge;
      m.edge = m.next;
      m.next = m.next2 && m.next2.from === m.edge.to ? m.next2 : pickNext(m.edge, m.rng || rng);
      m.next2 = pickNext(m.next, m.rng || rng);
    }
  }
}

// Cubic Bézier point and direction
function bez(p0, p1, p2, p3, u) {
  const w = 1 - u;
  const x = w * w * w * p0.x + 3 * w * w * u * p1.x + 3 * w * u * u * p2.x + u * u * u * p3.x;
  const z = w * w * w * p0.z + 3 * w * w * u * p1.z + 3 * w * u * u * p2.z + u * u * u * p3.z;
  const dx = 3 * w * w * (p1.x - p0.x) + 6 * w * u * (p2.x - p1.x) + 3 * u * u * (p3.x - p2.x);
  const dz = 3 * w * w * (p1.z - p0.z) + 6 * w * u * (p2.z - p1.z) + 3 * u * u * (p3.z - p2.z);
  return { x, z, heading: Math.atan2(dx, dz) };
}
// The loop round the end of the road (see turnLoop), at u in [0, 1] of its length: an S-bend out to the circle,
// half a circle to the left, and an S-bend back into the lane of the way back
function loopPoint(e, L, u) {
  const { o, R, D, c } = L, ux = e.dx, uz = e.dz, nx = -uz, nz = ux; // along the road, and to its right
  const cx = e.to.x - ux * c, cz = e.to.z - uz * c; // the circle's center
  const at = (a, b) => ({ x: cx + ux * a + nx * b, z: cz + uz * a + nz * b }); // a along, b to the right of the center
  // An S-bend from lane offset o to offset R over D, as a smooth step: offset b(s), and its slope
  const S = Math.hypot(D, R - o) * 1.04, A = Math.PI * R, total = 2 * S + A;
  const bend = (s, from, to, dir) => {
    const w = s * s * (3 - 2 * s), dw = 6 * s * (1 - s) / D;
    const b = from + (to - from) * w, slope = (to - from) * dw; // db/da along the travel
    return { b, slope: slope * dir };
  };
  let d = Math.min(1, Math.max(0, u)) * total, p, hx, hz;
  if (d < S) { // going in: a runs from -D to 0, b from o to R
    const s = d / S, q = bend(s, o, R, 1), a = -D + s * D;
    p = at(a, q.b); hx = ux + nx * q.slope; hz = uz + nz * q.slope;
  } else if (d < S + A) { // round the circle, turning left from heading along the road to heading back
    const th = (d - S) / R; // 0 .. pi
    p = at(R * Math.sin(th), R * Math.cos(th));
    hx = ux * Math.cos(th) - nx * Math.sin(th); hz = uz * Math.cos(th) - nz * Math.sin(th);
  } else { // coming out: a runs from 0 to -D, b from -R to -o
    const s = (d - S - A) / S, q = bend(s, -R, -o, 1), a = -s * D;
    p = at(a, q.b); hx = -ux + nx * q.slope; hz = -uz + nz * q.slope;
  }
  return { x: p.x, z: p.z, heading: Math.atan2(hx, hz) };
}

// The curve from edge e onto edge f, at u in [0, 1]
function curvePoint(e, f, r, u) {
  const loop = turnOf(e, f) === 2 && turnLoop(e);
  if (loop) return loopPoint(e, loop, u);
  const p0 = lanePoint(e, e.len - r), p3 = lanePoint(f, r);
  const k = Math.max(Math.hypot(p3.x - p0.x, p3.z - p0.z) * 0.45, turnOf(e, f) === 2 ? 0.7 : 0.2);
  const p1 = { x: p0.x + e.dx * k, z: p0.z + e.dz * k }, p2 = { x: p3.x - f.dx * k, z: p3.z - f.dz * k };
  return bez(p0, p1, p2, p3, Math.min(1, Math.max(0, u)));
}

// Where the mover is: on its lane, or on the curve through a turn (the last r of one edge and the first r of the next)
export function moverPose(m) {
  const e = m.edge;
  const rIn = curveR(e, m.next);
  if (rIn && m.t > e.len - rIn) return curvePoint(e, m.next, rIn, (m.t - (e.len - rIn)) / (2 * rIn));
  const rOut = curveR(m.prev, e);
  if (rOut && m.t < rOut) return curvePoint(m.prev, e, rOut, (rOut + m.t) / (2 * rOut));
  const p = lanePoint(e, m.t);
  return { x: p.x, z: p.z, heading: Math.atan2(e.dx, e.dz) };
}
