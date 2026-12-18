// Part: driverless shuttle (shuttle@2)
// A mover part (kind: 'mover') with its front at +z that drives on roads. A small rounded pod with no driver's seat:
// big glass sides, the same face at both ends, a light strip front and back, and a sensor dome on the roof that turns
// as it drives. The light strips and the cabin glow after dark and in rain or fog. No brand, no logo.
// color 0 white, 1 silver, 2 mint, 3 graphite.
// @2 (0.79): 4.8 m long and 2.3 m high (was 2.4 m and 1.9 m).
export const meta = {
  name: 'shuttle',
  version: 2,
  kind: 'mover',
  speed: 2.2,
  footprint: [1, 2],
  maxHeight: 1.05,
  budget: 900,
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#eef0ee', '#b9bdc2', '#9fd3c2', '#3a3f45'];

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

const SIZE = { x: lin(1.35), y: lin(1.2), z: lin(2.05) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const body = mat(COLORS[Math.max(0, Math.min(3, Math.round(p.color)))]);
  // Small wheels set in at the corners
  const wheelGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.07, 10).rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(new THREE.Mesh(wheelGeo, mat('#25282b')), sx * 0.25, 0.09, sz * 0.3);
  // Low body with rounded ends (a box between two half cylinders)
  const lower = at(box(0.58, 0.2, 0.6, body), 0, 0.2, 0);
  lower.castShadow = true;
  for (const s of [-1, 1]) {
    const end = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.2, 12, 1, false, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI).rotateY(0), body);
    end.scale.z = 0.55;
    at(end, 0, 0.2, s * 0.3).castShadow = true;
  }
  // Glass cabin and a rounded roof
  const glass = mat('glass').clone();
  const cabin = at(box(0.54, 0.3, 0.74, glass), 0, 0.45, 0);
  cabin.castShadow = true;
  for (const s of [-1, 1]) for (const x of [-0.26, 0.26]) at(box(0.04, 0.3, 0.04, body), x, 0.45, s * 0.36);
  const roof = at(box(0.58, 0.06, 0.8, body), 0, 0.63, 0);
  roof.castShadow = true;
  // Light strips across both ends
  const strip = new THREE.MeshStandardMaterial({ color: '#cfe6ff', emissive: '#9fe8ff', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  for (const s of [-1, 1]) at(box(0.4, 0.035, 0.02, strip), 0, 0.27, s * 0.46);
  // A door line on the right side
  at(box(0.005, 0.26, 0.2, mat('#8e9296')), 0.275, 0.45, 0.05);
  // Sensor dome that turns
  at(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.04, 10), mat('metal')), 0, 0.68, 0);
  const sensor = new THREE.Group();
  sensor.position.set(0, 0.7, 0);
  g.add(sensor);
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 10), mat('#2b2f33'));
  dome.position.y = 0.035;
  sensor.add(dome);
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), strip);
  eye.position.set(0, 0.04, 0.06);
  sensor.add(eye);
  g.userData = { glass, strip, sensor, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.strip.emissiveIntensity = on ? 1.5 : 0.35;
  u.glass.color.set(dark ? '#e3edf2' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#2a3d47' : '#000000');
}

export function tick(obj, dt) {
  obj.userData.sensor.rotation.y += dt * 4;
}
