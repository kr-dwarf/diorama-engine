// Part: air taxi (air-taxi@2)
// A small electric air taxi of the future city, a mover part that flies (travel: 'air'), nose at +z. A smooth
// two-seat pod with a wide canopy, four arms with ducted rotors that spin, and a light strip round the body.
// color 0 white, 1 graphite, 2 pale teal. No logo or writing. The light strip and the rotor rings glow softly by
// day and brighter after dark and in rain or fog.
// @2 (0.79): 6.3 m long (was 4 m).
export const meta = {
  name: 'air-taxi',
  version: 2,
  kind: 'mover',
  travel: 'air',
  speed: 2.8,
  footprint: [2, 3],
  maxHeight: 0.85,
  budget: 1300,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#eef0f2', '#4a4e54', '#9fcfc8'];
// Pieces that move together are joined into one mesh. Plain colors are painted on the corners and share one
// material (as people@2 do); each light keeps a material of its own. Movers are drawn one by one, so this keeps
// each one to a handful of meshes.
function kit(THREE) {
  const lists = new Map();
  const e = new THREE.Euler(), q = new THREE.Quaternion(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function add(key, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    g.applyMatrix4(new THREE.Matrix4().compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    if (!lists.has(key)) lists.set(key, []);
    lists.get(key).push([g, color, geo.type]);
  }
  function mesh(key, material) {
    const list = lists.get(key) || [];
    const painted = !!material.vertexColors;
    const n = list.reduce((s, [g]) => s + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = painted ? new Float32Array(n * 3) : null;
    const c = new THREE.Color();
    let o = 0;
    const pieces = [];
    for (const [g, color, kind] of list) {
      const k = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (col) { c.set(color); for (let v = 0; v < k; v++) col.set([c.r, c.g, c.b], (o + v) * 3); }
      pieces.push([o, k, kind]);
      o += k;
      g.dispose();
    }
    lists.delete(key);
    const out = new THREE.BufferGeometry();
    out.userData.pieces = pieces;
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(out, material);
    m.castShadow = true;
    return m;
  }
  return {
    add, mesh,
    box: (key, w, h, d, color, ...p) => add(key, new THREE.BoxGeometry(w, h, d), color, ...p),
    cyl: (key, r1, r2, h, seg, color, ...p) => add(key, new THREE.CylinderGeometry(r1, r2, h, seg), color, ...p),
  };
}
// A light of its own: dark by day, lit by react
const lamp = (THREE, color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.4, flatShading: true });
const pick = (list, v) => list[Math.max(0, Math.min(list.length - 1, Math.round(Number(v) || 0)))];
// Lights come on at dusk, night and dawn, and in rain or fog
function lightsOn(u, s) {
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  return u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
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

const SIZE = { x: lin(1.05), y: lin(1.15), z: lin(1.8) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const K = kit(THREE);
  const paint = pick(COLORS, p.color), dark = '#2b2f33', glass = '#22303e';
  // Pod body: a squashed sphere with a canopy and two skids
  const pod = new THREE.SphereGeometry(0.3, 12, 8);
  pod.scale(1, 0.62, 1.5);
  K.add('body', pod, paint, 0, 0.3, 0);
  const cap = new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  cap.scale(1, 0.7, 1.3);
  K.add('body', cap, glass, 0, 0.42, 0.12);
  for (const sx of [-1, 1]) K.box('body', 0.03, 0.03, 0.6, dark, sx * 0.18, 0.03, 0);
  for (const sx of [-1, 1]) for (const z of [-0.18, 0.18]) K.box('body', 0.02, 0.12, 0.02, dark, sx * 0.18, 0.1, z);
  // Four arms out to the rotor ducts
  const ducts = [[0.6, 0.5], [-0.6, 0.5], [0.6, -0.5], [-0.6, -0.5]];
  for (const [x, z] of ducts) {
    K.box('body', Math.hypot(x, z) * 0.8, 0.04, 0.06, paint, x * 0.45, 0.38, z * 0.45, 0, -Math.atan2(z, x), 0);
    const ring = new THREE.TorusGeometry(0.28, 0.03, 3, 12);
    ring.rotateX(Math.PI / 2);
    K.add('body', ring, paint, x, 0.38, z);
  }
  const taxi = new THREE.Group();
  const painted = mat('#ffffff', { vertexColors: true });
  taxi.add(K.mesh('body', painted));
  // All four rotors are one mesh of blades turning together; each duct also holds a pale see-through disc
  const disc = new THREE.MeshStandardMaterial({ color: '#dfe8ee', transparent: true, opacity: 0.25, depthWrite: false, flatShading: true });
  for (const [x, z] of ducts) K.cyl('disc', 0.25, 0.25, 0.005, 14, null, x, 0.385, z);
  taxi.add(K.mesh('disc', disc));
  const rotors = [];
  for (const [x, z] of ducts) {
    const r = new THREE.Group();
    r.position.set(x, 0.39, z);
    K.box('rot', 0.48, 0.01, 0.05, dark, 0, 0, 0);
    K.cyl('rot', 0.04, 0.04, 0.04, 6, dark, 0, 0, 0);
    r.add(K.mesh('rot', painted));
    taxi.add(r);
    rotors.push(r);
  }
  const strip = lamp(THREE, '#6ad8e8');
  const band = new THREE.TorusGeometry(0.3, 0.012, 3, 20);
  band.rotateX(Math.PI / 2);
  band.scale(1.01, 1, 1.5);
  K.add('strip', band, null, 0, 0.3, 0);
  taxi.add(K.mesh('strip', strip));
  taxi.userData = { rotors, strip, phase: 'day', weather: 'clear' };
  strip.emissiveIntensity = 0.5;
  return taxi;
}

export function react(obj, s) {
  const u = obj.userData;
  u.strip.emissiveIntensity = lightsOn(u, s) ? 1.6 : 0.5;
}

export function tick(obj, dt) {
  const u = obj.userData;
  for (let i = 0; i < u.rotors.length; i++) u.rotors[i].rotation.y += dt * (i % 2 ? -28 : 28);
}
