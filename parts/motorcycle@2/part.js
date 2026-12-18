// Part: motorcycle (motorcycle@2)
// A road motorcycle with its rider, a mover part (kind: 'mover') that keeps to the roads, front at +z: two spoked
// wheels, a fuel tank, a seat and a handlebar, and a rider leaning a little forward in a jacket and a full helmet
// with a dark visor. No name, logo, number plate, number, symbol or lettering. color 0 red, 1 black, 2 blue (the
// bike's paint and the rider's jacket). The headlight and the tail light come on at dusk, night, dawn and in rain
// or fog.
// @2 (0.79): 2.2 m long (was 1.9 m).
export const meta = {
  name: 'motorcycle',
  version: 2,
  kind: 'mover',
  speed: 2.6,
  footprint: [1, 1],
  maxHeight: 0.6,
  budget: 1200,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = [['#c0362c', '#3a3f45'], ['#2b2d30', '#6b4a32'], ['#2f62a8', '#2d3540']];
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
// A light of its own: dark by day, lit by react
const lamp = (THREE, color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.4, flatShading: true });
const pick = (list, v) => list[Math.max(0, Math.min(list.length - 1, Math.round(Number(v) || 0)))];
// Lights come on at dusk, night and dawn, and in rain or fog
function lightsOn(u, s) {
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  return u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
}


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

const SIZE = { x: lin(1.1), y: lin(1), z: lin(1.13) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const K = kit(THREE);
  const [paint, jacket] = pick(COLORS, p.color), tyre = '#222426', chrome = '#b8bec2', dark = '#2f3236', skin = '#2a2a2a';
  // Wheels with a hub, the frame between them and the forks
  for (const z of [0.27, -0.27]) {
    K.cyl('body', 0.11, 0.11, 0.05, 14, tyre, 0, 0.11, z, 0, 0, Math.PI / 2);
    K.cyl('body', 0.04, 0.04, 0.06, 8, chrome, 0, 0.11, z, 0, 0, Math.PI / 2);
  }
  K.box('body', 0.05, 0.05, 0.5, dark, 0, 0.17, 0);
  K.box('body', 0.03, 0.2, 0.03, chrome, 0, 0.2, 0.3, -0.35, 0, 0);
  K.box('body', 0.1, 0.1, 0.16, dark, 0, 0.17, 0.02); // engine
  K.cyl('body', 0.02, 0.02, 0.26, 6, chrome, 0.06, 0.12, -0.15, Math.PI / 2, 0, 0); // exhaust
  // Tank, seat, tail and front guard
  K.box('body', 0.12, 0.08, 0.16, paint, 0, 0.27, 0.12);
  K.box('body', 0.11, 0.04, 0.22, dark, 0, 0.27, -0.08);
  K.box('body', 0.1, 0.04, 0.12, paint, 0, 0.27, -0.24);
  K.box('body', 0.06, 0.02, 0.14, paint, 0, 0.23, 0.29);
  K.box('body', 0.26, 0.02, 0.02, chrome, 0, 0.35, 0.24); // handlebar
  // Rider: legs, body leaning forward, arms to the bar, helmet and visor
  for (const sx of [-1, 1]) {
    K.box('body', 0.05, 0.05, 0.16, jacket, sx * 0.07, 0.31, 0.0);
    K.box('body', 0.045, 0.12, 0.05, '#2d3138', sx * 0.08, 0.22, 0.1);
    K.box('body', 0.04, 0.04, 0.2, jacket, sx * 0.1, 0.42, 0.14, 0.45, 0, 0);
  }
  K.box('body', 0.18, 0.22, 0.12, jacket, 0, 0.44, -0.02, 0.35, 0, 0);
  K.add('body', new THREE.SphereGeometry(0.075, 10, 8), paint, 0, 0.6 - 0.075, 0.05);
  K.box('body', 0.1, 0.04, 0.02, skin, 0, 0.525, 0.12);
  K.box('head', 0.05, 0.04, 0.02, null, 0, 0.3, 0.33);
  K.box('tail', 0.05, 0.03, 0.02, null, 0, 0.3, -0.31);
  const headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22');
  const g = new THREE.Group();
  g.add(K.mesh('body', mat('#ffffff', { vertexColors: true })), K.mesh('head', headMat), K.mesh('tail', tailMat));
  g.userData = { headMat, tailMat, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
}
