// Part: bus stop (bus-stop@2)
// 2×1 cells. A shelter with a glass back, a bench, a roof and a sign pole. No names or logos.
// The roof light comes on at dusk, at night, at dawn and in rain or fog. Snow settles on the roof in winter.
// @2 (0.79): lower roof, 2.7 m high (was 4.1 m); the seat stays where people sit.
export const meta = {
  name: 'bus-stop',
  version: 2,
  footprint: [2, 1],
  maxHeight: 1.15,
  budget: 400,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const FRAMES = ['#3f7fbf', '#4f9a5a', '#3e4347'];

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

const SIZE = { x: lin(1), y: knee(0.4, 0.54), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, params) {
  const { THREE, mat } = ctx;
  const stop = new THREE.Group();
  const frame = mat(FRAMES[Math.min(2, Math.max(0, Math.round(params.color)))]);
  const H = 1.25;
  // Four posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, H, 0.05), frame);
    post.position.set(sx * 0.6, H / 2, sz * 0.2 - 0.05);
    stop.add(post);
  }
  // Glass back wall
  const glass = new THREE.MeshStandardMaterial({ color: '#9fc3d6', transparent: true, opacity: 0.45, roughness: 0.2, flatShading: true });
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.02), glass);
  back.position.set(0, 0.2 + 0.45, -0.25);
  stop.add(back);
  // Roof and its light strip
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.62), frame);
  roof.position.set(0, H + 0.03, -0.05);
  roof.castShadow = true;
  stop.add(roof);
  const lightMat = new THREE.MeshStandardMaterial({ color: '#e8e4d8', emissive: '#000000', roughness: 0.5, flatShading: true });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.06), lightMat);
  strip.position.set(0, H - 0.01, -0.05);
  stop.add(strip);
  const snow = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 0.6), mat('snow'));
  snow.position.set(0, H + 0.085, -0.05);
  snow.visible = false;
  stop.add(snow);
  // Bench inside
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.2), mat('#9a6a3e'));
  seat.position.set(0, 0.34, -0.14);
  stop.add(seat);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.16), mat('metal'));
    leg.position.set(sx * 0.42, 0.16, -0.14);
    stop.add(leg);
  }
  // Sign pole with a plain round sign
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.45, 6), mat('metal'));
  pole.position.set(0.85, 0.725, 0.3);
  stop.add(pole);
  const sign = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12).rotateX(Math.PI / 2), frame);
  sign.position.set(0.85, 1.5, 0.3);
  stop.add(sign);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.01), mat('#f4f2ec'));
  mark.position.set(0.85, 1.5, 0.32);
  stop.add(mark);
  stop.userData = { lightMat, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return stop;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const on = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.lightMat.emissive.set(on ? '#fff1c4' : '#000000');
  u.lightMat.emissiveIntensity = on ? 1.3 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
