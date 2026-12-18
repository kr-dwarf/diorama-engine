// Part: traffic light (traffic-light@2)
// 1×1 cell. Placed at a crossing corner, it makes the engine treat that crossing as signalized.
// Two horizontal heads, one facing +z and one facing +x. Red, yellow, green from the left.
// 'traffic' arrives in the part's own frame: z is the color for the +z head, x for the +x head.
// @2 (0.79): 5.6 m high (was 6.3 m).
export const meta = {
  name: 'traffic-light',
  version: 2,
  footprint: [1, 1],
  maxHeight: 2.7,
  budget: 600,
  params: {
    height: { type: 'number', min: 2.2, max: 2.8, default: 2.5 },
  },
  listens: ['traffic'],
};

const ORDER = ['red', 'yellow', 'green'];
const LIT = { red: '#ff4a3a', yellow: '#ffb72e', green: '#3fe07a' };

function head(ctx, faceX) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.2), mat('metal'));
  box.castShadow = true;
  g.add(box);
  const lamps = {};
  ORDER.forEach((c, i) => {
    const m = new THREE.MeshStandardMaterial({ color: '#2b2f33', emissive: '#000000', roughness: 0.5, flatShading: true });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10).rotateX(Math.PI / 2), m);
    lamp.position.set(-0.21 + i * 0.21, 0, 0.11);
    g.add(lamp);
    lamps[c] = m;
  });
  // Visor: a thin plate above the lamps
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.02, 0.08), mat('metal'));
  visor.position.set(0, 0.11, 0.13);
  g.add(visor);
  // Turn 90 degrees about y to face +x (then the left side is +z, the right -z)
  if (faceX) g.rotation.y = Math.PI / 2;
  return { g, lamps };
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

const SIZE = { x: lin(1), y: lin(0.9), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, params) {
  const { THREE, mat } = ctx;
  const h = params.height;
  const root = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.26), mat('#b9b4aa'));
  base.position.y = 0.05;
  root.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, h, 8), mat('metal'));
  pole.position.y = h / 2;
  pole.castShadow = true;
  root.add(pole);
  const z = head(ctx, false);
  z.g.position.set(0, h - 0.12, 0.15);
  root.add(z.g);
  const x = head(ctx, true);
  x.g.position.set(0.15, h - 0.42, 0);
  root.add(x.g);
  root.userData.lamps = { z: z.lamps, x: x.lamps };
  show(root, 'z', 'red');
  show(root, 'x', 'red');
  return root;
}

function show(obj, side, state) {
  const lamps = obj.userData.lamps[side];
  for (const c of ORDER) {
    const on = c === state;
    lamps[c].color.set(on ? LIT[c] : '#2b2f33');
    lamps[c].emissive.set(on ? LIT[c] : '#000000');
    lamps[c].emissiveIntensity = on ? 1.4 : 0;
  }
}

export function react(obj, state) {
  const t = state.traffic;
  if (!t) return;
  if (ORDER.includes(t.z)) show(obj, 'z', t.z);
  if (ORDER.includes(t.x)) show(obj, 'x', t.x);
}
