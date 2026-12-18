// Part: box truck (truck-basic@2)
// A generic small delivery truck, a mover part (kind: 'mover') with its front at +z. No brand, no logo, no lettering.
// color sets the box: 0 white, 1 light gray, 2 blue, 3 green, 4 orange. The cab is white or dark gray (cab 0 or 1).
// Headlights and tail lights come on at dusk, night, dawn, and in rain or fog.
// @2 (0.79): 6.6 m long (was 4.7 m).
export const meta = {
  name: 'truck-basic',
  version: 2,
  kind: 'mover',
  speed: 2.0,
  footprint: [1, 3],
  maxHeight: 1.25,
  budget: 700,
  params: {
    color: { type: 'number', min: 0, max: 4, default: 0 },
    cab: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const BOXES = ['#eeece6', '#c9ccd0', '#3e6fb0', '#4d8a5c', '#e08a33'];
const CABS = ['#eeece6', '#4a4f55'];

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

const SIZE = { x: lin(1.25), y: lin(1.05), z: lin(1.4) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, params) {
  const { THREE, mat } = ctx;
  const truck = new THREE.Group();
  const boxColor = BOXES[Math.min(4, Math.max(0, Math.round(params.color)))];
  const cabColor = CABS[Math.min(1, Math.max(0, Math.round(params.cab)))];
  // Six wheels: two at the front, four at the back
  const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10).rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const z of [0.6, -0.35, -0.65]) {
    const w = new THREE.Mesh(wheelGeo, mat('#25282b'));
    w.position.set(sx * 0.3, 0.14, z);
    truck.add(w);
  }
  // Chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 1.85), mat('#2f3337'));
  chassis.position.y = 0.2;
  truck.add(chassis);
  // Cab with windscreen
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.5, 0.5), mat(cabColor));
  cab.position.set(0, 0.25 + 0.25, 0.65);
  cab.castShadow = true;
  truck.add(cab);
  const glass = mat('glass').clone();
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.2, 0.02), glass);
  screen.position.set(0, 0.62, 0.905);
  truck.add(screen);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.26), glass);
    side.position.set(sx * 0.335, 0.62, 0.7);
    truck.add(side);
  }
  // Cargo box
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.85, 1.25), mat(boxColor));
  box.position.set(0, 0.25 + 0.425, -0.3);
  box.castShadow = true;
  truck.add(box);
  // Rear doors: a dark seam and two handles
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.8, 0.01), mat('#5a5e62'));
  seam.position.set(0, 0.675, -0.93);
  truck.add(seam);
  // Bumper and lights
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.07, 0.04), mat('#3a3d40'));
  bumper.position.set(0, 0.22, 0.92);
  truck.add(bumper);
  const headMat = new THREE.MeshStandardMaterial({ color: '#dcd8c8', emissive: '#000000', roughness: 0.4, flatShading: true });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#7a1f1a', emissive: '#000000', roughness: 0.5, flatShading: true });
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.02), headMat);
    h.position.set(sx * 0.22, 0.34, 0.905);
    truck.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.02), tailMat);
    t.position.set(sx * 0.3, 0.34, -0.935);
    truck.add(t);
  }
  truck.userData = { glass, headMat, tailMat, phase: 'day', weather: 'clear' };
  return truck;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.headMat.emissive.set(on ? '#fff1c4' : '#000000');
  u.headMat.emissiveIntensity = on ? 1.4 : 0;
  u.tailMat.emissive.set(on ? '#ff3b2e' : '#000000');
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
  u.glass.color.set(dark ? '#e8c27a' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#4a3816' : '#000000');
}
