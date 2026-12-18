// Part: squid-fishing boat (fishing-boat@2)
// A mover part that sails on water (travel: 'water'), front at +z. A small coastal fishing boat: a high bow, a white
// wheelhouse toward the back, a mast with plain colored pennants, and a row of big lamp bulbs strung over the deck
// on a rope from bow to mast, as used for night fishing. The bulbs and the wheelhouse light up after dark and in fog.
// The pennants flutter. color 0 sea blue, 1 white, 2 red, 3 teal (hull).
// @2 (0.79): 6.4 m long (was 4.6 m).
export const meta = {
  name: 'fishing-boat',
  version: 2,
  kind: 'mover',
  travel: 'water',
  speed: 1.0,
  draft: 0.12,
  footprint: [1, 3],
  maxHeight: 2.1,
  budget: 1400,
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#3f6fa8', '#eeeae0', '#c8463a', '#3f8f8a'];
const FLAGS = ['#e5483b', '#f2b233', '#3f6fa8'];
const DECK = 0.3;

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

const SIZE = { x: lin(1.25), y: lin(1.3), z: lin(1.4) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const boat = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z, parent = boat) => { o.position.set(x, y, z); parent.add(o); return o; };
  const hullCol = COLORS[Math.max(0, Math.min(3, Math.round(p.color)))];
  const white = hullCol === '#eeeae0';
  // Hull from an outline with a pointed bow, a raised bow block and a stripe at the waterline
  const outline = new THREE.Shape();
  outline.moveTo(-0.33, -0.88);
  outline.lineTo(0.33, -0.88);
  outline.lineTo(0.36, 0.3);
  outline.lineTo(0, 0.94);
  outline.lineTo(-0.36, 0.3);
  outline.closePath();
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: DECK, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, DECK, 0), mat(hullCol));
  hull.castShadow = true;
  boat.add(hull);
  const stripe = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2).scale(1.03, 1, 1.01).translate(0, 0.17, 0), mat(white ? '#c8463a' : '#f1eee6'));
  boat.add(stripe);
  const deck = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.02, bevelEnabled: false }).rotateX(Math.PI / 2).scale(0.9, 1, 0.9).translate(0, DECK + 0.02, 0), mat('#a8875e'));
  boat.add(deck);
  const bow = at(box(0.36, 0.1, 0.3, mat(hullCol)), 0, DECK + 0.05, 0.56);
  bow.castShadow = true;
  // Wheelhouse with windows all round
  const house = at(box(0.46, 0.38, 0.46, mat('#f1eee6')), 0, DECK + 0.19, -0.42);
  house.castShadow = true;
  const glass = mat('glass').clone();
  at(box(0.4, 0.12, 0.02, glass), 0, DECK + 0.29, -0.18);
  for (const s of [-1, 1]) at(box(0.02, 0.12, 0.3, glass), s * 0.235, DECK + 0.29, -0.42);
  const roof = at(box(0.52, 0.05, 0.54, mat(white ? '#3f6fa8' : hullCol)), 0, DECK + 0.405, -0.42);
  roof.castShadow = true;
  // Mast behind the wheelhouse with a cross spar and pennants
  const mastTop = 1.48;
  at(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, mastTop - DECK - 0.43, 6), mat('metal')), 0, (mastTop + DECK + 0.43) / 2, -0.5);
  at(box(0.5, 0.025, 0.025, mat('metal')), 0, mastTop - 0.22, -0.5);
  const flags = [];
  for (let i = 0; i < 3; i++) {
    const pv = new THREE.Group();
    pv.position.set(0, mastTop - 0.04 - i * 0.09, -0.5 - 0.02);
    boat.add(pv);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.06, 0.16), mat(FLAGS[i]));
    f.position.z = -0.08;
    pv.add(f);
    pv.userData.phase = i * 1.3;
    flags.push(pv);
  }
  // A rope from the bow post to the mast with big lamp bulbs hanging from it
  const post = at(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), mat('metal')), 0, DECK + 0.1 + 0.25, 0.62);
  post.castShadow = false;
  const a = new THREE.Vector3(0, DECK + 0.6, 0.62), b = new THREE.Vector3(0, mastTop - 0.22, -0.5);
  const len = a.distanceTo(b);
  const rope = at(box(0.012, 0.012, len, mat('#2b2f33')), 0, (a.y + b.y) / 2, (a.z + b.z) / 2);
  rope.rotation.x = Math.atan2(b.y - a.y, a.z - b.z);
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#efe9d6', emissive: '#fff1c4', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  for (let i = 1; i <= 5; i++) {
    const f = i / 6;
    const x = 0, y = a.y + (b.y - a.y) * f, z = a.z + (b.z - a.z) * f;
    at(box(0.01, 0.06, 0.01, mat('#2b2f33')), x, y - 0.03, z);
    at(new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), bulbMat), x, y - 0.09, z);
  }
  // Net pile and a few floats on the deck
  at(box(0.3, 0.08, 0.24, mat('#3d6b56')), 0, DECK + 0.06, 0.18);
  for (const x of [-0.1, 0.05, 0.12]) at(new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), mat('#e2a43a')), x, DECK + 0.13, 0.18 + x * 0.3);
  boat.userData = { glass, bulbMat, flags, phase: 'day', weather: 'clear', t: 0 };
  return boat;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'fog';
  u.bulbMat.emissiveIntensity = on ? 1.8 : 0;
  u.glass.color.set(dark ? '#ffd27a' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#7a5a20' : '#000000');
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  const gust = u.weather === 'rain' || u.weather === 'snow' ? 1.6 : 1;
  for (const pv of u.flags) pv.rotation.y = Math.sin(u.t * 3 * gust + pv.userData.phase) * 0.3;
}
