// Road markings: the yellow center line and the white crosswalk stripes, laid on the ground as it is
// (moved out of engine.js in 0.41; unchanged). net is the road network, ground the ground (heightAt, width, depth).

import { turnLoop } from '../systems/movers.js';

// 0.59: opts.heightAt is the road surface (bridge decks included) and opts.hidden(x, z) is true inside tunnels,
// where no line is drawn.
export function buildRoadMarks(THREE, net, ground, lineMat, markMat, opts = {}) {
  const hAt = opts.heightAt || ((x, z) => ground.heightAt(x, z)), hidden = opts.hidden || (() => false);
  const group = new THREE.Group();
  group.name = 'road-marks';
  const yellow = [], white = [];
  // One quad on the ground: center (cx, cz), direction (ux, uz), half length a, half width b
  function quad(out, cx, cz, ux, uz, a, b) {
    const vx = -uz, vz = ux, pts = [];
    for (const [sa, sb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const gx = cx + ux * a * sa + vx * b * sb, gz = cz + uz * a * sa + vz * b * sb;
      pts.push([gx - ground.width / 2, hAt(gx, gz) + 0.03, gz - ground.depth / 2]);
    }
    for (const k of [0, 2, 1, 0, 3, 2]) out.push(...pts[k]); // facing up
  }
  // Crossings kept by squares of 8 cells (0.41), so each piece of line asks only the crossings near it
  const crossings = new Map(), SQ = 8;
  let crossReach = 0;
  for (const n of net.nodes) {
    if (!n.cross) continue;
    crossReach = Math.max(crossReach, n.crossWidth.x / 2 + 0.9, n.crossWidth.z / 2 + 0.9);
    const key = Math.floor(n.x / SQ) * 65536 + Math.floor(n.z / SQ);
    if (!crossings.has(key)) crossings.set(key, []);
    crossings.get(key).push(n);
  }
  const crossBox = (x, z) => {
    if (!crossings.size) return false;
    for (let sx = Math.floor((x - crossReach) / SQ); sx <= Math.floor((x + crossReach) / SQ); sx++) {
      for (let sz = Math.floor((z - crossReach) / SQ); sz <= Math.floor((z + crossReach) / SQ); sz++) {
        for (const n of crossings.get(sx * 65536 + sz) || []) if (Math.abs(x - n.x) < n.crossWidth.z / 2 + 0.9 && Math.abs(z - n.z) < n.crossWidth.x / 2 + 0.9) return true;
      }
    }
    return false;
  };
  // Yellow center line (roads of width 2+), in half-cell pieces that follow the ground
  // The yellow line stops short of a turning loop at a dead end (0.56). The road's end there is round (0.59), so it has
  // no white mark in the middle any more.
  const loopClear = e => { const L = turnLoop(e); return L ? L.r + 0.2 : 0; };
  for (const e of net.edges) {
    if (e.width < 2 || e.dx + e.dz < 0) continue; // one direction only
    const t0 = e.reverse ? loopClear(e.reverse) : 0, t1 = e.len - loopClear(e);
    for (let t = 0; t < e.len - 1e-6; t += 0.5) {
      const tt = Math.min(e.len, t + 0.5), mid = (t + tt) / 2;
      const x = e.from.x + e.dx * mid, z = e.from.z + e.dz * mid;
      if (mid < t0 || mid > t1) continue;
      if (crossBox(x, z) || hidden(x, z)) continue;
      quad(yellow, x, z, e.dx, e.dz, (tt - t) / 2, 0.035);
    }
  }
  // Crosswalks: white stripes in front of each approach to a crossing
  for (const n of net.nodes) {
    if (!n.cross) continue;
    for (const e of n.edges) {
      if (e.width < 2) continue;
      const half = (e.axis === 'x' ? n.crossWidth.z : n.crossWidth.x) / 2;
      const d0 = half + 0.45;
      if (e.len < d0 + 0.5) continue;
      const cx = n.x + e.dx * d0, cz = n.z + e.dz * d0;
      const bars = Math.max(2, Math.floor(e.width / 0.32));
      for (let i = 0; i < bars; i++) {
        const off = -e.width / 2 + (i + 0.5) * (e.width / bars);
        quad(white, cx - e.dz * off, cz + e.dx * off, e.dx, e.dz, 0.32, 0.07);
      }
    }
  }
  for (const [arr, m] of [[yellow, lineMat], [white, markMat]]) {
    if (!arr.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    mesh.name = m === lineMat ? 'road-lines' : 'road-marks';
    // Thin: left out where one cell covers too few pixels to show it (0.64)
    mesh.userData.fine = true;
    group.add(mesh);
  }
  return group;
}

// Round road ends (0.59). Where a road stops (a dead end, not at the edge of the ground, not on a bridge or in a
// tunnel), its last ceil(width / 2) rows of cells are not painted as road, and a flat cap is laid there instead: a half
// disc as wide as the road, so the road ends in a round tip. The cap takes its color from the road cell just before it,
// so it follows the seasons with the rest of the road. A cap is left out where its cells are also another road's.
// roads: the roads with their axis. opts.hidden(x, z): cells inside tunnels. opts.water(x, z): water cells.
// Gives back { cells: Set of cell indexes (z * w + x) to leave unpainted, list: [{ ax, u, P, c, w, k, from: [x, z] }] }.
export function roadEndCaps(net, roads, w, d, opts = {}) {
  const hidden = opts.hidden || (() => false), water = opts.water || (() => false);
  const cover = new Uint8Array(w * d);
  for (const r of roads) for (const [x, z] of roadCellsOf(r, w, d)) cover[z * w + x] = Math.min(255, cover[z * w + x] + 1);
  const cells = new Set(), list = [];
  const at = (ax, a, b) => (ax === 'x' ? [a, b] : [b, a]);
  for (const e of net.edges) {
    if (!e.to || e.to.edges.length !== 1) continue;
    const ax = e.axis, u = ax === 'x' ? e.dx : e.dz, size = ax === 'x' ? w : d;
    if (!u) continue;
    const E = ax === 'x' ? e.to.x : e.to.z, c = ax === 'x' ? e.to.z : e.to.x, rw = e.width;
    const P = u > 0 ? Math.ceil(E - 1e-6) : Math.floor(E + 1e-6), k = Math.ceil(rw / 2);
    if (P <= 0 || P >= size || e.len < k + 0.5) continue;
    const b0 = Math.round(c - rw / 2), mine = [];
    let ok = true;
    for (let t = 0; t <= k && ok; t++) {
      const a = u > 0 ? P - 1 - t : P + t;
      for (let bb = b0; bb < b0 + rw; bb++) {
        const [x, z] = at(ax, a, bb);
        if (x < 0 || z < 0 || x >= w || z >= d) { ok = false; break; }
        // The row just before the cap only has to be road (its color is the cap's); the cap's own rows must be this road's alone
        if (t === k) { if (!cover[z * w + x]) ok = false; continue; }
        if (cover[z * w + x] !== 1 || hidden(x + 0.5, z + 0.5) || water(x, z)) { ok = false; break; }
        mine.push(z * w + x);
      }
    }
    if (!ok) continue;
    for (const i of mine) cells.add(i);
    const sa = u > 0 ? P - k - 1 : P + k, sb = Math.floor(c - 0.25);
    list.push({ ax, u, P, c, w: rw, k, from: at(ax, sa, sb) });
  }
  return { cells, list };
}

function roadCellsOf(r, w, d) {
  const out = [], half = r.width / 2;
  if (r.axis === 'x') {
    const z0 = Math.round(r.from[1] - half), x0 = Math.max(0, Math.floor(Math.min(r.from[0], r.to[0]))), x1 = Math.min(w, Math.ceil(Math.max(r.from[0], r.to[0])));
    for (let z = Math.max(0, z0); z < Math.min(d, z0 + r.width); z++) for (let x = x0; x < x1; x++) out.push([x, z]);
  } else {
    const xa = Math.round(r.from[0] - half), z0 = Math.max(0, Math.floor(Math.min(r.from[1], r.to[1]))), z1 = Math.min(d, Math.ceil(Math.max(r.from[1], r.to[1])));
    for (let x = Math.max(0, xa); x < Math.min(w, xa + r.width); x++) for (let z = z0; z < z1; z++) out.push([x, z]);
  }
  return out;
}

// The caps as one mesh, with the cell each cap takes its color from in the cellUv attribute (see ground.roadCapMaterial).
export function buildRoadCaps(THREE, caps, ground, material, hAt) {
  const pos = [], uv = [], seg = 16;
  for (const cp of caps.list) {
    const half = cp.w / 2;
    // Outline in (s, v): s back from the road's painted end P, v across from the center line
    const ring = cp.k > half ? [[cp.k, -half], [half, -half]] : [[half, -half]];
    for (let i = 1; i < seg; i++) { const a = -Math.PI / 2 + (i / seg) * Math.PI; ring.push([half - Math.cos(a) * half, Math.sin(a) * half]); }
    ring.push([half, half]);
    if (cp.k > half) ring.push([cp.k, half]);
    const toG = ([sv, v]) => {
      const along = cp.P - cp.u * sv, across = cp.c + v;
      return cp.ax === 'x' ? [along, across] : [across, along];
    };
    const put = g => pos.push(g[0] - ground.width / 2, hAt(g[0], g[1]) + 0.015, g[1] - ground.depth / 2);
    const mid = toG([(cp.k + 0) / 2, 0]);
    const cu = (cp.from[0] + 0.5) / ground.width, cv = (cp.from[1] + 0.5) / ground.depth;
    for (let i = 0; i < ring.length; i++) {
      const p1 = toG(ring[i]), p2 = toG(ring[(i + 1) % ring.length]);
      // Facing up: (p1 - mid) x (p2 - mid) must point down in grid terms (x right, z toward the viewer) for y up
      const cross = (p1[0] - mid[0]) * (p2[1] - mid[1]) - (p1[1] - mid[1]) * (p2[0] - mid[0]);
      const tri = cross > 0 ? [mid, p2, p1] : [mid, p1, p2];
      for (const g of tri) { put(g); uv.push(cu, cv); }
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('cellUv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'road-ends';
  mesh.receiveShadow = true;
  return mesh;
}
