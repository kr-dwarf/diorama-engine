// Part: public phone booth (phone-booth@2)
// 1×1 cells. A glass phone booth on a low step, with a colored frame and roof, a phone on the back wall and a light
// in the roof that comes on in the evening, at night and in fog. No name or logo. Snow on the roof in winter.
// @2 (0.79): 2.3 m high (was 2.9 m).
export const meta = {
  name: 'phone-booth',
  version: 2,
  footprint: [1, 1],
  maxHeight: 1.05,
  budget: 500,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const FRAMES = ['#d8792f', '#3f6ea8', '#c8463b'];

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

const SIZE = { x: lin(1), y: lin(0.8), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const S = 0.5, H = 1.0, base = 0.05;
  const frame = mat(FRAMES[Math.max(0, Math.min(2, Math.round(p.color)))]);

  const step = box(S + 0.1, base, S + 0.1, mat('#9b968c'));
  step.position.y = base / 2;
  g.add(step);
  // Four corner posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const post = box(0.05, H, 0.05, frame);
    post.position.set(sx * (S / 2 - 0.025), base + H / 2, sz * (S / 2 - 0.025));
    post.castShadow = true;
    g.add(post);
  }
  // Back wall (solid) with the phone, glass on the sides and the door at the front
  const back = box(S - 0.05, H, 0.03, frame);
  back.position.set(0, base + H / 2, -S / 2 + 0.02);
  g.add(back);
  const glass = new THREE.MeshStandardMaterial({ color: '#a9c6d4', transparent: true, opacity: 0.45, roughness: 0.1, flatShading: true });
  for (const sx of [-1, 1]) {
    const side = box(0.02, H * 0.78, S - 0.06, glass);
    side.position.set(sx * (S / 2 - 0.025), base + H * 0.5, 0);
    g.add(side);
  }
  const door = box(S - 0.06, H * 0.78, 0.02, glass);
  door.position.set(0, base + H * 0.5, S / 2 - 0.025);
  g.add(door);
  // Low panels under the glass and a band at the top
  for (const sz of [-1, 1]) {
    const band = box(S, 0.08, 0.05, frame);
    band.position.set(0, base + H - 0.04, sz * (S / 2 - 0.025));
    g.add(band);
  }
  for (const sx of [-1, 1]) {
    const band = box(0.05, 0.08, S, frame);
    band.position.set(sx * (S / 2 - 0.025), base + H - 0.04, 0);
    g.add(band);
  }
  // Phone on the back wall: a box, a handset and a cord block
  const phone = box(0.16, 0.22, 0.08, mat('#e9e4d6'));
  phone.position.set(0, base + 0.62, -S / 2 + 0.075);
  g.add(phone);
  const handset = box(0.04, 0.16, 0.04, mat('#2b2f33'));
  handset.position.set(-0.1, base + 0.62, -S / 2 + 0.08);
  g.add(handset);
  // Roof with a light under it
  const roof = box(S + 0.1, 0.06, S + 0.1, frame);
  roof.position.y = base + H + 0.03;
  roof.castShadow = true;
  g.add(roof);
  const lightMat = new THREE.MeshStandardMaterial({ color: '#f0ead8', emissive: '#000000', roughness: 0.5, flatShading: true });
  const light = box(0.16, 0.03, 0.16, lightMat);
  light.position.y = base + H - 0.015;
  g.add(light);
  const snow = box(S + 0.06, 0.05, S + 0.06, mat('snow'));
  snow.position.y = base + H + 0.085;
  snow.visible = false;
  g.add(snow);
  g.userData = { lightMat, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const on = u.phase !== 'day' || u.weather === 'fog';
  u.lightMat.emissive.set(on ? '#fff0c8' : '#000000');
  u.lightMat.emissiveIntensity = on ? 1.4 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
