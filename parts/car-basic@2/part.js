// Part: car (car-basic@2)
// A small generic passenger car, a mover part (kind: 'mover') with its front at +z. No brand, no logo.
// style 0 sedan (a trunk at the back), 1 hatchback (the cabin runs to the back).
// color 0 white, 1 silver, 2 black, 3 red, 4 blue, 5 green.
// Headlights, tail lights and a lit cabin come on at dusk, night, dawn, and in rain or fog.
// @2 (0.79): 4.2 m long, as a real car (was 2.5 m).
export const meta = {
  name: 'car-basic',
  version: 2,
  kind: 'mover',
  speed: 2.8,
  footprint: [1, 2],
  maxHeight: 0.85,
  budget: 600,
  params: {
    color: { type: 'number', min: 0, max: 5, default: 0 },
    style: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#eeece6', '#b9bdc2', '#2c2f33', '#c8463b', '#3e6fb0', '#4d8a5c'];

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

const SIZE = { x: lin(1.28), y: lin(1.1), z: lin(1.73) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, params) {
  const { THREE, mat } = ctx;
  const car = new THREE.Group();
  const color = COLORS[Math.min(5, Math.max(0, Math.round(params.color)))];
  const hatch = Math.round(params.style) === 1;

  // Four wheels (touching the ground)
  const wheelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10).rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo, mat('#25282b'));
    w.position.set(sx * 0.24, 0.11, sz * 0.3);
    car.add(w);
  }
  // Lower body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.95), mat(color));
  body.position.y = 0.1 + 0.1;
  body.castShadow = true;
  car.add(body);
  // Cabin and windows (lit at night)
  const glass = mat('glass').clone();
  const cabLen = hatch ? 0.6 : 0.48;
  const cabZ = hatch ? -0.13 : -0.04;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, cabLen), glass);
  cabin.position.set(0, 0.3 + 0.1, cabZ);
  car.add(cabin);
  // Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, cabLen - 0.06), mat(color));
  roof.position.set(0, 0.5 + 0.02, cabZ);
  roof.castShadow = true;
  car.add(roof);
  // Pillars between the windows (body color)
  const pillar = new THREE.BoxGeometry(0.51, 0.2, 0.04);
  for (const pz of [cabZ - cabLen / 2 + 0.02, cabZ + cabLen / 2 - 0.02]) {
    const p = new THREE.Mesh(pillar, mat(color));
    p.position.set(0, 0.4, pz);
    car.add(p);
  }
  // Bumpers
  for (const bz of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.04), mat('#3a3d40'));
    b.position.set(0, 0.13, bz * 0.47);
    car.add(b);
  }
  // Head and tail lights
  const headMat = new THREE.MeshStandardMaterial({ color: '#dcd8c8', emissive: '#000000', roughness: 0.4, flatShading: true });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#7a1f1a', emissive: '#000000', roughness: 0.5, flatShading: true });
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.02), headMat);
    h.position.set(sx * 0.18, 0.24, 0.48);
    car.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.02), tailMat);
    t.position.set(sx * 0.18, 0.24, -0.48);
    car.add(t);
  }
  car.userData = { glass, headMat, tailMat, phase: 'day', weather: 'clear' };
  return car;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.headMat.emissive.set(on ? '#fff1c4' : '#000000');
  u.headMat.emissiveIntensity = on ? 1.4 : 0;
  u.tailMat.emissive.set(on ? '#ff3b2e' : '#000000');
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
  u.glass.color.set(dark ? '#e8c27a' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#4a3816' : '#000000');
}
