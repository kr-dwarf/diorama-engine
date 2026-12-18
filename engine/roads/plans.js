// Plans for laying and erasing roads and rails (moved out of engine.js in 0.41; unchanged). Each works from what
// it is given (the roads, rails and grids of the scene, w by d cells) and changes nothing; the engine applies the plan.
import { normalizeRails } from '../core/scene.js';
import { roadCells } from './roads.js';
import { railAxis, railCellsOf, railOverRoad, doubleTrack, BRIDGE_MAX } from '../rails/rails.js';

// Double track (0.32): the rail drawn (if it is not there yet), a second rail beside it and a crossover at each
// end. The second rail goes on the right of the way it was drawn, or on the left when the right has no room.
// roads come with their axis; fitsWater(rail) says whether a rail may cross the water under it.
export function doubleRailPlan(a, b, { w, d, roads, railGrid, occupancy, fitsWater }) {
  const [r] = normalizeRails([{ from: [a.gx, a.gz], to: [b.gx, b.gz] }], w, d);
  if (!r) return { ok: false, code: 'badRail', reason: 'cannot lay rails there' };
  const ax = railAxis(r), i = ax === 'x' ? 0 : 1;
  if (Math.abs(r.to[i] - r.from[i]) < 3) return { ok: false, code: 'doubleShort', reason: 'double track needs at least 4 cells' };
  const fwd = ax === 'x' ? Math.sign(b.gx - a.gx) || 1 : Math.sign(b.gz - a.gz) || 1;
  const right = ax === 'x' ? fwd : -fwd; // on screen, the right of a line drawn east is south (+z)
  let why = null;
  for (const side of [right, -right]) {
    const plan = doubleTrack(r, side);
    const c2 = plan.second.from[1 - i];
    if (c2 < 0.5 || c2 > (ax === 'x' ? d : w) - 0.5) { why = why || 'doubleNoRoom'; continue; }
    const parts = [plan.main, plan.second, ...plan.links];
    const secondCells = railCellsOf(plan.second, w, d);
    if (secondCells.some(([x, z]) => railGrid && railGrid[z * w + x])) { why = why || 'doubleNoRoom'; continue; }
    if (parts.some(p => !fitsWater(p))) { why = 'railOnWater'; continue; }
    if (parts.some(p => railCellsOf(p, w, d).some(([x, z]) => occupancy[z * w + x]))) { why = why === 'railOnWater' ? why : 'railBlocked'; continue; }
    if (parts.some(p => railOverRoad(p, roads, w, d))) { why = why || 'railAlongRoad'; continue; }
    return { ok: true, plan, parts };
  }
  const reasons = { doubleNoRoom: 'no room beside the rail for a second track', railOnWater: `rails cross water only on a bridge: both ends on land, at most ${BRIDGE_MAX} cells of water`, railBlocked: 'a part is in the way of the rails', railAlongRoad: 'rails can cross a road but not run along it' };
  return { ok: false, code: why, reason: reasons[why] };
}

// Erasing rails: the tapped cell only, or ('segment') the whole straight rail
export function railCut(rails, w, d, g, mode = 'cell') {
  if (!g || !rails || !rails.length) return null;
  const x = Math.floor(g.gx), z = Math.floor(g.gz);
  const hits = rails.filter(r => railCellsOf(r, w, d).some(([cx, cz]) => cx === x && cz === z));
  if (!hits.length) return null;
  const out = [], removed = [];
  for (const r of rails) {
    if (!hits.includes(r)) { out.push({ from: [...r.from], to: [...r.to] }); continue; }
    const i = railAxis(r) === 'x' ? 0 : 1;
    const lo = Math.min(r.from[i], r.to[i]), hi = Math.max(r.from[i], r.to[i]);
    const at = i === 0 ? x : z;
    const cutLo = mode === 'segment' ? lo : Math.max(lo, at), cutHi = mode === 'segment' ? hi : Math.min(hi, at + 1);
    const across0 = (i === 0 ? r.from[1] : r.from[0]) - 0.5;
    removed.push(i === 0 ? [Math.floor(cutLo), across0, Math.ceil(cutHi), across0 + 1] : [across0, Math.floor(cutLo), across0 + 1, Math.ceil(cutHi)]);
    for (const [a, b] of [[lo, cutLo], [cutHi, hi]]) {
      if (b - a < 1 - 1e-6) continue;
      out.push(i === 0 ? { from: [a, r.from[1]], to: [b, r.from[1]] } : { from: [r.from[0], a], to: [r.from[0], b] });
    }
  }
  return { targets: hits, out, removed };
}

// Erasing roads: cut only the tapped cell (mode 'cell'), or with 'segment' the stretch between the crossings on either side.
// A road may split in two. Pieces shorter than one cell are dropped. roads come with their axis.
export function roadCut(roads, net, w, d, g, mode = 'cell') {
  if (!g) return null;
  const x = Math.floor(g.gx), z = Math.floor(g.gz);
  const hits = roads.filter(r => roadCells(r, w, d).some(([cx, cz]) => cx === x && cz === z));
  if (!hits.length) return null;
  // A tap inside a crossing cuts only that cell, even in 'segment' mode
  if (mode === 'segment' && net.nodes.some(n => n.cross && Math.abs(n.x - g.gx) < n.crossWidth.z / 2 && Math.abs(n.z - g.gz) < n.crossWidth.x / 2)) mode = 'cell';
  const targets = mode === 'segment' ? [hits[0]] : hits;
  const out = [], removed = [];
  for (const r of roads) {
    if (!targets.includes(r)) { out.push({ from: [...r.from], to: [...r.to], width: r.width, ...(r.tunnel ? { tunnel: true } : {}) }); continue; }
    const i = r.axis === 'x' ? 0 : 1;
    const lo = Math.min(r.from[i], r.to[i]), hi = Math.max(r.from[i], r.to[i]);
    const at = i === 0 ? x : z;
    let cutLo = Math.max(lo, at), cutHi = Math.min(hi, at + 1);
    if (mode === 'segment') {
      const along = i === 0 ? g.gx : g.gz;
      const crosses = net.nodes.filter(n => n.cross && (i === 0 ? Math.abs(n.z - r.from[1]) < 1e-6 : Math.abs(n.x - r.from[0]) < 1e-6));
      cutLo = lo; cutHi = hi;
      for (const n of crosses) {
        const c = i === 0 ? n.x : n.z;
        const halfW = (i === 0 ? n.crossWidth.z : n.crossWidth.x) / 2;
        if (c + halfW <= along) cutLo = Math.max(cutLo, c + halfW);
        else if (c - halfW >= along) cutHi = Math.min(cutHi, c - halfW);
      }
      // Tapped the middle of a crossing: cut only that cell
      const inBox = crosses.some(n => Math.abs((i === 0 ? n.x : n.z) - along) < (i === 0 ? n.crossWidth.z : n.crossWidth.x) / 2);
      if (inBox || cutHi - cutLo < 1e-6) { cutLo = Math.max(lo, at); cutHi = Math.min(hi, at + 1); }
    }
    // Area that will be erased (for the preview)
    const across0 = (i === 0 ? r.from[1] : r.from[0]) - r.width / 2;
    const a0 = Math.floor(cutLo), a1 = Math.ceil(cutHi);
    removed.push(i === 0 ? [a0, across0, a1, across0 + r.width] : [across0, a0, across0 + r.width, a1]);
    for (const [a, b] of [[lo, cutLo], [cutHi, hi]]) {
      if (b - a < 1 - 1e-6) continue;
      out.push({ ...(i === 0 ? { from: [a, r.from[1]], to: [b, r.from[1]], width: r.width } : { from: [r.from[0], a], to: [r.from[0], b], width: r.width }), ...(r.tunnel ? { tunnel: true } : {}) });
    }
  }
  return { targets, out, removed };
}
