// Part: post box (postbox@2)
// 1×1 cell. A generic red street post box on a short stand, with a slot and a collection plate. No logo or name.
// Snow settles on the top in winter or while it snows.
// @2 (0.79): 1.4 m high (was 2.6 m).
export const meta = {
  name: 'postbox',
  version: 2,
  footprint: [1, 1],
  maxHeight: 0.65,
  budget: 200,
  params: {},
  listens: ['season', 'weather'],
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

const SIZE = { x: lin(0.55), y: lin(0.55), z: lin(0.55) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx) {
  const { THREE, mat } = ctx;
  const box = new THREE.Group();
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), mat('metal'));
  stand.position.y = 0.1;
  box.add(stand);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, 0.34), mat('#c8463b'));
  body.position.y = 0.2 + 0.31;
  body.castShadow = true;
  box.add(body);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), mat('#b33d33'));
  top.position.y = 0.82;
  box.add(top);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.02), mat('#2b2f33'));
  slot.position.set(0, 0.7, 0.175);
  box.add(slot);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.02), mat('#f4f2ec'));
  plate.position.set(0, 0.5, 0.175);
  box.add(plate);
  const snow = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.36, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), mat('snow'));
  snow.position.y = 0.84;
  snow.scale.set(1, 0.6, 1);
  snow.visible = false;
  box.add(snow);
  box.userData = { snow, season: 'summer', weather: 'clear' };
  return box;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
