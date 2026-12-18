// Part: fire engine (fire-engine@2)
// A red town fire engine, a mover part (kind: 'mover') with its front at +z: a short cab, a body with silver lockers
// down both sides, a white band, and a ladder lying on the roof. No crest, no number, no writing and no logo.
// It answers fires (meta.emergency 'fire', 0.76): on a call its light bar flashes red, half and half; it drives to the
// house on fire and stays beside it until the fire is out. Head and tail lights come on at dusk, night, dawn and in
// rain or fog.
// @2 (0.79): 7.4 m long and 2.9 m high (was 4.8 m and 1.9 m).
export const meta = {
  name: 'fire-engine',
  version: 2,
  kind: 'mover',
  speed: 2.3,
  footprint: [1, 3],
  maxHeight: 1.35,
  budget: 900,
  params: {},
  listens: ['dayPhase', 'weather'],
  emergency: 'fire',
};

// Pieces that move together are joined into one mesh. Plain colors are painted on the corners and share one
// material (as people@2 do); each light keeps a material of its own. Movers are drawn one by one, so this keeps
// each one to a handful of meshes.
function kit(THREE) {
  const lists = new Map();
  const e = new THREE.Euler(), q = new THREE.Quaternion(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function add(key, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    g.applyMatrix4(new THREE.Matrix4().compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    if (!lists.has(key)) lists.set(key, []);
    lists.get(key).push([g, color, geo.type]);
  }
  function mesh(key, material) {
    const list = lists.get(key) || [];
    const painted = !!material.vertexColors;
    const n = list.reduce((s, [g]) => s + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = painted ? new Float32Array(n * 3) : null;
    const c = new THREE.Color();
    let o = 0;
    const pieces = [];
    for (const [g, color, kind] of list) {
      const k = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (col) { c.set(color); for (let v = 0; v < k; v++) col.set([c.r, c.g, c.b], (o + v) * 3); }
      pieces.push([o, k, kind]);
      o += k;
      g.dispose();
    }
    lists.delete(key);
    const out = new THREE.BufferGeometry();
    out.userData.pieces = pieces;
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(out, material);
    m.castShadow = true;
    return m;
  }
  return {
    add, mesh,
    box: (key, w, h, d, color, ...p) => add(key, new THREE.BoxGeometry(w, h, d), color, ...p),
    cyl: (key, r1, r2, h, seg, color, ...p) => add(key, new THREE.CylinderGeometry(r1, r2, h, seg), color, ...p),
  };
}
// A light of its own: dark by day, lit by react or tick
const lamp = (THREE, color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.4, flatShading: true });

// Sizes (0.79): this is @1 resized to the size chart (docs/size-chart.md); @1 stays as it was for saved scenes.
// Every point of the part moves by the maps in SIZE (x across, y up, z along), the same on every piece, so pieces
// that touched still touch and nothing leaves the ground. Round pieces (wheels, poles, domes, lamps) stay round:
// their middle goes where the maps put it, they rest where they rested, and they grow with the height around them.
const lin = k => a => a * k;
const knee = (at, k) => a => (a <= at ? a : at + (a - at) * k);
const ROUND = /Cylinder|Sphere|Torus|Cone|Capsule|Circle|Lathe/;
function reshape(THREE, root, f) {
  const slope = (g, a) => (g(a + 0.005) - g(a - 0.005)) / 0.01;
  const near = (a, b) => Math.abs(a - b) <= 0.12 * Math.max(a, b, 1e-6);
  const plain = { s: null, move: p => new THREE.Vector3(f.x(p.x), f.y(p.y), f.z(p.z)) };
  function roundMove(box) {
    const c = box.getCenter(new THREE.Vector3()), e = box.getSize(new THREE.Vector3());
    const k = { x: slope(f.x, c.x), y: slope(f.y, c.y), z: slope(f.z, c.z) };
    let s;
    if (near(e.x, e.y) && near(e.y, e.z)) { const u = Math.min(k.x, k.y, k.z); s = { x: u, y: u, z: u }; }
    else if (near(e.y, e.z)) s = { x: k.x, y: k.y, z: k.y };
    else if (near(e.x, e.y)) s = { x: k.y, y: k.y, z: k.z };
    else if (near(e.x, e.z)) { const u = Math.min(k.x, k.z); s = { x: u, y: k.y, z: u }; }
    else return plain;
    const to = new THREE.Vector3(f.x(c.x), f.y(box.min.y) + (e.y * s.y) / 2, f.z(c.z));
    return { s, move: p => new THREE.Vector3(to.x + (p.x - c.x) * s.x, to.y + (p.y - c.y) * s.y, to.z + (p.z - c.z) * s.z) };
  }
  root.updateMatrixWorld(true);
  const back0 = root.matrixWorld.clone().invert();
  const rest = new Map(), now = new Map([[root, new THREE.Matrix4()]]), plans = new Map(), nodes = [];
  root.traverse(o => { if (o !== root) { nodes.push(o); rest.set(o, new THREE.Matrix4().multiplyMatrices(back0, o.matrixWorld)); } });
  const v = new THREE.Vector3(), nv = new THREE.Vector3();
  for (const o of nodes) {
    const g = o.isMesh && o.geometry;
    if (!g || !g.attributes.position) continue;
    const pieces = g.userData.pieces || [[0, g.attributes.position.count, g.type]];
    plans.set(o, pieces.map(([start, count, kind]) => {
      if (!ROUND.test(kind || '')) return [start, count, plain];
      const box = new THREE.Box3();
      for (let i = start; i < start + count; i++) box.expandByPoint(v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(rest.get(o)));
      return [start, count, roundMove(box)];
    }));
  }
  // Each piece's own middle goes where its map puts it, parents first, so turning parts still turn on their axles
  for (const o of nodes) {
    const list = plans.get(o), m = list && list.length === 1 ? list[0][2] : plain;
    const want = m.move(new THREE.Vector3().setFromMatrixPosition(rest.get(o)));
    const up = now.get(o.parent) || new THREE.Matrix4();
    o.position.copy(want.applyMatrix4(up.clone().invert()));
    o.updateMatrix();
    now.set(o, up.clone().multiply(o.matrix));
  }
  for (const [o, list] of plans) {
    const g = o.geometry.clone(), pos = g.attributes.position, nor = g.attributes.normal;
    const was = rest.get(o), back = now.get(o).clone().invert();
    const nWas = new THREE.Matrix3().getNormalMatrix(was), nBack = new THREE.Matrix3().getNormalMatrix(back);
    for (const [start, count, m] of list) for (let i = start; i < start + count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(was);
      const s = m.s || { x: slope(f.x, v.x), y: slope(f.y, v.y), z: slope(f.z, v.z) };
      const w = m.move(v).applyMatrix4(back);
      pos.setXYZ(i, w.x, w.y, w.z);
      if (nor) {
        nv.fromBufferAttribute(nor, i).applyMatrix3(nWas);
        nv.set(nv.x / s.x, nv.y / s.y, nv.z / s.z).applyMatrix3(nBack).normalize();
        nor.setXYZ(i, nv.x, nv.y, nv.z);
      }
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    o.geometry = g;
  }
  return root;
}

const SIZE = { x: lin(1.3), y: lin(1.55), z: lin(1.55) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx) {
  const { THREE, mat } = ctx;
  const K = kit(THREE);
  const red = '#c8302a', dark = '#2a2c2f', tyre = '#25282b', glass = '#34404c', steel = '#c9ccd0', white = '#f2efe6';
  // Six wheels: two at the front, two pairs at the back
  for (const sx of [-1, 1]) for (const z of [0.6, -0.28, -0.6]) K.cyl('body', 0.12, 0.12, 0.09, 10, tyre, sx * 0.3, 0.12, z, 0, 0, Math.PI / 2);
  K.box('body', 0.62, 0.08, 1.84, dark, 0, 0.17, 0);
  // Cab, its windscreen and side windows, the bumper
  K.box('body', 0.66, 0.42, 0.5, red, 0, 0.42, 0.66);
  K.box('body', 0.58, 0.15, 0.02, glass, 0, 0.53, 0.915);
  K.box('body', 0.67, 0.13, 0.3, glass, 0, 0.53, 0.7);
  K.box('body', 0.68, 0.06, 0.04, steel, 0, 0.18, 0.93);
  // Body with three silver lockers a side, the white band and the rear step
  K.box('body', 0.68, 0.46, 1.22, red, 0, 0.44, -0.27);
  for (const z of [-0.62, -0.27, 0.08]) K.box('body', 0.69, 0.27, 0.3, steel, 0, 0.45, z);
  K.box('body', 0.69, 0.035, 1.84, white, 0, 0.27, 0);
  K.box('body', 0.6, 0.04, 0.08, steel, 0, 0.2, -0.92);
  // The ladder on the roof, on a turntable at the back
  K.box('body', 0.24, 0.06, 0.24, steel, 0, 0.7, -0.66);
  for (const sx of [-1, 1]) K.box('body', 0.03, 0.03, 1.5, steel, sx * 0.15, 0.75, -0.18);
  for (let i = 0; i < 11; i++) K.box('body', 0.3, 0.02, 0.02, steel, 0, 0.75, -0.88 + i * 0.14);
  // Light bar on the cab roof, two halves that flash in turn
  K.box('body', 0.5, 0.03, 0.1, dark, 0, 0.645, 0.68);
  K.box('lampA', 0.2, 0.06, 0.09, null, -0.12, 0.69, 0.68);
  K.box('lampB', 0.2, 0.06, 0.09, null, 0.12, 0.69, 0.68);
  for (const sx of [-1, 1]) {
    K.box('head', 0.1, 0.06, 0.02, null, sx * 0.22, 0.3, 0.92);
    K.box('tail', 0.09, 0.07, 0.02, null, sx * 0.25, 0.3, -0.9);
  }
  const lampA = lamp(THREE, '#e23a2a'), lampB = lamp(THREE, '#ff6a3a'), headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22');
  const truck = new THREE.Group();
  truck.add(K.mesh('body', mat('#ffffff', { vertexColors: true })), K.mesh('lampA', lampA), K.mesh('lampB', lampB), K.mesh('head', headMat), K.mesh('tail', tailMat));
  truck.userData = { lampA, lampB, headMat, tailMat, phase: 'day', weather: 'clear', call: false };
  return truck;
}

// Lights come on at dusk, night and dawn, and in rain or fog
function lightsOn(u, s) {
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  return u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
}

// The light bar flashes, its two halves in turn, while the engine says it is on a call (obj.userData.call)
export function tick(obj, dt, t) {
  const u = obj.userData;
  const k = Math.floor((t || 0) * 6) % 2;
  u.lampA.emissiveIntensity = u.call ? (k ? 2.4 : 0.1) : 0;
  u.lampB.emissiveIntensity = u.call ? (k ? 0.1 : 2.4) : 0;
}
