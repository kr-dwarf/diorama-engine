// Part: small propeller plane (plane-basic@2)
// A mover part that flies (travel: 'air'), nose at +z. The engine flies it over the board at its own height
// and banks it into turns. The propeller spins. color 0 white and red, 1 yellow, 2 blue, 3 silver.
// Wingtip lights: red on the left wing, green on the right, and a white light on the tail that blinks.
// @2 (0.79): 6.5 m long (was 4.5 m).
export const meta = {
  name: 'plane-basic',
  version: 2,
  kind: 'mover',
  travel: 'air',
  speed: 3.2,
  footprint: [2, 3],
  maxHeight: 1.15,
  budget: 1200,
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const BODY = ['#f2f0ea', '#e9b83a', '#3f6fa8', '#b9bec4'];
const TRIM = ['#c8463a', '#3a3a3a', '#f2f0ea', '#3f6fa8'];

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

const SIZE = { x: lin(1), y: lin(1.15), z: lin(1.45) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, params) {
  const { THREE, mat } = ctx;
  const plane = new THREE.Group();
  const c = Math.min(3, Math.max(0, Math.round(params.color)));
  const body = mat(BODY[c]), trim = mat(TRIM[c]);

  // Wheels and struts (the plane stands on them, so the bottom is at y = 0)
  const wheelGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.05, 8).rotateZ(Math.PI / 2);
  const dark = mat('#26292c'), metal = mat('#5a5a5a');
  for (const [x, z] of [[-0.24, 0.28], [0.24, 0.28], [0, -0.56]]) {
    const wh = new THREE.Mesh(wheelGeo, dark);
    wh.position.set(x, 0.07, z);
    plane.add(wh);
  }
  const axle = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.03), metal);
  axle.position.set(0, 0.07, 0.28);
  plane.add(axle);
  for (const z of [0.28, -0.56]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.03), metal);
    strut.position.set(0, 0.18, z);
    plane.add(strut);
  }
  // Fuselage: a long box that narrows at the tail
  const fus = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 1.1), body);
  fus.position.set(0, 0.38, 0.12);
  fus.castShadow = true;
  plane.add(fus);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.6, 4, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), body);
  tail.position.set(0, 0.41, -0.64);
  tail.castShadow = true;
  plane.add(tail);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.14), trim);
  nose.position.set(0, 0.38, 0.74);
  plane.add(nose);
  // Cockpit glass
  const glass = mat('glass').clone();
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.3), glass);
  canopy.position.set(0, 0.55, 0.28);
  plane.add(canopy);
  // Wings with a coloured stripe, and the tail fins
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 0.34), body);
  wing.position.set(0, 0.46, 0.22);
  wing.castShadow = true;
  plane.add(wing);
  for (const sx of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.345), trim);
    band.position.set(sx * 0.7, 0.46, 0.22);
    plane.add(band);
  }
  const stab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.2), body);
  stab.position.set(0, 0.43, -0.84);
  plane.add(stab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.22), trim);
  fin.position.set(0, 0.6, -0.84);
  plane.add(fin);
  // Propeller (spins in tick)
  const prop = new THREE.Group();
  prop.position.set(0, 0.38, 0.83);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.02), mat('#3a3a3a'));
  prop.add(blade);
  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.05), trim);
  prop.add(hub);
  plane.add(prop);
  // Lights: +x is the left wing when the nose points along +z
  const light = col => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.4, roughness: 0.4, flatShading: true });
  const red = light('#e03131'), green = light('#2f9e44'), white = light('#f4f2ec');
  const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.08), red);
  tipL.position.set(0.95, 0.46, 0.22);
  const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.08), green);
  tipR.position.set(-0.95, 0.46, 0.22);
  const strobe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), white);
  strobe.position.set(0, 0.77, -0.86);
  plane.add(tipL, tipR, strobe);
  plane.userData = { prop, glass, red, green, white, phase: 'day', weather: 'clear', bright: 0.4 };
  return plane;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  u.bright = dark || u.weather === 'rain' || u.weather === 'fog' ? 2 : 0.4;
  u.red.emissiveIntensity = u.bright;
  u.green.emissiveIntensity = u.bright;
  u.glass.color.set(dark ? '#ffd27a' : '#3b4a5c');
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  u.prop.rotation.z += dt * 40;
  u.white.emissiveIntensity = (t % 1.2) < 0.12 ? u.bright * 1.5 : 0;
}
