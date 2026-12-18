// Drawing road bridges and tunnel portals (0.59), from the spans in spans.js.
// A bridge is a concrete deck in the road's color with low side walls, standing on piers. A long one (6 or more cells
// of water) also has two towers with cables fanning down to the deck, and lamps along both sides that light up at
// night. A tunnel has a concrete portal at each end with a dark arched opening and two lamps over it.
// Everything is a few merged meshes per material, built again whenever the roads or the ground change.
import { deckAt, bridgeSupports } from './spans.js';

const SLAB = 0.22; // deck thickness

export function createRoadStructures(THREE, palette) {
  const deckMat = new THREE.MeshStandardMaterial({ color: palette.colors.road, roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#cfcac0', roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
  const pierMat = new THREE.MeshStandardMaterial({ color: '#a9a49b', roughness: 1, flatShading: true, side: THREE.DoubleSide });
  const towerMat = new THREE.MeshStandardMaterial({ color: '#e9e6df', roughness: 0.8, flatShading: true, side: THREE.DoubleSide });
  const cableMat = new THREE.MeshStandardMaterial({ color: '#5b646b', roughness: 0.5, metalness: 0.5, flatShading: true, side: THREE.DoubleSide });
  const postMat = new THREE.MeshStandardMaterial({ color: '#4a5056', roughness: 0.6, metalness: 0.3, flatShading: true, side: THREE.DoubleSide });
  const lampMat = new THREE.MeshStandardMaterial({ color: '#f3ead2', emissive: palette.colors.lampGlow, emissiveIntensity: 0, roughness: 0.4, side: THREE.DoubleSide });
  const boreMat = new THREE.MeshBasicMaterial({ color: '#16181a', side: THREE.DoubleSide });
  const mats = [deckMat, concreteMat, pierMat, towerMat, cableMat, postMat, lampMat, boreMat];
  let group = null, lit = false;

  function build(world, spans, ground, phase) {
    dispose(world);
    if (!spans.length) return null;
    group = new THREE.Group();
    group.name = 'road-structures';
    const W = ground.width, D = ground.depth;
    const lists = new Map(mats.map(m => [m, []]));
    // A point along a span (a along, c across, y up) in world coordinates
    const P = (s, a, c, y) => (s.axis === 'x' ? [a - W / 2, y, c - D / 2] : [c - W / 2, y, a - D / 2]);
    const tri = (m, p, q, r) => lists.get(m).push(...p, ...q, ...r);
    const quad = (m, p, q, r, t) => { tri(m, p, q, r); tri(m, p, r, t); };
    // A box between a0 and a1 along, c0 and c1 across, y0 and y1 up (each pair in either order)
    function box(m, s, a0, a1, c0, c1, y0, y1) {
      const v = (i, j, k) => P(s, i ? a1 : a0, j ? c1 : c0, k ? y1 : y0);
      const f = [[[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [[0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0, 1]], [[0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0]],
        [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]], [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]], [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]]];
      for (const [p, q, r, t] of f) quad(m, v(...p), v(...q), v(...r), v(...t));
    }
    // A square rod of thickness t between two world points
    function rod(m, p, q, t) {
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], len = Math.hypot(...d) || 1;
      const u = d.map(x => x / len), up = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      let s1 = cross(u, up); const n1 = Math.hypot(...s1); s1 = s1.map(x => (x / n1) * t / 2);
      const s2 = cross(u, s1);
      const c = (o, a, b) => [o[0] + s1[0] * a + s2[0] * b, o[1] + s1[1] * a + s2[1] * b, o[2] + s1[2] * a + s2[2] * b];
      const ring = o => [c(o, -1, -1), c(o, 1, -1), c(o, 1, 1), c(o, -1, 1)];
      const A = ring(p), B = ring(q);
      for (let k = 0; k < 4; k++) quad(m, A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k]);
    }

    for (const s of spans) {
      if (s.kind === 'bridge') bridge(s); else portals(s);
    }

    function bridge(s) {
      const hw = s.half + 0.18, dk = a => deckAt(s, a);
      const n = Math.max(2, Math.ceil((s.a1 - s.a0) / 0.5));
      for (let k = 0; k < n; k++) {
        const a = s.a0 + ((s.a1 - s.a0) * k) / n, b = s.a0 + ((s.a1 - s.a0) * (k + 1)) / n, ya = dk(a), yb = dk(b);
        // Deck: top, the two sides and the underside
        quad(deckMat, P(s, a, s.c - hw, ya), P(s, a, s.c + hw, ya), P(s, b, s.c + hw, yb), P(s, b, s.c - hw, yb));
        for (const side of [-1, 1]) {
          const c = s.c + side * hw;
          quad(concreteMat, P(s, a, c, ya - SLAB), P(s, b, c, yb - SLAB), P(s, b, c, yb + 0.02), P(s, a, c, ya + 0.02));
          // Low side wall
          const c0 = s.c + side * (hw - 0.08), c1 = s.c + side * hw, top = 0.17;
          quad(concreteMat, P(s, a, c0, ya), P(s, b, c0, yb), P(s, b, c0, yb + top), P(s, a, c0, ya + top));
          quad(concreteMat, P(s, a, c0, ya + top), P(s, b, c0, yb + top), P(s, b, c1, yb + top), P(s, a, c1, ya + top));
          quad(concreteMat, P(s, a, c1, ya), P(s, b, c1, yb), P(s, b, c1, yb + top), P(s, a, c1, ya + top));
        }
        quad(concreteMat, P(s, a, s.c - hw, ya - SLAB), P(s, b, s.c - hw, yb - SLAB), P(s, b, s.c + hw, yb - SLAB), P(s, a, s.c + hw, ya - SLAB));
      }
      // Piers and towers stand on the ground under the water
      const bed = (a, c) => Math.min(ground.heightAt(...(s.axis === 'x' ? [a, c] : [c, a])), s.water) - 0.3;
      for (const sp of bridgeSupports(s)) {
        const y = dk(sp.a) - SLAB, foot = bed(sp.a, s.c);
        if (sp.kind === 'pier') {
          box(pierMat, s, sp.a - 0.2, sp.a + 0.2, s.c - s.half * 0.75, s.c + s.half * 0.75, foot, y);
          continue;
        }
        const top = y + SLAB + 3.1, leg = s.half + 0.42;
        box(pierMat, s, sp.a - 0.45, sp.a + 0.45, s.c - leg - 0.3, s.c + leg + 0.3, foot, s.water + 0.15);
        box(towerMat, s, sp.a - 0.32, sp.a + 0.32, s.c - leg - 0.2, s.c + leg + 0.2, y - 0.3, y);
        for (const side of [-1, 1]) {
          const cl = s.c + side * leg;
          box(towerMat, s, sp.a - 0.15, sp.a + 0.15, cl - 0.14, cl + 0.14, s.water + 0.15, top);
          // Cables from near the top of each leg down to the deck edge, on both sides of the tower
          for (const dir of [-1, 1]) {
            for (let j = 1; j <= 4; j++) {
              const a = sp.a + dir * j * 1.1;
              if (a <= s.a0 + 0.3 || a >= s.a1 - 0.3) continue;
              rod(cableMat, P(s, sp.a, cl, top - 0.25 - j * 0.16), P(s, a, s.c + side * (s.half + 0.12), dk(a) + 0.15), 0.045);
            }
          }
        }
        box(towerMat, s, sp.a - 0.12, sp.a + 0.12, s.c - leg, s.c + leg, top - 0.45, top - 0.2);
      }
      // Lamps on long bridges, every 3 cells on both sides
      if (s.long) {
        for (let a = s.i0 + 1.5; a <= s.i1 + 0.5; a += 3) {
          if (bridgeSupports(s).some(sp => Math.abs(sp.a - a) < 0.8)) continue;
          for (const side of [-1, 1]) {
            const c = s.c + side * (s.half + 0.12), y = dk(a);
            box(postMat, s, a - 0.04, a + 0.04, c - 0.04, c + 0.04, y, y + 1.15);
            box(postMat, s, a - 0.04, a + 0.04, c - side * 0.28, c, y + 1.1, y + 1.16);
            box(lampMat, s, a - 0.08, a + 0.08, c - side * 0.3, c - side * 0.14, y + 1.04, y + 1.1);
          }
        }
      }
    }

    function portals(s) {
      for (const end of [0, 1]) {
        const a = end ? s.a1 : s.a0, y = end ? s.y1 : s.y0, out = end ? 1 : -1; // out: the way the portal faces
        const w = s.half + 0.05, legs = 0.85, top = y + legs + w + 0.55, side = s.half + 0.75;
        const inner = a - out * 0.6;
        // Headwall: the wall around the opening, set a little into the hill, with a band along the top
        box(concreteMat, s, a, inner, s.c - side, s.c + side, y - 0.5, top);
        box(towerMat, s, a + out * 0.06, inner, s.c - side - 0.08, s.c + side + 0.08, top - 0.05, top + 0.12);
        // Wing walls, stepping down beside the road on either side
        for (const sg of [-1, 1]) box(concreteMat, s, a, a + out * 0.9, s.c + sg * (side - 0.22), s.c + sg * side, y - 0.4, y + 0.55);
        // The dark opening: straight sides, then a half circle
        const face = a + out * 0.012, pts = [[-w, 0], [-w, legs]];
        for (let k = 1; k < 12; k++) { const t = Math.PI - (Math.PI * k) / 12; pts.push([Math.cos(t) * w, legs + Math.sin(t) * w]); }
        pts.push([w, legs], [w, 0]);
        const mid = [0, (legs + w) / 2];
        for (let k = 0; k < pts.length - 1; k++) tri(boreMat, P(s, face, s.c + mid[0], y + mid[1]), P(s, face, s.c + pts[k][0], y + pts[k][1]), P(s, face, s.c + pts[k + 1][0], y + pts[k + 1][1]));
        tri(boreMat, P(s, face, s.c + mid[0], y + mid[1]), P(s, face, s.c + pts[pts.length - 1][0], y), P(s, face, s.c + pts[0][0], y));
        // Two lamps over the opening
        for (const sg of [-1, 1]) box(lampMat, s, a + out * 0.02, a + out * 0.1, s.c + sg * (w * 0.55) - 0.09, s.c + sg * (w * 0.55) + 0.09, top - 0.32, top - 0.2);
      }
    }

    for (const [m, arr] of lists) {
      if (!arr.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const me = new THREE.Mesh(g, m);
      me.receiveShadow = m !== boreMat && m !== lampMat;
      me.castShadow = m !== boreMat && m !== lampMat;
      me.name = m === boreMat ? 'tunnel-openings' : 'road-structure';
      group.add(me);
    }
    world.add(group);
    react(phase);
    return group;
  }
  // Lamps light up from dusk to dawn
  function react(phase) {
    if (phase) lit = phase !== 'day';
    lampMat.emissiveIntensity = lit ? 1.8 : 0;
  }
  function dispose(world) {
    if (!group) return;
    world.remove(group);
    group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    group = null;
  }
  return { build, react, dispose, get group() { return group; }, get lit() { return lit; } };
}
