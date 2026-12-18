// Part: bus (bus-basic@2)
// A mover part (kind: 'mover'), front at +z. The engine drives it along roads in the right-hand lane.
// color 0 blue (trunk), 1 green (branch), 2 yellow (circular), 3 red (express), after Seoul bus colors.
// Headlights and cabin lights come on at dusk, night, dawn, and in rain or fog.
// @2 (0.79): 8.6 m long and 3 m high (was 4.8 m and 2.7 m).
export const meta = {
  name: 'bus-basic',
  version: 2,
  kind: 'mover',
  speed: 2.2,
  footprint: [1, 4],
  maxHeight: 1.35,
  budget: 800,
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#3f7fbf', '#4f9a5a', '#e0a526', '#d8483a'];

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

const SIZE = { x: lin(1.15), y: lin(1.1), z: lin(1.8) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, params) {
  const { THREE, mat } = ctx;
  const bus = new THREE.Group();
  const color = COLORS[Math.min(3, Math.max(0, Math.round(params.color)))];

  // Four wheels (touching the ground)
  const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10).rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo, mat('#26292c'));
    w.position.set(sx * 0.35, 0.16, sz * 0.6);
    bus.add(w);
  }
  // Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.85, 1.9), mat(color));
  body.position.y = 0.18 + 0.425;
  body.castShadow = true;
  bus.add(body);
  // White band along the bottom
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.81, 0.08, 1.91), mat('#f4f2ec'));
  band.position.y = 0.42;
  bus.add(band);
  // Side window band and windshield (cabin light at night)
  const glass = mat('glass').clone();
  const side = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.3, 1.5), glass);
  side.position.set(0, 0.78, -0.1);
  bus.add(side);
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.03), glass);
  front.position.set(0, 0.76, 0.955);
  bus.add(front);
  // Destination sign
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.03), mat('#ffb347'));
  sign.position.set(0, 0.98, 0.955);
  bus.add(sign);
  // Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 1.6), mat('#e9e6df'));
  roof.position.y = 1.03 + 0.03;
  bus.add(roof);
  // Headlights
  const lightMat = new THREE.MeshStandardMaterial({ color: '#d9d4c3', emissive: '#000000', roughness: 0.4, flatShading: true });
  for (const sx of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.03), lightMat);
    l.position.set(sx * 0.26, 0.3, 0.955);
    bus.add(l);
  }
  bus.userData = { glass, lightMat, phase: 'day', weather: 'clear' };
  return bus;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.lightMat.emissive.set(on ? '#fff1c4' : '#000000');
  u.lightMat.emissiveIntensity = on ? 1.5 : 0;
  u.glass.color.set(dark ? '#ffd27a' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#7a5a20' : '#000000');
}
