// Part: guardrail (guardrail@2)
// 1×1 cell of steel roadside barrier that joins the guardrails next to it (meta.joins), on the sides and on the
// corners too (meta.joinsDiagonal), so a row of them is one long rail: straight, turning a corner, or running
// at a slant. Each cell has one post in the middle; the ribbed beam runs from it to every joined neighbor. Where a run
// stops, the beam turns down into the ground. Nothing written on it. Snow lies along the
// top of the beam in winter. shape is kept for older scenes and no longer changes anything: the ends are found by
// themselves.
// @2 (0.79): 0.8 m high (was 0.6 m).
export const meta = {
  name: 'guardrail',
  version: 2,
  footprint: [1, 1],
  maxHeight: 0.4,
  budget: 700,
  joins: 'guardrail',
  joinsDiagonal: true,
  params: {
    shape: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season'],
};

// Direction of each side and corner in the part's frame ([x, z])
const SIDES = { px: [1, 0], nx: [-1, 0], pz: [0, 1], nz: [0, -1] };
const CORNERS = { pxpz: [1, 1], pxnz: [1, -1], nxpz: [-1, 1], nxnz: [-1, -1] };
const turn = ([x, z]) => Math.atan2(-z, x);

// Which ways the beam goes from the post: the joined sides and corners. Alone, a short piece along the part's own x
// with both ends turned down; with one neighbor, on through the post, the far end turned down.
function waysFor(joins) {
  const j = joins || {};
  const joined = [...Object.keys(SIDES).filter(k => j[k]).map(k => ({ dir: SIDES[k], open: false })),
    ...Object.keys(CORNERS).filter(k => j[k]).map(k => ({ dir: CORNERS[k], open: false }))];
  if (joined.length === 0) return [{ dir: SIDES.px, open: true }, { dir: SIDES.nx, open: true }];
  if (joined.length === 1) {
    const d = joined[0].dir;
    joined.push({ dir: [-d[0], -d[1]], open: true });
  }
  return joined;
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

const SIZE = { x: lin(1), y: lin(1.24), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const steel = mat('#b9bec2', { roughness: 0.45, metalness: 0.5 }), post = mat('#8d9398', { roughness: 0.6, metalness: 0.3 });
  const white = mat('#f4f6f8');
  const snows = [];
  const add = (parent, geo, m, x, y, z, rz = 0) => {
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z);
    me.rotation.z = rz;
    me.castShadow = true;
    me.receiveShadow = true;
    parent.add(me);
    return me;
  };
  // The post in the middle of the cell, and the block that holds the beam
  add(g, new THREE.BoxGeometry(0.06, 0.22, 0.06), post, 0, 0.11, 0);
  add(g, new THREE.BoxGeometry(0.07, 0.11, 0.07), steel, 0, 0.18, 0);
  for (const way of waysFor(ctx.joins)) {
    const arm = new THREE.Group();
    arm.rotation.y = turn(way.dir);
    // A corner is further away: the beam reaches just short of the cell's corner, where the next one starts
    const reach = way.dir[0] && way.dir[1] ? Math.SQRT2 * 0.5 - 0.025 : 0.5;
    const len = way.open ? 0.2 : reach;
    // The beam: a flat face with a ridge along the middle
    add(arm, new THREE.BoxGeometry(len, 0.09, 0.025), steel, len / 2, 0.18, 0);
    add(arm, new THREE.BoxGeometry(len, 0.025, 0.035), steel, len / 2, 0.18, 0);
    // The end: the beam bends down into the ground
    if (way.open) add(arm, new THREE.BoxGeometry(0.32, 0.09, 0.025), steel, 0.33, 0.115, 0, -0.5);
    const snow = add(arm, new THREE.BoxGeometry(len, 0.025, 0.04), white, len / 2, 0.237, 0);
    snow.castShadow = false;
    snow.visible = false;
    snows.push(snow);
    g.add(arm);
  }
  g.userData.snows = snows;
  return g;
}

export function react(obj, s) {
  if (s.season) for (const sn of obj.userData.snows) sn.visible = s.season === 'winter';
}
