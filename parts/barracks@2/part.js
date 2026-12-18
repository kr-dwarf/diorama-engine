// Part: barracks (barracks@2)
// 3×2 cells. A long low barracks block: pale walls on a grey plinth, a shallow pitched roof, a row of windows on
// each long side, a covered front door with steps, and a small packed-earth drill square laid in front. No flag,
// crest, sign, number or lettering. Soldiers work here (does 'work', jobs: soldier): two drill on the square in
// front, others are inside. The windows glow after dark and in fog. Snow on the roof in winter.
// tone 0 sand, 1 pale green, 2 light grey.
// @2 (0.79): 2.9 m high (was 2.1 m).
export const meta = {
  name: 'barracks',
  version: 2,
  footprint: [3, 2],
  maxHeight: 1.55,
  budget: 1200,
  params: {
    tone: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work'],
  jobs: ['soldier'],
};

const TONES = ['#d6c9a6', '#b9c4a4', '#c9cbc6'];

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

const SIZE = { x: lin(1), y: lin(1.4), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wall = mat(TONES[Math.max(0, Math.min(2, Math.round(p.tone || 0)))]);
  const plinth = mat('#8d8b85'), roofM = mat('#5a6050'), dark = mat('#3a3d38'), earth = mat('#b8a47e'), trim = mat('#efece4');
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const glass = new THREE.MeshStandardMaterial({ color: '#4a5458', emissive: '#ffe2a8', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  // The block sits at the back; the drill square takes the front
  const W = 2.8, D = 1.0, Z = -0.42, H = 0.5;
  put(box(2.96, 0.02, 0.86, earth), 0, 0.01, 0.55).receiveShadow = true;
  put(box(W + 0.06, 0.08, D + 0.06, plinth), 0, 0.04, Z).receiveShadow = true;
  put(box(W, H, D, wall), 0, 0.08 + H / 2, Z).castShadow = true;
  // Roof: two slopes meeting over the middle, with a little overhang
  const pitch = 0.32, half = (D + 0.08) / 2, slope = Math.hypot(half, 0.22);
  for (const s of [-1, 1]) {
    const r = put(box(W + 0.12, 0.04, slope, roofM), 0, 0.08 + H + 0.11, Z + s * half / 2);
    r.rotation.x = s * pitch * 1.25;
    r.castShadow = true;
  }
  for (const sx of [-1, 1]) {
    const gable = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, 0.2)]);
    const gm = put(new THREE.Mesh(new THREE.ShapeGeometry(gable), wall), sx * (W / 2 + 0.001), 0.08 + H, Z);
    gm.rotation.y = sx * Math.PI / 2;
  }
  // Windows on both long sides, the door in the middle of the front with a small porch roof and steps
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = -1.15 + i * 0.46;
    if (s === 1 && Math.abs(x) < 0.2) continue;
    put(box(0.2, 0.2, 0.02, glass), x, 0.36, Z + s * (D / 2 + 0.005));
    put(box(0.24, 0.025, 0.035, trim), x, 0.25, Z + s * (D / 2 + 0.01));
  }
  put(box(0.24, 0.32, 0.02, dark), 0, 0.24, Z + D / 2 + 0.006);
  put(box(0.4, 0.03, 0.22, roofM), 0, 0.46, Z + D / 2 + 0.11).castShadow = true;
  for (const sx of [-1, 1]) put(box(0.025, 0.36, 0.025, trim), sx * 0.18, 0.27, Z + D / 2 + 0.2);
  put(box(0.36, 0.04, 0.1, plinth), 0, 0.02, Z + D / 2 + 0.08);
  // Drill square: a pale painted line round its edge and a low kerb of white stones
  for (const sx of [-1, 1]) put(box(0.02, 0.005, 0.7, trim), sx * 1.3, 0.022, 0.56);
  put(box(2.62, 0.005, 0.02, trim), 0, 0.022, 0.91);
  for (let i = 0; i < 9; i++) put(box(0.06, 0.04, 0.06, trim), -1.4 + i * 0.35, 0.02, 0.93);
  // Snow on the roof
  const snow = new THREE.Group();
  for (const s of [-1, 1]) {
    const r = box(W + 0.1, 0.02, slope - 0.04, mat('#f4f6f8'));
    r.position.set(0, 0.08 + H + 0.14, Z + s * half / 2);
    r.rotation.x = s * pitch * 1.25;
    snow.add(r);
  }
  snow.visible = false;
  g.add(snow);
  g.userData = { glass, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.glass.emissiveIntensity = u.phase !== 'day' || u.weather === 'fog' ? 0.9 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
