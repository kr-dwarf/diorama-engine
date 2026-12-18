// Part: utility pole (utility-pole@2)
// 1×1 cells. A gray concrete pole with a crossarm and insulators, an optional round transformer, and a street light
// on a short arm that comes on from dusk to dawn and in fog. Snow sits on the crossarm and transformer in winter.
// @2 (0.79): 9 m high (was 7.3 m).
export const meta = {
  name: 'utility-pole',
  version: 2,
  footprint: [1, 1],
  maxHeight: 4,
  budget: 700,
  params: {
    transformer: { type: 'number', min: 0, max: 1, default: 1 },
    lamp: { type: 'number', min: 0, max: 1, default: 1 },
  },
  listens: ['dayPhase', 'season', 'weather'],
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

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const H = 2.9;
  const concrete = mat('#a9a69e');
  const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 8), mat('#8d8a84'));
  footing.position.y = 0.04;
  g.add(footing);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, H, 8), concrete);
  pole.position.y = H / 2;
  pole.castShadow = true;
  g.add(pole);
  // Crossarm with three insulators on top
  const armY = H - 0.18;
  const arm = box(0.8, 0.06, 0.07, mat('#6b6f73'));
  arm.position.y = armY;
  g.add(arm);
  const insMat = mat('#e8e4da');
  for (const x of [-0.34, 0, 0.34]) {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.1, 6), insMat);
    ins.position.set(x, armY + 0.08, 0);
    g.add(ins);
  }
  const snows = [];
  const armSnow = box(0.8, 0.03, 0.07, mat('snow'));
  armSnow.position.y = armY + 0.045;
  armSnow.visible = false;
  g.add(armSnow);
  snows.push(armSnow);
  // Transformer: a round can on a bracket, on the back
  if (Math.round(p.transformer) === 1) {
    const bracket = box(0.06, 0.06, 0.2, mat('#6b6f73'));
    bracket.position.set(0, H - 0.75, -0.11);
    g.add(bracket);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 10), mat('#7f8a86'));
    can.position.set(0, H - 0.75, -0.25);
    can.castShadow = true;
    g.add(can);
    const canSnow = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 10), mat('snow'));
    canSnow.position.set(0, H - 0.75 + 0.185, -0.25);
    canSnow.visible = false;
    g.add(canSnow);
    snows.push(canSnow);
  }
  // Street light on a short arm toward the front
  let lampMat = null;
  if (Math.round(p.lamp) === 1) {
    const larm = box(0.04, 0.04, 0.34, mat('metal'));
    larm.position.set(0, H - 0.55, 0.19);
    larm.rotation.x = -0.15;
    g.add(larm);
    const head = box(0.12, 0.06, 0.18, mat('metal'));
    head.position.set(0, H - 0.52, 0.38);
    g.add(head);
    lampMat = new THREE.MeshStandardMaterial({ color: '#e9e4d0', emissive: '#000000', roughness: 0.5, flatShading: true });
    const bulb = box(0.09, 0.03, 0.12, lampMat);
    bulb.position.set(0, H - 0.565, 0.38);
    g.add(bulb);
  }
  // A paper notice strip wrapped around the pole at eye level (blank)
  const notice = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.18, 8), mat('#efe9d8'));
  notice.position.y = 0.9;
  g.add(notice);
  g.userData = { lampMat, snows, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  if (u.lampMat) {
    const on = u.phase !== 'day' || u.weather === 'fog';
    u.lampMat.emissive.set(on ? '#ffe2a3' : '#000000');
    u.lampMat.emissiveIntensity = on ? 1.5 : 0;
  }
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snows) m.visible = snowy;
}
