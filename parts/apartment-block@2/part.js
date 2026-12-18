// Part: 1980s apartment block (apartment-block@2)
// 3×2 cells. A plain concrete slab of three to five storeys: a balcony with an iron rail on every upper floor, a
// band of windows on each floor front and back, a colored stripe down each end wall (no numbers or names), a
// stair tower and a round water tank on the flat roof, and a small entrance canopy. Windows glow after dark and
// in rain or fog. Snow on the roof in winter.
// @2 (0.79): 2.9 m a floor (was 2.3 m).
export const meta = {
  name: 'apartment-block',
  version: 2,
  footprint: [3, 2],
  maxHeight: 6.25,
  budget: 1400,
  params: {
    floors: { type: 'number', min: 3, max: 5, default: 5 },
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const STRIPES = ['#c25a4a', '#4a7ab0', '#5a9a6a'];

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

const SIZE = { x: lin(1), y: lin(1.3), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const n = Math.max(3, Math.min(5, Math.round(p.floors)));
  const stripe = mat(STRIPES[Math.max(0, Math.min(2, Math.round(p.paint)))]);
  const wall = mat('#d9d4c8'), concrete = mat('#9b968c'), rail = mat('#5d6266');
  const glow = new THREE.MeshStandardMaterial({ color: '#8fa6b2', emissive: '#ffd99a', emissiveIntensity: 0, roughness: 0.25, flatShading: true });
  const W = 2.7, D = 1.1, CZ = -0.2, FH = 0.8, B = 0.06;
  const F = CZ + D / 2, K = CZ - D / 2, R = B + n * FH;
  put(box(W + 0.06, B, D + 0.06, concrete), 0, B / 2, CZ);
  const body = put(box(W, n * FH, D, wall), 0, B + (n * FH) / 2, CZ);
  body.castShadow = true;
  body.receiveShadow = true;
  for (let f = 0; f < n; f++) {
    const y0 = B + f * FH;
    put(box(W - 0.3, 0.32, 0.02, glow), 0, y0 + 0.42, F + 0.011);
    put(box(W - 0.3, 0.28, 0.02, glow), 0, y0 + 0.44, K - 0.011);
    if (f > 0) {
      put(box(W - 0.1, 0.04, 0.22, concrete), 0, y0 + 0.02, F + 0.11);
      put(box(W - 0.1, 0.16, 0.025, rail), 0, y0 + 0.12, F + 0.21);
    }
  }
  for (const s of [-1, 1]) put(box(0.02, n * FH, 0.3, stripe), s * (W / 2 + 0.01), B + (n * FH) / 2, CZ + 0.1);
  // Entrance canopy over the door in the middle of the ground floor
  put(box(0.36, 0.5, 0.02, mat('#6b4e38')), 0, B + 0.25, F + 0.012);
  put(box(0.56, 0.04, 0.2, concrete), 0, B + 0.6, F + 0.1);
  // Roof: slab, parapet, stair tower and water tank
  put(box(W + 0.04, 0.06, D + 0.04, concrete), 0, R + 0.03, CZ);
  put(box(W, 0.1, 0.04, concrete), 0, R + 0.11, F - 0.02);
  put(box(W, 0.1, 0.04, concrete), 0, R + 0.11, K + 0.02);
  const tower = put(box(0.5, 0.36, 0.46, wall), 0.7, R + 0.06 + 0.18, CZ - 0.12);
  tower.castShadow = true;
  put(box(0.54, 0.04, 0.5, concrete), 0.7, R + 0.06 + 0.38, CZ - 0.12);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 10), mat('#3f6fa8')), -0.8, R + 0.06 + 0.13, CZ - 0.1);
  const snow = put(box(W - 0.12, 0.03, D - 0.14, mat('snow')), 0, R + 0.075, CZ);
  snow.visible = false;
  const towerSnow = put(box(0.5, 0.03, 0.46, mat('snow')), 0.7, R + 0.06 + 0.415, CZ - 0.12);
  towerSnow.visible = false;
  g.userData = { glow, snows: [snow, towerSnow], floors: n, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = dark ? 0.8 : 0;
  const snow = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snows) m.visible = snow;
}
