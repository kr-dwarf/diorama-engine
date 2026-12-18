// Part: school (school@2)
// 3×2 cells. A two-storey school: a long block with rows of windows, a middle entrance tower with a clock,
// steps at the door and a flagpole with a plain pennant (no name, emblem or national flag). The windows glow
// on dark mornings and evenings while teachers are in. Children (people with meta.age 'child') walk here in
// the morning, go in, and come out when school is out in the afternoon.
// @2 (0.79): 6.2 m high (was 5.4 m).
export const meta = {
  name: 'school',
  version: 2,
  footprint: [3, 2],
  maxHeight: 2.8,
  budget: 1500,
  does: ['school'],
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'time', 'season', 'weather'],
};

const WALLS = ['#e8dcc4', '#d8c3a5', '#cfd8d3', '#e6cfc0'];
const TRIM = ['#8a5a44', '#6b4f3a', '#4f6d7a', '#7a5c6e'];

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

const SIZE = { x: lin(1), y: lin(1.15), z: lin(1) };

export function build(ctx, params) {
  return reshape(ctx.THREE, build1(ctx, params), SIZE);
}

function build1(ctx, p) {
  const { THREE, mat } = ctx;
  const ci = Math.max(0, Math.min(3, Math.round(p.color)));
  const W = 2.8, D = 1.2, H = 1.5, z0 = -0.35;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const wall = mat(WALLS[ci]), trim = mat(TRIM[ci]);
  const plinth = box(W + 0.04, 0.1, D + 0.04, mat('plinth'));
  plinth.position.set(0, 0.05, z0);
  g.add(plinth);
  const body = box(W, H, D, wall);
  body.position.set(0, 0.1 + H / 2, z0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // A band between the floors and a flat roof with a low parapet
  const band = box(W + 0.02, 0.05, D + 0.02, trim);
  band.position.set(0, 0.1 + H / 2, z0);
  g.add(band);
  const roof = box(W + 0.08, 0.08, D + 0.08, mat('#6b6f73'));
  roof.position.set(0, 0.1 + H + 0.04, z0);
  g.add(roof);
  // Windows on the front, two rows; they glow together
  const glowMat = new THREE.MeshStandardMaterial({ color: '#b9d4e0', emissive: '#ffe2a8', emissiveIntensity: 0, roughness: 0.25 });
  const front = z0 + D / 2 + 0.006;
  for (const row of [0, 1]) {
    for (const x of [-1.15, -0.8, -0.45, 0.45, 0.8, 1.15]) {
      const win = box(0.22, 0.34, 0.02, glowMat);
      win.position.set(x, 0.1 + 0.4 + row * 0.75, front);
      g.add(win);
    }
  }
  // Windows on the back too, so it reads from every side
  for (const row of [0, 1]) for (const x of [-1, -0.35, 0.35, 1]) {
    const win = box(0.3, 0.34, 0.02, glowMat);
    win.position.set(x, 0.1 + 0.4 + row * 0.75, z0 - D / 2 - 0.006);
    g.add(win);
  }
  // Middle tower with the entrance and a clock
  const TW = 0.6, TH = 1.95, TD = 0.3;
  const tower = box(TW, TH, TD, wall);
  tower.position.set(0, 0.1 + TH / 2, z0 + D / 2 + TD / 2 - 0.02);
  tower.castShadow = true;
  g.add(tower);
  const towerTop = box(TW + 0.06, 0.07, TD + 0.06, trim);
  towerTop.position.set(0, 0.1 + TH + 0.035, tower.position.z);
  g.add(towerTop);
  const tz = tower.position.z + TD / 2;
  const door = box(0.3, 0.42, 0.02, mat('#4a3a2c'));
  door.position.set(0, 0.1 + 0.21, tz + 0.006);
  g.add(door);
  const canopy = box(0.44, 0.04, 0.16, trim);
  canopy.position.set(0, 0.1 + 0.48, tz + 0.07);
  g.add(canopy);
  const upWin = box(0.24, 0.3, 0.02, glowMat);
  upWin.position.set(0, 0.1 + 1.05, tz + 0.006);
  g.add(upWin);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 16), mat('#f4f2ec'));
  face.rotation.x = Math.PI / 2;
  face.position.set(0, 0.1 + 1.65, tz + 0.012);
  g.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.015, 4, 16), trim);
  rim.position.set(0, 0.1 + 1.65, tz + 0.025);
  g.add(rim);
  // Clock hands: hour and minute, turned by react from the time of day
  const hands = [];
  for (const [len, wid] of [[0.07, 0.022], [0.105, 0.014]]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.1 + 1.65, tz + 0.032);
    const hand = box(wid, len, 0.008, mat('#2b2f33'));
    hand.position.y = len / 2;
    pivot.add(hand);
    g.add(pivot);
    hands.push(pivot);
  }
  // Steps up to the door
  for (let k = 0; k < 2; k++) {
    const step = box(0.5 - k * 0.08, 0.05, 0.12, mat('plinth'));
    step.position.set(0, 0.025 + k * 0.05, tz + 0.18 - k * 0.08);
    g.add(step);
  }
  // Flagpole with a plain pennant, at the front corner
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 1.9, 6), mat('#b8bcc0'));
  pole.position.set(1.3, 0.95, 0.7);
  g.add(pole);
  const base = box(0.12, 0.06, 0.12, mat('plinth'));
  base.position.set(1.3, 0.03, 0.7);
  g.add(base);
  const flag = box(0.34, 0.2, 0.01, mat(['#3f6ea8', '#4f8a5b', '#c8463b', '#e2b23c'][ci]));
  flag.position.set(1.3 - 0.18, 1.72, 0.7);
  g.add(flag);
  // Snow on the roof and the tower in winter
  const snow = box(W + 0.08, 0.04, D + 0.08, mat('snow'));
  snow.position.set(0, 0.1 + H + 0.1, z0);
  snow.visible = false;
  g.add(snow);
  const snow2 = box(TW + 0.06, 0.04, TD + 0.06, mat('snow'));
  snow2.position.set(0, 0.1 + TH + 0.09, tower.position.z);
  snow2.visible = false;
  g.add(snow2);
  g.userData = { glowMat, snows: [snow, snow2], hands, season: 'summer', weather: 'clear', time: 12, phase: 'day' };
  setClock(g.userData);
  return g;
}

function setClock(u) {
  const t = ((u.time % 24) + 24) % 24;
  u.hands[0].rotation.z = -((t % 12) / 12) * Math.PI * 2;
  u.hands[1].rotation.z = -(t % 1) * Math.PI * 2;
}

export function react(obj, s) {
  const u = obj.userData;
  if (!u || !u.glowMat) return;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (Number.isFinite(s.time)) u.time = s.time;
  else if (s.dayPhase) u.time = { dawn: 6, day: 12, dusk: 18, night: 23 }[s.dayPhase] ?? u.time;
  setClock(u);
  const t = u.time;
  const staff = (t >= 6.5 && t < 8.5) || (t >= 16 && t < 20);
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'snow' || u.weather === 'fog';
  u.glowMat.emissiveIntensity = staff && dark ? 0.85 : (t >= 8.5 && t < 16 && dark ? 0.6 : 0);
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const sn of u.snows) sn.visible = snowy;
}
