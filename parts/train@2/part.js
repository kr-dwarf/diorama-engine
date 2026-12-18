// Part: electric commuter train (train@2)
// A mover part (kind: 'mover', travel: 'rail') that runs on rails. Two to four silver cars with a colored stripe,
// a dark window band, doors on both sides and a driver's cab with a sloped windshield at each end, so it can run
// either way. A pantograph on the first car touches the (unseen) wire. Windows and lamps light up after dark and
// in rain or fog. No brand, no logo, no number.
// Each car is a child group marked userData.car with userData.length, so the engine can bend the train car by car.
// cars: 2-4. stripe 0 green, 1 blue, 2 orange, 3 red.
// @2 (0.79): 3.7 m high and wider (was 2.3 m).
export const meta = {
  name: 'train',
  version: 2,
  kind: 'mover',
  travel: 'rail',
  speed: 3.2,
  footprint: [1, 12],
  maxHeight: 1.55,
  budget: 4000,
  params: {
    cars: { type: 'number', min: 2, max: 4, default: 3 },
    stripe: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const STRIPES = ['#2f9e5a', '#2f6fc4', '#e07a1f', '#c8372d'];
const LEN = 2.6, GAP = 0.12;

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

const SIZE = { x: lin(1.35), y: lin(1.6), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const n = Math.max(2, Math.min(4, Math.round(p.cars)));
  const body = mat('#d9dde0');
  const stripe = mat(STRIPES[Math.max(0, Math.min(3, Math.round(p.stripe)))]);
  const dark = mat('#2b3035');
  const under = mat('#3a3d40');
  // Own materials for what lights up, so other parts never glow with it
  const glass = new THREE.MeshStandardMaterial({ color: '#33404c', emissive: '#000000', roughness: 0.25, flatShading: true });
  const lamp = new THREE.MeshStandardMaterial({ color: '#f3efe0', emissive: '#fff1c4', emissiveIntensity: 0.2, roughness: 0.3, flatShading: true });
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const total = n * LEN + (n - 1) * GAP;
  for (let i = 0; i < n; i++) {
    const car = new THREE.Group();
    car.userData = { car: true, length: LEN };
    car.position.z = total / 2 - i * (LEN + GAP) - LEN / 2;
    const put = (o, x, y, z) => { o.position.set(x, y, z); car.add(o); return o; };
    // Two bogies with their wheels, standing on the rails
    for (const s of [-1, 1]) {
      put(box(0.5, 0.1, 0.5, under), 0, 0.05, s * 0.85);
      for (const w of [-1, 1]) put(box(0.04, 0.12, 0.16, dark), w * 0.27, 0.06, s * 0.85 + 0.15);
    }
    // Floor frame and body
    put(box(0.6, 0.05, LEN - 0.04, under), 0, 0.125, 0);
    put(box(0.62, 0.44, LEN - 0.1, body), 0, 0.37, 0).castShadow = true;
    // Roof with a gentle hump and some boxes on it
    put(box(0.56, 0.05, LEN - 0.14, mat('#c6cacd')), 0, 0.615, 0).castShadow = true;
    put(box(0.3, 0.05, 0.5, mat('#9aa0a5')), 0, 0.665, i === 0 ? -0.5 : 0);
    // Stripe and window band on both sides
    for (const sx of [-1, 1]) {
      put(box(0.006, 0.05, LEN - 0.12, stripe), sx * 0.313, 0.23, 0);
      put(box(0.006, 0.13, LEN - 0.5, glass), sx * 0.313, 0.45, 0);
      // Two doors, each a slightly darker panel with a window
      for (const dz of [-0.7, 0.7]) {
        put(box(0.008, 0.36, 0.26, mat('#c4c9cc')), sx * 0.314, 0.34, dz);
        put(box(0.01, 0.12, 0.16, glass), sx * 0.315, 0.45, dz);
      }
    }
    // Cabs at both ends of the train: sloped windshield, a stripe and two lamps
    const cabEnds = [];
    if (i === 0) cabEnds.push(1);
    if (i === n - 1) cabEnds.push(-1);
    for (const e of cabEnds) {
      const z0 = e * (LEN / 2 - 0.05);
      const nose = put(box(0.6, 0.3, 0.08, body), 0, 0.3, z0 + e * 0.04);
      nose.castShadow = true;
      const ws = put(box(0.52, 0.2, 0.03, glass), 0, 0.5, z0 + e * 0.025);
      ws.rotation.x = e * -0.25;
      put(box(0.6, 0.05, 0.01, stripe), 0, 0.23, z0 + e * 0.085);
      for (const lx of [-0.2, 0.2]) put(box(0.08, 0.05, 0.02, lamp), lx, 0.31, z0 + e * 0.09);
    }
    // Gangway between cars
    if (i < n - 1) put(box(0.36, 0.38, GAP + 0.02, dark), 0, 0.36, -(LEN / 2 + GAP / 2 - 0.01));
    // Pantograph on the first car: a folding frame on the roof and a bar on top
    if (i === 0) {
      put(box(0.34, 0.03, 0.08, dark), 0, 0.655, 0.42);
      for (const sx of [-0.1, 0.1]) {
        const mast = put(box(0.03, 0.26, 0.03, dark), sx, 0.765, 0.4);
        mast.rotation.x = 0.35;
      }
      put(box(0.42, 0.025, 0.06, dark), 0, 0.9, 0.355);
    }
    g.add(car);
  }
  g.userData.glow = { glass, lamp, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, state) {
  const u = obj.userData.glow;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.lamp.emissiveIntensity = on ? 1.6 : 0.2;
  u.glass.color.set(dark ? '#f2e7c8' : '#33404c');
  u.glass.emissive.set(dark ? '#5a4a22' : '#000000');
}
