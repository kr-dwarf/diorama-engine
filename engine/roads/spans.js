// Road bridges and tunnels (0.59).
// A road may cross water on a bridge when both its ends are on land and no stretch of water along it is longer than
// ROAD_BRIDGE_MAX cells. A road marked { tunnel: true } goes through the hills it meets instead of over them: where a
// hill stands well above the line between the road's two ends, the road enters a portal, runs straight inside and
// comes out on the far side. Roads without the mark go over hills as they always did, so older scenes stay as they were.
// A span is { kind: 'bridge' | 'tunnel', axis, c (center line across), half (half the road width), a0, a1 (where it
// starts and ends along the axis), y0, y1 (road height there) }; a bridge also has i0, i1 (first and last water cell
// along), water (the water surface), clear (the deck's top over the middle) and long (6 or more cells of water).

import { roadCells } from './roads.js';

export const ROAD_BRIDGE_MAX = 24;
export const LONG_BRIDGE = 6; // cells of water from which a bridge is a long one: high deck, towers and cables
export const TUNNEL_RISE = 0.9; // a portal stands where the hill rises this far above the line between the road's ends
export const TUNNEL_COVER = 1.6; // a tunnel needs the hill this far above that line somewhere inside
export const TUNNEL_AUTO = 2.2; // a new road gets a tunnel by itself when a hill on its way rises this far
const STEP = 0.25;

const axisOf = r => r.axis || (Math.abs(r.to[0] - r.from[0]) >= Math.abs(r.to[1] - r.from[1]) ? 'x' : 'z');
export function roadLine(r) {
  const axis = axisOf(r), i = axis === 'x' ? 0 : 1;
  return { axis, c: r.from[1 - i], lo: Math.min(r.from[i], r.to[i]), hi: Math.max(r.from[i], r.to[i]), half: r.width / 2 };
}
const pointOf = (L, a) => (L.axis === 'x' ? [a, L.c] : [L.c, a]);

// The water stretches of one road: [{ i0, i1 }] (first and last wet row of cells along the road), [] on dry land,
// or null when the road cannot be laid there (an end in the water, or a stretch longer than ROAD_BRIDGE_MAX).
// A row across the road counts as wet when any of its cells is water.
export function roadWaterRuns(r, w, d, isWater) {
  const L = roadLine(r), wet = new Map();
  for (const [x, z] of roadCells({ ...r, axis: L.axis }, w, d)) {
    const a = L.axis === 'x' ? x : z;
    wet.set(a, (wet.get(a) || false) || isWater(x, z));
  }
  const rows = [...wet.keys()].sort((p, q) => p - q);
  if (!rows.length) return [];
  if (wet.get(rows[0]) || wet.get(rows[rows.length - 1])) return null;
  const runs = [];
  for (let k = 0; k < rows.length; k++) {
    if (!wet.get(rows[k])) continue;
    let e = k;
    while (e + 1 < rows.length && wet.get(rows[e + 1])) e++;
    if (rows[e] - rows[k] + 1 > ROAD_BRIDGE_MAX) return null;
    runs.push({ i0: rows[k], i1: rows[e] });
    k = e;
  }
  return runs;
}

// How far the ground rises above the straight line between the road's ends, sampled every STEP along it
function rise(L, heightAt) {
  const g0 = heightAt(...pointOf(L, L.lo)), g1 = heightAt(...pointOf(L, L.hi)), n = Math.max(1, Math.round((L.hi - L.lo) / STEP));
  const out = [];
  for (let k = 0; k <= n; k++) {
    const a = L.lo + ((L.hi - L.lo) * k) / n, g = heightAt(...pointOf(L, a));
    out.push({ a, g, over: g - (g0 + ((g1 - g0) * k) / n) });
  }
  return out;
}
// Highest rise of a hill above the road's end line (for addRoad, which digs a tunnel by itself above TUNNEL_AUTO)
export function hillRise(r, heightAt) { return Math.max(0, ...rise(roadLine(r), heightAt).map(p => p.over)); }

// The tunnels of one road: [{ a0, a1 }] (the two portals along the axis)
function tunnelRuns(L, heightAt) {
  const prof = rise(L, heightAt), runs = [];
  let cur = null;
  for (const p of prof) {
    if (p.over >= TUNNEL_RISE) {
      if (cur && p.a - cur.end <= 1.5) { cur.end = p.a; cur.top = Math.max(cur.top, p.over); } else { cur = { start: p.a, end: p.a, top: p.over }; runs.push(cur); }
    }
  }
  const half = v => Math.round(v * 2) / 2, out = [];
  for (const run of runs) {
    if (run.top < TUNNEL_COVER) continue;
    const a0 = Math.max(L.lo + 0.5, half(run.start)), a1 = Math.min(L.hi - 0.5, half(run.end));
    if (a1 - a0 >= 1) out.push({ a0, a1 });
  }
  return out;
}

// Every span of the roads. ground: heightAt, isWater, waterLevelAt, width, depth.
export function roadSpans(roads, ground) {
  const out = [], h = (L, a) => ground.heightAt(...pointOf(L, a));
  for (const r of roads) {
    const L = roadLine(r), base = { axis: L.axis, c: L.c, half: L.half };
    const runs = roadWaterRuns(r, ground.width, ground.depth, ground.isWater) || [];
    for (const { i0, i1 } of runs) {
      const a0 = Math.max(L.lo, i0 - 1), a1 = Math.min(L.hi, i1 + 2), long = i1 - i0 + 1 >= LONG_BRIDGE;
      const water = ground.waterLevelAt(...pointOf(L, (i0 + i1 + 1) / 2));
      out.push({ kind: 'bridge', ...base, i0, i1, a0, a1, y0: h(L, a0), y1: h(L, a1), water, clear: water + (long ? 1.2 : 0.5), long });
    }
    if (r.tunnel === true) {
      for (const { a0, a1 } of tunnelRuns(L, ground.heightAt)) {
        if (runs.some(({ i0, i1 }) => a0 < i1 + 2 && a1 > i0 - 1)) continue; // never over water
        out.push({ kind: 'tunnel', ...base, a0, a1, y0: h(L, a0), y1: h(L, a1) });
      }
    }
  }
  return out;
}

// The deck's top at a along a bridge: straight from bank to bank, lifted over the water in smooth ramps
export function deckAt(s, a) {
  const f = Math.max(0, Math.min(1, (a - s.a0) / (s.a1 - s.a0)));
  const line = s.y0 + (s.y1 - s.y0) * f;
  const R = s.long ? Math.min(5, (s.a1 - s.a0) * 0.4) : 0.9;
  const u = Math.max(0, Math.min(1, (a - s.a0) / R, (s.a1 - a) / R));
  return line + Math.max(0, s.clear - line) * u * u * (3 - 2 * u);
}
// What holds a bridge up, along it: [{ a, kind: 'pier' | 'tower' }]. A short bridge has a pier every 3 cells or so;
// a long one has two towers a quarter of the way in from each bank (with the cables) and a pier near each bank.
// Boats keep out of the cells these stand in.
export function bridgeSupports(s) {
  const n = s.i1 - s.i0 + 1, out = [];
  if (!s.long) {
    const k = Math.max(1, Math.floor(n / 3));
    for (let j = 1; j <= k; j++) out.push({ a: Math.floor(s.i0 + (n * j) / (k + 1)) + 0.5, kind: 'pier' });
    return out;
  }
  const t0 = Math.floor(s.i0 + n * 0.25) + 0.5, t1 = Math.floor(s.i0 + n * 0.75) + 0.5;
  out.push({ a: s.i0 + 0.5, kind: 'pier' }, { a: t0, kind: 'tower' }, { a: t1, kind: 'tower' }, { a: s.i1 + 0.5, kind: 'pier' });
  return out.filter((p, i, l) => l.findIndex(q => Math.abs(q.a - p.a) < 1) === i);
}

// The road's height inside a tunnel: straight from portal to portal
export const boreAt = (s, a) => s.y0 + (s.y1 - s.y0) * Math.max(0, Math.min(1, (a - s.a0) / (s.a1 - s.a0)));

// The span over a point (within the road's width and `pad` more on each side), or null
export function spanAt(spans, x, z, pad = 0.05) {
  for (const s of spans) {
    const a = s.axis === 'x' ? x : z, c = s.axis === 'x' ? z : x;
    if (Math.abs(c - s.c) <= s.half + pad && a >= s.a0 && a <= s.a1) return s;
  }
  return null;
}
// The road surface at a point: the ground, a bridge deck, or the bore of a tunnel
export function roadHeight(spans, heightAt) {
  if (!spans.length) return heightAt;
  return (x, z) => {
    const s = spanAt(spans, x, z);
    if (!s) return heightAt(x, z);
    const a = s.axis === 'x' ? x : z;
    return s.kind === 'bridge' ? Math.max(heightAt(x, z), deckAt(s, a)) : boreAt(s, a);
  };
}
// True inside a tunnel, `margin` or more past a portal
export function inTunnel(spans, x, z, margin = 0) {
  const s = spanAt(spans, x, z, 0.3);
  if (!s || s.kind !== 'tunnel') return false;
  const a = s.axis === 'x' ? x : z;
  return a >= s.a0 + margin && a <= s.a1 - margin;
}
// True for a ground cell that a tunnel runs under (the road is not painted there)
export const tunnelCell = (spans, x, z) => inTunnel(spans, x + 0.5, z + 0.5, 0);
// True when a point stands over the water of a bridge or inside a tunnel (pad: how far beside the road still counts)
export function overSpan(spans, x, z, pad = 0) {
  return spans.some(s => {
    const a = s.axis === 'x' ? x : z, c = s.axis === 'x' ? z : x;
    const [lo, hi] = s.kind === 'bridge' ? [s.i0 - 0.25, s.i1 + 1.25] : [s.a0, s.a1];
    return Math.abs(c - s.c) <= s.half + pad && a > lo && a < hi;
  });
}
// True when a crossing of roads (a network node) sits over the water of a bridge or inside a tunnel
export const crossingOnSpan = (net, spans) => net.nodes.some(n => n.cross && overSpan(spans, n.x, n.z, Math.max(n.crossWidth.x, n.crossWidth.z) / 2));
