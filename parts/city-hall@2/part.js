// Part: city hall (city-hall@2)
// 3×2 cells. A plain two-storey civic building: pale stone walls, two rows of tall windows, a porch of four columns
// under a low triangular gable in the middle, wide steps up to the door, and a small round dome on top. No crest,
// flag, sign or lettering. Clerks work here (does 'work', jobs: clerk). Windows glow after dark and in fog, and the
// lobby stays lit a little later. Snow on the roof and the dome in winter.
// @2 (0.79): 6 m high (was 5 m).
export const meta = {
  name: 'city-hall',
  version: 2,
  footprint: [3, 2],
  maxHeight: 2.55,
  budget: 1400,
  params: {
    stone: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work'],
  jobs: ['clerk'],
};

const STONES = [['#e6e0d2', '#cfc6b2'], ['#d9d4cc', '#b9b2a6'], ['#e9dcc6', '#cdb894']];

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

const SIZE = { x: lin(1), y: lin(1.2), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const [wallC, trimC] = STONES[Math.max(0, Math.min(2, Math.round(p.stone || 0)))];
  const wall = mat(wallC), trim = mat(trimC), roofM = mat('#6f7a80');
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const glow = new THREE.MeshStandardMaterial({ color: '#4a5a66', emissive: '#ffefc4', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  const W = 2.7, D = 1.0, H = 1.2, Z = -0.4;
  // Paved forecourt
  put(box(2.96, 0.03, 1.96, mat('#c9c4b8')), 0, 0.015, 0).receiveShadow = true;
  // Base course, walls, cornice and roof
  put(box(W + 0.06, 0.1, D + 0.06, trim), 0, 0.08, Z);
  put(box(W, H, D, wall), 0, 0.13 + H / 2, Z).castShadow = true;
  put(box(W + 0.02, 0.04, D + 0.02, trim), 0, 0.13 + 0.6, Z); // band between floors
  put(box(W + 0.08, 0.08, D + 0.08, trim), 0, 0.13 + H + 0.04, Z).castShadow = true; // cornice
  put(box(W - 0.04, 0.05, D - 0.04, roofM), 0, 0.13 + H + 0.105, Z);
  const fz = Z + D / 2 + 0.006;
  // Two rows of tall windows, leaving the middle for the porch
  for (const y of [0.42, 1.0]) for (const x of [-1.15, -0.85, -0.55, 0.55, 0.85, 1.15]) {
    put(box(0.15, 0.3, 0.012, glow), x, 0.13 + y - 0.13, fz);
    put(box(0.19, 0.03, 0.03, trim), x, 0.13 + y - 0.3, fz + 0.01);
  }
  for (const x of [-0.18, 0.18]) put(box(0.15, 0.3, 0.012, glow), x, 0.13 + 1.0 - 0.13, fz); // upper middle windows
  put(box(0.3, 0.42, 0.012, glow), 0, 0.13 + 0.21, fz); // door
  // Porch: four columns, an architrave and a low gable
  const pz = fz + 0.2;
  for (const x of [-0.39, -0.13, 0.13, 0.39]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.62, 8), wall), x, 0.13 + 0.31 + 0.06, pz).castShadow = true;
  put(box(0.94, 0.08, 0.36, trim), 0, 0.13 + 0.72, pz - 0.04).castShadow = true;
  // The gable: a low triangular prism across the porch
  const gable = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.36, 3).rotateX(-Math.PI / 2).scale(1, 0.34, 1), wall);
  put(gable, 0, 0.13 + 0.76 + 0.094, pz - 0.04).castShadow = true;
  // Steps up to the porch
  for (let k = 0; k < 3; k++) put(box(1.04 - k * 0.04, 0.045, 0.16, trim), 0, 0.03 + 0.0225 + k * 0.045, fz + 0.44 - k * 0.1);
  put(box(0.98, 0.06, 0.34, trim), 0, 0.16, pz - 0.02);
  // A drum and a small dome on the roof
  const top = 0.13 + H + 0.13;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 12), wall), 0, top + 0.1, Z).castShadow = true;
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; put(box(0.06, 0.11, 0.01, glow), Math.sin(a) * 0.222, top + 0.1, Z + Math.cos(a) * 0.222).rotation.y = a; }
  put(new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), roofM), 0, top + 0.2, Z).castShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 6), trim), 0, top + 0.48, Z);
  // Low hedges and two lamps along the forecourt
  for (const x of [-1.05, 1.05]) {
    put(box(0.6, 0.1, 0.14, mat('#4f7a4f')), x, 0.08, 0.62).castShadow = true;
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.42, 6), mat('#3a3d42')), x * 0.52, 0.24, 0.74);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 5), glow), x * 0.52, 0.47, 0.74);
  }
  const snow = new THREE.Group();
  snow.add(put(box(W + 0.06, 0.04, D + 0.06, mat('snow')), 0, 0.13 + H + 0.15, Z));
  snow.add(put(new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 4, 0, Math.PI * 2, 0, Math.PI / 3), mat('snow')), 0, top + 0.215, Z));
  snow.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.565, 0.565, 0.37, 3).rotateX(-Math.PI / 2).scale(1, 0.34, 1), mat('snow')), 0, 0.13 + 0.76 + 0.1, pz - 0.04));
  g.add(snow);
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
  u.glow.emissiveIntensity = on ? (u.phase === 'night' ? 0.8 : 1.1) : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
