// Part: airport terminal (airport-terminal@2)
// 4×2 cells. A long low passenger terminal: a glass front in a light frame under a gently curved roof that reaches out
// over the kerb, a row of seats inside, a covered entrance in the middle, and a boarding bridge reaching out from the
// back toward the apron. No sign, logo or lettering. Pilots work here (does 'work', jobs: pilot); travellers wait
// inside (does 'wait') and sit on the seats (does 'sit'). The glass glows after dark and in fog. Snow on the roof in winter.
// frame 0 light grey, 1 white, 2 warm sand.
// @2 (0.79): 3.1 m high (was 2.3 m).
export const meta = {
  name: 'airport-terminal',
  version: 2,
  footprint: [4, 2],
  maxHeight: 1.7,
  budget: 1400,
  params: {
    frame: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work', 'wait', 'sit'],
  jobs: ['pilot'],
};

const FRAMES = ['#c9ccd0', '#eef0f1', '#d8cbb0'];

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

const SIZE = { x: lin(1), y: lin(1.35), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const frame = mat(FRAMES[Math.max(0, Math.min(2, Math.round(p.frame || 0)))]);
  const pave = mat('#bdb9b0'), dark = mat('#3a3d42'), roofMat = mat('#a9adb2'), seat = mat('#3f5f8a');
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const glass = new THREE.MeshStandardMaterial({ color: '#5d7684', emissive: '#ffe8b8', emissiveIntensity: 0, roughness: 0.2, flatShading: true, transparent: true, opacity: 0.7 });
  const W = 3.7, D = 1.2, H = 0.7, Z = -0.05;
  put(box(3.96, 0.03, 1.96, pave), 0, 0.015, 0).receiveShadow = true;
  // Floor slab, back wall and the two end walls
  put(box(W, 0.06, D, frame), 0, 0.06, Z).receiveShadow = true;
  put(box(W, H, 0.06, frame), 0, 0.09 + H / 2, Z - D / 2 + 0.03).castShadow = true;
  for (const sx of [-1, 1]) put(box(0.08, H, D, frame), sx * (W / 2 - 0.04), 0.09 + H / 2, Z).castShadow = true;
  // Glass front with thin mullions
  put(box(W - 0.16, H - 0.04, 0.03, glass), 0, 0.09 + H / 2, Z + D / 2 - 0.02);
  for (let i = 0; i <= 12; i++) put(box(0.025, H, 0.04, frame), -W / 2 + 0.08 + i * (W - 0.16) / 12, 0.09 + H / 2, Z + D / 2 - 0.01);
  put(box(W - 0.16, 0.025, 0.04, frame), 0, 0.09 + H * 0.55, Z + D / 2 - 0.01);
  // Seats inside, seen through the glass
  for (let i = 0; i < 6; i++) put(box(0.36, 0.1, 0.1, seat), -1.5 + i * 0.6, 0.15, Z + 0.1);
  // Curved roof: a shallow arch along the length, reaching out over the kerb
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, W + 0.16, 18, 1, true, -0.55, 1.1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), roofMat);
  roof.material.side = THREE.DoubleSide;
  put(roof, 0, 0.09 + H - 1.4 * Math.cos(0.55) + 0.02 - 0.02, Z + 0.1).castShadow = true;
  roof.scale.set(1, 0.55, 1);
  roof.position.y = 0.09 + H - 1.4 * 0.55 * Math.cos(0.55) - 0.005;
  // Roof edge posts along the kerb
  for (const x of [-1.6, -0.55, 0.55, 1.6]) put(box(0.04, H + 0.06, 0.04, frame), x, 0.03 + (H + 0.06) / 2, 0.8);
  // Covered entrance with a dark door opening
  put(box(0.6, 0.04, 0.4, frame), 0, 0.5, 0.65).castShadow = true;
  put(box(0.36, 0.38, 0.02, dark), 0, 0.28, Z + D / 2 + 0.006);
  // Boarding bridge from the back: a box tunnel on a leg, ending in a dark mouth
  put(box(0.24, 0.22, 0.28, frame), 1.2, 0.42, Z - D / 2 - 0.14).castShadow = true;
  put(box(0.04, 0.3, 0.04, dark), 1.2, 0.15, Z - D / 2 - 0.22);
  put(box(0.18, 0.16, 0.02, dark), 1.2, 0.42, Z - D / 2 - 0.285);
  // Snow on the roof
  const snow = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, W + 0.1, 18, 1, true, -0.45, 0.9).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), mat('#f4f6f8'));
  snow.scale.set(1, 0.55, 1);
  put(snow, 0, roof.position.y + 0.012, Z + 0.1);
  snow.visible = false;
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
