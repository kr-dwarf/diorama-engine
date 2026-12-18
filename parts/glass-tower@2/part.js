// Part: near-future glass apartment tower (glass-tower@2)
// 2×2 cells. A slim tower of glass bands between thin white floor slabs, with vertical fins on the front, a glass
// lobby under a canopy, and a roof garden with small trees and solar panels. After dark most floors light up (a
// few stay dark) and a red light on the roof mast blinks. Snow lies on the roof garden in winter. People live here.
// floors 3 to 8. tint 0 sea green, 1 bronze, 2 silver blue.
// @2 (0.79): 2.9 m a floor (was 2.1 m).
export const meta = {
  name: 'glass-tower',
  version: 2,
  footprint: [2, 2],
  maxHeight: 9.2,
  budget: 1200,
  does: ['home'],
  params: {
    floors: { type: 'number', min: 3, max: 8, default: 6 },
    tint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const TINTS = ['#5d8c8a', '#8a7358', '#6f88a6'];
const FLOOR_H = 0.66, W = 1.6, LOBBY = 0.5;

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

const SIZE = { x: lin(1), y: lin(1.35), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const floors = Math.max(3, Math.min(8, Math.round(p.floors)));
  const tint = TINTS[Math.max(0, Math.min(2, Math.round(p.tint)))];
  const slab = mat('#eef0ee');
  // Two glass materials: most floors light up after dark, a few stay dark
  const litMat = new THREE.MeshStandardMaterial({ color: tint, emissive: '#ffe2b0', emissiveIntensity: 0, roughness: 0.25, metalness: 0.1, flatShading: true });
  const dimMat = new THREE.MeshStandardMaterial({ color: tint, emissive: '#cfe6ff', emissiveIntensity: 0, roughness: 0.25, metalness: 0.1, flatShading: true });
  // Lobby: a recessed glass box under a canopy, with a door at the front (+z)
  const lobby = at(box(W - 0.3, LOBBY, W - 0.3, litMat), 0, LOBBY / 2, 0);
  lobby.castShadow = true;
  at(box(W + 0.12, 0.05, 0.36, slab), 0, LOBBY + 0.025, W / 2).castShadow = true;
  at(box(0.36, 0.38, 0.03, mat('#2c3238')), 0, 0.19, (W - 0.3) / 2 + 0.01);
  for (const x of [-0.6, 0.6]) at(box(0.06, LOBBY, 0.06, slab), x, LOBBY / 2, W / 2 + 0.12);
  // Floors: a slab, then a band of glass, up the tower
  let y = LOBBY;
  for (let i = 0; i < floors; i++) {
    const s = at(box(W + 0.08, 0.06, W + 0.08, slab), 0, y + 0.03, 0);
    s.castShadow = true;
    s.receiveShadow = true;
    const glass = at(box(W - 0.06, FLOOR_H - 0.06, W - 0.06, rng() < 0.2 ? dimMat : litMat), 0, y + 0.06 + (FLOOR_H - 0.06) / 2, 0);
    glass.castShadow = true;
    y += FLOOR_H;
  }
  const roofY = y;
  const roof = at(box(W + 0.08, 0.08, W + 0.08, slab), 0, roofY + 0.04, 0);
  roof.castShadow = true;
  // Vertical fins on the front and back faces
  const finH = roofY - LOBBY;
  for (const z of [-1, 1]) for (let i = 0; i < 4; i++) {
    const fin = at(box(0.04, finH, 0.08, slab), -0.6 + i * 0.4, LOBBY + finH / 2, z * (W / 2 + 0.03));
    fin.castShadow = true;
  }
  // Roof garden: a planter with grass, three small round trees, and a row of tilted solar panels
  const top = roofY + 0.08;
  at(box(0.8, 0.12, 0.8, mat('#9a9c98')), -0.35, top + 0.06, -0.35);
  at(box(0.76, 0.02, 0.76, mat('grass')), -0.35, top + 0.13, -0.35);
  for (const [x, z] of [[-0.55, -0.55], [-0.15, -0.5], [-0.45, -0.12]]) {
    at(box(0.04, 0.16, 0.04, mat('bark')), x, top + 0.22, z);
    const crown = at(new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), mat('leafB')), x, top + 0.36, z);
    crown.castShadow = true;
  }
  const panelMat = mat('#2a3a55');
  for (let i = 0; i < 3; i++) {
    const pz = -0.55 + i * 0.3;
    at(box(0.04, 0.12, 0.04, mat('metal')), 0.45, top + 0.06, pz);
    const pan = at(box(0.6, 0.03, 0.22, panelMat), 0.45, top + 0.14, pz);
    pan.rotation.x = -0.35;
  }
  // Mast with a blinking red light
  at(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.5, 6), mat('metal')), 0.45, top + 0.25, 0.45);
  const beacon = new THREE.MeshStandardMaterial({ color: '#7a2a24', emissive: '#ff3b2e', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  at(new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), beacon), 0.45, top + 0.52, 0.45);
  // Snow on the planter and the roof
  const snow = [];
  const s1 = at(box(0.78, 0.03, 0.78, mat('snow')), -0.35, top + 0.15, -0.35);
  const s2 = at(box(W, 0.03, W * 0.4, mat('snow')), 0, top + 0.015, 0.55);
  s1.visible = s2.visible = false;
  snow.push(s1, s2);
  g.userData = { litMat, dimMat, beacon, snow, dark: false, t: 0, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.dark = u.phase !== 'day';
  const gloom = u.weather === 'rain' || u.weather === 'fog';
  u.litMat.emissiveIntensity = u.dark ? 0.75 : gloom ? 0.3 : 0;
  u.dimMat.emissiveIntensity = u.dark ? 0.08 : 0;
  const on = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snow) m.visible = on;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.beacon.emissiveIntensity = u.dark && u.t % 1.6 < 0.4 ? 2 : 0;
}
