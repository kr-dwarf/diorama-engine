// Part: country signal box (signal-box@2)
// 2×2 cells. The cabin a signalman worked the points and signals from: a brick lower storey, a wooden upper room
// with a band of windows on three sides, a hipped slate roof with a stove pipe, and an outside wooden stair with a
// landing at the door. The windows glow after dark and in fog, and snow settles on the roof in winter. No text.
// paint 0 cream and green, 1 red-brown and white, 2 grey-blue and white.
// @2 (0.79): 5.7 m high (was 4.1 m).
export const meta = {
  name: 'signal-box',
  version: 2,
  footprint: [2, 2],
  maxHeight: 2.4,
  budget: 1600,
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const PAINTS = [['#e6dcc0', '#3f6b4f'], ['#8a4a35', '#efe9dc'], ['#7d93a3', '#eeeae2']];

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
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const [wallC, trimC] = PAINTS[Math.max(0, Math.min(2, Math.round(p.paint)))];
  const wall = mat(wallC), trim = mat(trimC), brick = mat('#8a4a3a'), dark = mat('#3a332d'), plank = mat('#7a5a3e');
  const glass = new THREE.MeshStandardMaterial({ color: '#2d3640', emissive: '#000000', roughness: 0.3, flatShading: true });

  // The box stands at the back (-z) of its cells; the stair climbs at the front
  const W = 1.3, D = 1.0, CZ = -0.4, B = 0.55, U = 0.5;
  const base = put(box(W, B, D, brick), 0, B / 2, CZ);
  base.castShadow = true; base.receiveShadow = true;
  put(box(0.3, 0.32, 0.02, dark), 0.3, 0.17, CZ + D / 2 + 0.01);
  put(box(W + 0.06, 0.05, D + 0.06, trim), 0, B + 0.025, CZ);
  const room = put(box(W, U, D, wall), 0, B + 0.05 + U / 2, CZ);
  room.castShadow = true;
  // Window band on the front and both ends, with glazing bars
  const wy = B + 0.05 + U * 0.58, wh = U * 0.5;
  put(box(W - 0.16, wh, 0.02, glass), 0, wy, CZ + D / 2 + 0.011);
  for (const s of [-1, 1]) put(box(0.02, wh, D - 0.2, glass), s * (W / 2 + 0.011), wy, CZ);
  for (let k = 0; k < 6; k++) put(box(0.025, wh + 0.02, 0.03, trim), -W / 2 + 0.08 + k * ((W - 0.16) / 5), wy, CZ + D / 2 + 0.02);
  put(box(W - 0.12, 0.03, 0.03, trim), 0, wy - wh / 2 - 0.015, CZ + D / 2 + 0.02);
  // Hipped roof: a squashed four-sided cone
  const top = B + 0.05 + U;
  const roof = put(new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.42, 4, 1).rotateY(Math.PI / 4), mat('#4b5257')), 0, top + 0.21, CZ);
  roof.scale.set(0.84, 1, 0.66);
  roof.castShadow = true;
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(0.98, 0.3, 4, 1).rotateY(Math.PI / 4), mat('snow')), 0, top + 0.29, CZ);
  snow.scale.set(0.8, 1, 0.62); snow.visible = false;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6), dark), 0.38, top + 0.34, CZ - 0.2);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.04, 6), dark), 0.38, top + 0.52, CZ - 0.2);
  // Outside stair along the front to a landing at the door on the right end
  const LX = W / 2 + 0.15, LZ = CZ + 0.15;
  put(box(0.34, 0.04, 0.44, plank), LX, B + 0.03, LZ);
  for (const s of [-1, 1]) put(box(0.04, B + 0.03, 0.04, dark), LX + 0.13, (B + 0.03) / 2, LZ + s * 0.18);
  put(box(0.02, 0.36, 0.26, dark), W / 2 + 0.011, B + 0.05 + 0.18, LZ);
  const steps = 6;
  for (let k = 0; k < steps; k++) {
    const y = (k + 0.5) * (B / steps);
    put(box(0.3, 0.03, 0.1, plank), LX, y, LZ + 0.27 + (steps - k) * 0.1);
  }
  for (const s of [-1, 1]) {
    const str = put(box(0.03, 0.05, 0.84, dark), LX + s * 0.16, B * 0.5, LZ + 0.62);
    str.rotation.x = 0.74;
  }
  const rail = put(box(0.03, 0.03, 0.78), LX + 0.15, B * 0.5 + 0.28, LZ + 0.6);
  rail.material = dark; rail.rotation.x = -0.62;
  put(box(0.03, B + 0.32, 0.03, dark), LX + 0.15, (B + 0.32) / 2, LZ + 0.94);
  g.userData.glass = glass;
  g.userData.snow = snow;
  g.userData.phase = 'day'; g.userData.season = 'summer'; g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const lit = u.phase !== 'day' || u.weather === 'fog';
  u.glass.color.set(lit ? '#f2d9a6' : '#2d3640');
  u.glass.emissive.set(lit ? '#5e4018' : '#000000');
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
