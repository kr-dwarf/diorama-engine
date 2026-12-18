// Drawing the rails (0.31): a gravel bed, wooden sleepers every half cell and two steel rails, following the ground.
// Where a rail crosses a road the bed and sleepers give way to the road, and the engine adds crossing gates:
// a striped arm on each side that lowers while a train is near, and red lamps that blink by turns.
// Everything is a few merged meshes, so long lines of track stay cheap to draw.
// 0.32: bridges (a plank deck on stone piers with steel side girders) where rails cross water, and signal posts
// before junctions with a green and a red lamp.
import { railsWithAxis, bridgeDeckAt, buildRailNetwork, isCorner } from './rails.js';

const GAUGE = 0.2; // half the distance between the two rails

export function createRailDecor(THREE) {
  const bedMat = new THREE.MeshStandardMaterial({ color: '#8b8479', roughness: 1, flatShading: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: '#6b5240', roughness: 0.95, flatShading: true });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#9aa0a6', roughness: 0.35, metalness: 0.6, flatShading: true });
  const postMat = new THREE.MeshStandardMaterial({ color: '#f1f1ee', roughness: 0.7, flatShading: true });
  const armMat = new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.6, flatShading: true });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#d6382f', roughness: 0.6, flatShading: true });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.8, flatShading: true });
  const lampOff = '#5a1b17';
  const deckMat = new THREE.MeshStandardMaterial({ color: '#7a5c43', roughness: 0.9, flatShading: true });
  const pierMat = new THREE.MeshStandardMaterial({ color: '#8f8a82', roughness: 1, flatShading: true });
  const girderMat = new THREE.MeshStandardMaterial({ color: '#4d5a63', roughness: 0.55, metalness: 0.4, flatShading: true });
  let group = null, gates = [], lights = [];

  // Adds a box (center, size, yaw) to a list of triangles
  function box(out, cx, cy, cz, sx, sy, sz, yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const v = [];
    for (const [a, b, d] of [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) {
      const x = (a * sx) / 2, y = (b * sy) / 2, z = (d * sz) / 2;
      v.push([cx + x * c + z * s, cy + y, cz - x * s + z * c]);
    }
    const faces = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]];
    for (const [a, b, c2, d] of faces) for (const k of [a, b, c2, a, c2, d]) out.push(...v[k]);
  }
  function mesh(arr, m, shadow) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    g.computeVertexNormals();
    const me = new THREE.Mesh(g, m);
    me.receiveShadow = true;
    me.castShadow = !!shadow;
    return me;
  }

  // rails: scene rails; crossings: from levelCrossings; ground: the ground object; roadAt(x, z): is that cell a road
  // opts (0.32): { trackY(x, z): track height, bridges on water included; bridges; signals }
  function build(world, rails, crossings, ground, roadAt, opts = {}) {
    dispose(world);
    group = new THREE.Group();
    group.name = 'rails';
    gates = []; lights = [];
    const W = ground.width, D = ground.depth;
    const hAt = opts.trackY || ((x, z) => ground.heightAt(x, z));
    const bridges = opts.bridges || [];
    const onBridge = (x, z) => bridges.some(b => { const a = b.axis === 'x' ? x : z, c = b.axis === 'x' ? z : x; return Math.abs(c - b.c) < 0.3 && a > b.a0 + 0.5 && a < b.a1 - 0.5; });
    const bed = [], sleepers = [], steel = [], deck = [], piers = [], girders = [];
    const quad = (cx, cz, ux, uz, a, b, y) => {
      const vx = -uz, vz = ux, pts = [];
      for (const [sa, sb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const gx = cx + ux * a * sa + vx * b * sb, gz = cz + uz * a * sa + vz * b * sb;
        pts.push([gx - W / 2, hAt(gx, gz) + y, gz - D / 2]);
      }
      for (const k of [0, 2, 1, 0, 3, 2]) bed.push(...pts[k]);
    };
    // Corners (0.55): an L where two rails meet is drawn as a quarter circle, so the straight pieces stop half a cell short
    const corners = buildRailNetwork(rails).nodes.filter(isCorner);
    const cornerAt = (x, z) => corners.some(n => Math.abs(n.x - x) < 1e-6 && Math.abs(n.z - z) < 1e-6);
    for (const r of railsWithAxis(rails)) {
      const ux = r.axis === 'x' ? 1 : 0, uz = 1 - ux;
      let a0 = r.axis === 'x' ? Math.min(r.from[0], r.to[0]) : Math.min(r.from[1], r.to[1]);
      let a1 = r.axis === 'x' ? Math.max(r.from[0], r.to[0]) : Math.max(r.from[1], r.to[1]);
      const c = r.axis === 'x' ? r.from[1] : r.from[0];
      const pt = a => (r.axis === 'x' ? [a, c] : [c, a]);
      if (cornerAt(...pt(a0))) a0 += 0.5;
      if (cornerAt(...pt(a1))) a1 -= 0.5;
      const yaw = r.axis === 'x' ? Math.PI / 2 : 0;
      for (let s = a0; s < a1 - 1e-6; s += 0.5) {
        const m = s + 0.25;
        const x = r.axis === 'x' ? m : c, z = r.axis === 'x' ? c : m;
        const onRoad = roadAt(Math.floor(x), Math.floor(z));
        const y = hAt(x, z);
        if (onBridge(x, z)) {
          // On a bridge: a plank under the sleepers instead of the gravel bed
          box(deck, x - W / 2, y + 0.0, z - D / 2, 0.9, 0.06, 0.5, yaw);
          box(sleepers, x - W / 2, y + 0.045, z - D / 2, 0.66, 0.04, 0.12, yaw);
        } else if (!onRoad) {
          quad(x, z, ux, uz, 0.25, 0.42, 0.025);
          // A sleeper across the track (0.55: it used to lie along the track)
          box(sleepers, x - W / 2, y + 0.045, z - D / 2, 0.66, 0.04, 0.12, yaw);
        }
        // Two rails (a little lower across a road, where they sit in the road surface)
        const ry = y + (onRoad ? 0.035 : 0.085);
        for (const side of [-1, 1]) {
          const px = x + -uz * side * GAUGE, pz = z + ux * side * GAUGE;
          box(steel, px - W / 2, ry, pz - D / 2, 0.045, 0.05, 0.5, yaw);
        }
      }
    }
    // The bends: gravel, sleepers across the curve and two curved rails, in short straight pieces
    const SEG = 6;
    for (const n of corners) {
      const [e0, e1] = n.edges;
      const cx = n.x + 0.5 * e0.dx + 0.5 * e1.dx, cz = n.z + 0.5 * e0.dz + 0.5 * e1.dz;
      const onP = (r, f) => { const co = Math.cos(f), si = Math.sin(f); return [cx - r * (e1.dx * co + e0.dx * si), cz - r * (e1.dz * co + e0.dz * si)]; };
      const v = (x, z, y) => [x - W / 2, hAt(x, z) + y, z - D / 2];
      for (let k = 0; k < SEG; k++) {
        const f0 = (k / SEG) * Math.PI / 2, f1 = ((k + 1) / SEG) * Math.PI / 2, fm = (f0 + f1) / 2;
        const [ix0, iz0] = onP(0.08, f0), [ox0, oz0] = onP(0.92, f0), [ix1, iz1] = onP(0.08, f1), [ox1, oz1] = onP(0.92, f1);
        const q = [v(ix0, iz0, 0.025), v(ox0, oz0, 0.025), v(ox1, oz1, 0.025), v(ix1, iz1, 0.025)];
        const area = (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]);
        for (const j of area < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) bed.push(...q[j]);
        // Sleepers along the radius, about as far apart as on the straight
        const [mx, mz] = onP(0.5, fm), [ax, az] = onP(0.2, fm), [bx, bz] = onP(0.8, fm);
        if (k % 3 === 1) box(sleepers, mx - W / 2, hAt(mx, mz) + 0.045, mz - D / 2, 0.66, 0.04, 0.12, Math.atan2(bx - ax, bz - az) + Math.PI / 2);
        // Two rails: a short straight piece on each radius
        for (const rr of [0.5 - GAUGE, 0.5 + GAUGE]) {
          const [x0, z0] = onP(rr, f0), [x1, z1] = onP(rr, f1);
          const px = (x0 + x1) / 2, pz = (z0 + z1) / 2, len = Math.hypot(x1 - x0, z1 - z0) + 0.02;
          box(steel, px - W / 2, hAt(px, pz) + 0.085, pz - D / 2, 0.045, 0.05, len, Math.atan2(x1 - x0, z1 - z0));
        }
      }
    }
    // Bridges: stone piers from the bottom up to the deck, and a low steel girder along each side
    for (const b of bridges) {
      const ux = b.axis === 'x' ? 1 : 0, uz = 1 - ux;
      const yaw = b.axis === 'x' ? Math.PI / 2 : 0;
      const span = b.a1 - b.a0;
      const n = Math.max(1, Math.round(span / 1.6));
      for (let k = 1; k < n; k++) {
        const a = b.a0 + (span * k) / n;
        const x = b.axis === 'x' ? a : b.c, z = b.axis === 'x' ? b.c : a;
        const top = bridgeDeckAt(b, a) - 0.03, bottom = Math.min(ground.heightAt(x, z), top - 0.2) - 0.1;
        box(piers, x - W / 2, (top + bottom) / 2, z - D / 2, 0.22, top - bottom, 0.7, yaw + Math.PI / 2);
      }
      for (let a = b.a0 + 0.5; a < b.a1 - 0.5 - 1e-6; a += 0.5) {
        const m = a + 0.25, y = bridgeDeckAt(b, m);
        for (const side of [-1, 1]) {
          const x = b.axis === 'x' ? m : b.c + side * 0.47, z = b.axis === 'x' ? b.c + side * 0.47 : m;
          box(girders, x - W / 2, y + 0.07, z - D / 2, 0.05, 0.16, 0.52, yaw);
        }
      }
    }
    if (deck.length) group.add(mesh(deck, deckMat, true));
    if (piers.length) group.add(mesh(piers, pierMat, true));
    if (girders.length) group.add(mesh(girders, girderMat, true));
    // Signals: a post beside the track before each junction, a dark head with a red lamp over a green one
    for (const sg of opts.signals || []) {
      const y = ground.heightAt(sg.x, sg.z);
      const g = new THREE.Group();
      g.position.set(sg.x - W / 2, y, sg.z - D / 2);
      g.rotation.y = sg.heading + Math.PI; // the lamps face the train coming
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.6, 6), darkMat);
      post.position.y = 0.3; post.castShadow = true;
      g.add(post);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.06), darkMat);
      head.position.y = 0.62;
      g.add(head);
      const red = new THREE.MeshStandardMaterial({ color: lampOff, emissive: '#ff3b2f', emissiveIntensity: 0, roughness: 0.4 });
      const green = new THREE.MeshStandardMaterial({ color: '#173d22', emissive: '#3dff6e', emissiveIntensity: 0, roughness: 0.4 });
      for (const [m, yy] of [[red, 0.67], [green, 0.57]]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10).rotateX(Math.PI / 2), m);
        lamp.position.set(0, yy, 0.035);
        g.add(lamp);
      }
      group.add(g);
      lights.push({ red, green, on: null });
    }
    if (bed.length) group.add(mesh(bed, bedMat, false));
    // Sleepers and rails are thin: left out where one cell covers too few pixels to show them; the bed stays (0.64)
    if (sleepers.length) { const me = mesh(sleepers, sleeperMat, false); me.userData.fine = true; me.name = 'rail-sleepers'; group.add(me); }
    if (steel.length) { const me = mesh(steel, steelMat, false); me.userData.fine = true; me.name = 'rail-steel'; group.add(me); }
    // Crossing gates: one on each side of the rail, on the right of the traffic that meets it
    for (const c of crossings) {
      const along = c.railAxis === 'x' ? [1, 0] : [0, 1];   // along the rail
      const across = c.railAxis === 'x' ? [0, 1] : [1, 0];  // along the road
      for (const side of [-1, 1]) {
        // Post at the road edge, a cell back from the rail
        const px = c.x + across[0] * side * 1.05 + along[0] * side * (c.roadHalf + 0.18);
        const pz = c.z + across[1] * side * 1.05 + along[1] * side * (c.roadHalf + 0.18);
        if (px < 0 || pz < 0 || px > W || pz > D) continue;
        const y = hAt(px, pz);
        const gate = new THREE.Group();
        gate.position.set(px - W / 2, y, pz - D / 2);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.62, 8), postMat);
        post.position.y = 0.31; post.castShadow = true;
        gate.add(post);
        // Two lamps on a black board, facing the road
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.03), darkMat);
        board.position.y = 0.5;
        const lamps = [], faces = [];
        for (const k of [-1, 1]) {
          const lm = new THREE.MeshStandardMaterial({ color: lampOff, emissive: '#ff3b2f', emissiveIntensity: 0, roughness: 0.4 });
          const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10).rotateX(Math.PI / 2), lm);
          lamp.position.set(k * 0.075, 0.5, 0);
          lamps.push(lm);
          const face = new THREE.Group();
          face.add(lamp);
          faces.push(face);
          gate.add(face);
        }
        gate.add(board);
        // The arm: hinged at the post, reaching across the near half of the road
        const hinge = new THREE.Group();
        hinge.position.y = 0.36;
        const len = c.roadHalf + 0.3;
        const arm = new THREE.Group();
        for (let i = 0; i < 4; i++) {
          const seg = new THREE.Mesh(new THREE.BoxGeometry(len / 4, 0.04, 0.03), i % 2 ? stripeMat : armMat);
          seg.position.x = (i + 0.5) * (len / 4);
          seg.castShadow = true;
          arm.add(seg);
        }
        hinge.add(arm);
        gate.add(hinge);
        // Turn the gate so its arm reaches across the lane (toward the road's middle) and its lamps face the traffic
        const ax = -along[0] * side, az = -along[1] * side; // toward the road middle
        const yaw = Math.atan2(-az, ax);
        gate.rotation.y = yaw;
        // Local +z points along (sin, cos) of the turn: put the lamps on the side that faces the cars coming in
        const zs = Math.sin(yaw) * across[0] * side + Math.cos(yaw) * across[1] * side >= 0 ? 1 : -1;
        for (const f of faces) f.position.z = zs * 0.025;
        group.add(gate);
        gates.push({ crossing: c, hinge, lamps, down: 0 });
      }
    }
    world.add(group);
    return group;
  }

  // closed: Set of crossings that are closed; t: world time (s) for the blinking
  // states (0.32): one boolean per signal, true for green
  function update(closed, dt, t, states = []) {
    lights.forEach((l, i) => {
      const go = states[i] !== false;
      if (l.on === go) return;
      l.on = go;
      l.red.emissiveIntensity = go ? 0 : 1.8; l.green.emissiveIntensity = go ? 1.6 : 0;
    });
    for (const g of gates) {
      const shut = closed.has(g.crossing);
      g.down += ((shut ? 1 : 0) - g.down) * Math.min(1, dt * 2.2);
      g.hinge.rotation.z = (1 - g.down) * 1.35; // up: nearly upright; down: level over the road
      const on = shut ? Math.floor(t * 2.2) % 2 : -1;
      g.lamps[0].emissiveIntensity = on === 0 ? 1.6 : 0;
      g.lamps[1].emissiveIntensity = on === 1 ? 1.6 : 0;
    }
  }
  function dispose(world) {
    if (!group) return;
    world.remove(group);
    group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    for (const l of lights) { l.red.dispose(); l.green.dispose(); }
    group = null; gates = []; lights = [];
  }
  return { build, update, dispose, get group() { return group; }, get gates() { return gates; }, get lights() { return lights; } };
}
