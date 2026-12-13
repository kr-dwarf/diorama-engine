// Mover (bus etc.) motion. Pure math, no rendering (no THREE).
// Movers drive in the right-hand lane along road-network edges and pick the next edge at each node.
// At signalized crossings they stop at the stop line on red and yellow, and keep a gap to the mover ahead.
// If a mover from another approach is inside the crossing, they wait at the stop line (first in, first out).
import { lanePoint } from '../roads/roads.js';

const ACCEL = 1.6;   // cells/s²
const BRAKE = 3.2;   // cells/s²
const GAP = 0.7;     // gap to the mover ahead (cells)
const LINE = 0.25;   // from the crossing edge back to the stop line (cells)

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

// t where the nose stops at the stop line
export function stopT(e, len) {
  return e.len - crossHalf(e) - LINE - len / 2;
}

export function pickNext(e, rng) {
  const outs = e.to.edges.filter(o => o !== e.reverse);
  if (!outs.length) return e.reverse || e;
  return outs[Math.floor(rng() * outs.length) % outs.length];
}

// m: { edge, t, v, vmax, len, next }
export function placeMover(m, hit, rng) {
  m.edge = hit.edge;
  m.t = Math.min(hit.edge.len, Math.max(0, hit.t));
  m.v = 0;
  m.next = pickNext(m.edge, rng);
}

// One step. light(axis) -> 'green' | 'yellow' | 'red' (signalized crossings only)
export function stepMovers(list, dt, light, rng) {
  if (dt <= 0) return;
  // Move the front movers first, ordered by position on their edge
  const order = [...list].sort((a, b) => b.t - a.t);
  for (const m of order) {
    const e = m.edge;
    let limit = Infinity; // farthest t allowed on this edge
    // Signal
    if (e.to.cross && e.to.signal) {
      const s = light(e.axis);
      const st = stopT(e, m.len);
      if (s !== 'green' && m.t <= st + 0.05) {
        // On yellow, a mover too close and too fast to stop goes through
        const canStop = s === 'red' || (st - m.t) > (m.v * m.v) / (2 * BRAKE) * 0.6;
        if (canStop) limit = Math.min(limit, st);
      }
    }
    // Box lock: at the stop line, wait while a mover from another approach is inside the crossing
    if (e.to.cross) {
      const st = stopT(e, m.len);
      if (m.t <= st + 0.01) {
        const busy = list.some(o => o !== m && o.edge !== e && o.edge !== m.next && inBox(o, e.to));
        if (busy) limit = Math.min(limit, st);
      }
    }
    // Mover ahead (same edge, or the start of the next edge)
    for (const o of list) {
      if (o === m) continue;
      let ahead = null;
      if (o.edge === e && o.t > m.t) ahead = o.t;
      else if (o.edge === m.next) ahead = e.len + o.t;
      if (ahead === null) continue;
      limit = Math.min(limit, ahead - (o.len + m.len) / 2 - GAP);
    }
    // Speed: accelerate, but stay within braking distance of the stopping point
    let v = Math.min(m.vmax, m.v + ACCEL * dt);
    if (Number.isFinite(limit)) v = Math.min(v, Math.sqrt(Math.max(0, 2 * BRAKE * (limit - m.t))));
    let nt = m.t + v * dt;
    if (nt > limit) nt = Math.max(m.t, limit);
    m.v = (nt - m.t) / dt;
    m.t = nt;
    // Past the end of the edge: move on to the next edge
    let guard = 0;
    while (m.t >= m.edge.len && guard++ < 4) {
      m.t -= m.edge.len;
      m.edge = m.next;
      m.next = pickNext(m.edge, rng);
    }
  }
}

export function moverPose(m) {
  const p = lanePoint(m.edge, m.t);
  return { x: p.x, z: p.z, heading: Math.atan2(m.edge.dx, m.edge.dz) };
}
