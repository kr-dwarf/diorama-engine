// Part: clinic (clinic@2)
// 2×1 cells. A small one-storey neighborhood clinic: cream walls with a pale teal band, wide front windows, a glass
// double door under a little canopy with a ramp up to it, and two potted plants. No sign, cross or other emblem.
// Doctors and nurses work here (does 'work', jobs: doctor, nurse). Windows and the door glow after dark and in fog.
// Snow on the roof in winter.
// @2 (0.79): 3 m high (was 2.4 m).
export const meta = {
  name: 'clinic',
  version: 2,
  footprint: [2, 1],
  maxHeight: 1.4,
  budget: 700,
  params: {},
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work'],
  jobs: ['doctor', 'nurse'],
};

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

const SIZE = { x: lin(1), y: lin(1.25), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const cream = mat('#efe9dc'), teal = mat('#7fbdb6');
  const glow = new THREE.MeshStandardMaterial({ color: '#45606a', emissive: '#fff1c9', emissiveIntensity: 0, roughness: 0.25, flatShading: true });
  const W = 1.86, D = 0.66, H = 0.82, Z = -0.13;
  put(box(1.96, 0.03, 0.96, mat('#c4c0b6')), 0, 0.015, 0).receiveShadow = true;
  put(box(W, H, D, cream), 0, 0.03 + H / 2, Z).castShadow = true;
  put(box(W + 0.01, 0.1, D + 0.01, teal), 0, 0.03 + H - 0.12, Z); // band
  put(box(W + 0.04, 0.08, D + 0.04, mat('#d9d2c2')), 0, 0.03 + H + 0.04, Z).castShadow = true; // parapet roof
  const fz = Z + D / 2 + 0.006;
  // Wide windows either side of the door
  for (const x of [-0.6, 0.6]) {
    put(box(0.5, 0.36, 0.012, glow), x, 0.4, fz);
    put(box(0.52, 0.03, 0.03, mat('#cfc8b6')), x, 0.21, fz + 0.01); // sill
  }
  // Glass double door, canopy and ramp
  put(box(0.34, 0.5, 0.012, glow), 0, 0.03 + 0.25, fz);
  put(box(0.012, 0.5, 0.016, mat('#8f969b')), 0, 0.03 + 0.25, fz + 0.004);
  put(box(0.5, 0.03, 0.22, teal), 0, 0.62, fz + 0.1).castShadow = true;
  put(box(0.42, 0.03, 0.26, mat('#b9b4a8')), 0, 0.045, fz + 0.13);
  // Two potted plants by the door
  for (const x of [-0.3, 0.3]) {
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 8), mat('#9a6a4a')), x, 0.07, fz + 0.1);
    put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), mat('#4f8a5b')), x, 0.17, fz + 0.1);
  }
  const snow = put(box(W + 0.02, 0.04, D + 0.02, mat('snow')), 0, 0.03 + H + 0.1, Z);
  snow.visible = false;
  g.userData = { glow, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const on = u.phase !== 'day' || u.weather === 'fog';
  u.glow.emissiveIntensity = on ? 1.1 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
