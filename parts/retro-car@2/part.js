// Part: 1980s sedan (retro-car@2)
// A boxy three-box sedan of the 1980s, a mover part (kind: 'mover') with its front at +z. No brand, no logo.
// Flat hood and trunk, an upright cabin, chrome bumpers and square headlights.
// color 0 cream, 1 maroon, 2 navy, 3 gray, 4 gold brown.
// Head and tail lights and a lit cabin come on at dusk, night, dawn, and in rain or fog.
// @2 (0.79): 4.1 m long (was 2.5 m).
export const meta = {
  name: 'retro-car',
  version: 2,
  kind: 'mover',
  speed: 2.5,
  footprint: [1, 2],
  maxHeight: 0.9,
  budget: 700,
  params: {
    color: { type: 'number', min: 0, max: 4, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#e6dcc0', '#7a2b2e', '#2c3a5c', '#8e9296', '#9a7a48'];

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

const SIZE = { x: lin(1.15), y: lin(1.15), z: lin(1.65) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const car = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const paint = mat(COLORS[Math.max(0, Math.min(4, Math.round(p.color)))]);
  const chrome = mat('#cfd3d6');

  const wheelGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10).rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo, mat('#25282b'));
    w.position.set(sx * 0.24, 0.1, sz * 0.31);
    car.add(w);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 8).rotateZ(Math.PI / 2), chrome);
    cap.position.set(sx * 0.285, 0.1, sz * 0.31);
    car.add(cap);
  }
  // Long, low body with a flat hood and trunk
  const body = box(0.56, 0.18, 0.96, paint);
  body.position.y = 0.19;
  body.castShadow = true;
  car.add(body);
  const stripe = box(0.57, 0.03, 0.9, chrome);
  stripe.position.y = 0.21;
  car.add(stripe);
  // Upright cabin with flat glass and thin pillars
  const glass = mat('glass').clone();
  const cabin = box(0.5, 0.2, 0.44, glass);
  cabin.position.set(0, 0.38, -0.05);
  car.add(cabin);
  const roof = box(0.52, 0.04, 0.42, paint);
  roof.position.set(0, 0.5, -0.05);
  roof.castShadow = true;
  car.add(roof);
  for (const pz of [-0.25, 0.15]) {
    const pil = box(0.51, 0.2, 0.04, paint);
    pil.position.set(0, 0.38, pz);
    car.add(pil);
  }
  // Chrome bumpers and a grille
  for (const bz of [-1, 1]) {
    const b = box(0.6, 0.06, 0.04, chrome);
    b.position.set(0, 0.13, bz * 0.48);
    car.add(b);
  }
  const grille = box(0.24, 0.07, 0.02, mat('#3a3d40'));
  grille.position.set(0, 0.22, 0.485);
  car.add(grille);
  // Square headlights and red tail lights
  const headMat = new THREE.MeshStandardMaterial({ color: '#dcd8c8', emissive: '#000000', roughness: 0.4, flatShading: true });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#7a1f1a', emissive: '#000000', roughness: 0.5, flatShading: true });
  for (const sx of [-1, 1]) {
    const h = box(0.08, 0.07, 0.02, headMat);
    h.position.set(sx * 0.2, 0.22, 0.485);
    car.add(h);
    const t = box(0.12, 0.06, 0.02, tailMat);
    t.position.set(sx * 0.2, 0.22, -0.485);
    car.add(t);
  }
  car.userData = { glass, headMat, tailMat, phase: 'day', weather: 'clear' };
  return car;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.headMat.emissive.set(on ? '#ffe9b0' : '#000000');
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissive.set(on ? '#ff3b2e' : '#000000');
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
  u.glass.color.set(dark ? '#e8c27a' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#4a3816' : '#000000');
}
