// Part: low wooden fence of today (fence@2)
// 1×1 cell of a picket fence that meets the fences next to it (meta.joins): a straight run, a corner, a T or a cross.
// Alone, or with one neighbor, it stands straight along its own x (its turn decides the way).
// paint 0: white painted, 1: plain brown wood. Snow lies on the top rail in winter.
// @2 (0.79): 1.4 m high (was 1.6 m).
export const meta = {
  name: 'fence',
  version: 2,
  footprint: [1, 1],
  maxHeight: 0.7,
  budget: 900,
  joins: 'fence',
  params: {
    paint: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
};

const ARMS = { px: 0, nx: Math.PI, pz: -Math.PI / 2, nz: Math.PI / 2 };
const OPPOSITE = { px: 'nx', nx: 'px', pz: 'nz', nz: 'pz' };
const H = 0.5;

function armsFor(joins) {
  const j = joins || {};
  const on = Object.keys(ARMS).filter(k => j[k]);
  if (on.length === 0) return ['px', 'nx'];
  if (on.length === 1) return [on[0], OPPOSITE[on[0]]];
  return on;
}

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

const SIZE = { x: lin(1), y: lin(0.85), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wood = mat(Math.round(params.paint) === 1 ? '#8a6542' : '#f1efe8');
  const snows = [];
  // Middle post with a small pointed top
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, H + 0.08, 0.08), wood);
  post.position.y = (H + 0.08) / 2;
  post.castShadow = true;
  g.add(post);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.07, 4), wood);
  tip.position.y = H + 0.08 + 0.035;
  tip.rotation.y = Math.PI / 4;
  g.add(tip);
  for (const side of armsFor(ctx.joins)) {
    const arm = new THREE.Group();
    arm.rotation.y = ARMS[side];
    // Two rails from the post to the edge of the cell
    for (const y of [0.16, 0.38]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.03), wood);
      rail.position.set(0.25, y, 0.035);
      rail.castShadow = true;
      arm.add(rail);
    }
    // Two pickets, a quarter cell apart, so the run looks even across cells
    for (const x of [0.125, 0.375]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, H, 0.025), wood);
      p.position.set(x, H / 2, 0.065);
      p.castShadow = true;
      arm.add(p);
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.06, 4), wood);
      pt.position.set(x, H + 0.03, 0.065);
      pt.rotation.y = Math.PI / 4;
      pt.scale.set(1, 1, 0.35);
      arm.add(pt);
    }
    const snow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.05), mat('snow'));
    snow.position.set(0.25, 0.38 + 0.04, 0.035);
    snow.visible = false;
    arm.add(snow);
    snows.push(snow);
    g.add(arm);
  }
  g.userData.snows = snows;
  g.userData.season = 'summer';
  g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const on = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = on;
}
