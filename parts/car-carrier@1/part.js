// Part: car carrier (car-carrier@1)
// A car transporter, a mover part (kind: 'mover') that keeps to the roads, front at +z: a cab in front and a long
// open two-deck frame behind it, with posts at the sides and new cars on both decks (each a small plain car in its
// own color, all facing forward). No name, logo, number plate, number, symbol or lettering. color 0 white cab,
// 1 dark blue cab, 2 orange cab. The headlights and tail lights come on at dusk, night, dawn and in rain or fog.
export const meta = {
  name: 'car-carrier',
  version: 1,
  kind: 'mover',
  speed: 1.5,
  footprint: [1, 3],
  maxHeight: 0.85,
  budget: 1800,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#eceeee', '#26406e', '#d9792b'];
const CARS = ['#c23b30', '#e8e8e4', '#3d6fb4', '#2b2d30', '#9aa3a8', '#4f8a4b', '#e2b23f'];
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
    lists.get(key).push([g, color]);
  }
  function mesh(key, material) {
    const list = lists.get(key) || [];
    const painted = !!material.vertexColors;
    const n = list.reduce((s, [g]) => s + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = painted ? new Float32Array(n * 3) : null;
    const c = new THREE.Color();
    let o = 0;
    for (const [g, color] of list) {
      const k = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (col) { c.set(color); for (let v = 0; v < k; v++) col.set([c.r, c.g, c.b], (o + v) * 3); }
      o += k;
      g.dispose();
    }
    lists.delete(key);
    const out = new THREE.BufferGeometry();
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


export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const K = kit(THREE);
  const cab = pick(COLORS, p.color), tyre = '#25282b', dark = '#2f3236', glass = '#3a4a56', frame = '#6c7378';
  // Chassis and wheels: two at the front, six under the frame
  K.box('body', 0.38, 0.06, 2.86, dark, 0, 0.16, 0);
  for (const sx of [-1, 1]) for (const z of [1.12, -0.62, -0.92, -1.22]) K.cyl('body', 0.11, 0.11, 0.08, 10, tyre, sx * 0.21, 0.11, z, 0, 0, Math.PI / 2);
  // Cab
  K.box('body', 0.46, 0.4, 0.42, cab, 0, 0.4, 1.22);
  K.box('body', 0.44, 0.04, 0.38, cab, 0, 0.62, 1.2);
  K.box('body', 0.4, 0.15, 0.01, glass, 0, 0.51, 1.435);
  for (const sx of [-1, 1]) K.box('body', 0.01, 0.13, 0.2, glass, sx * 0.235, 0.5, 1.24);
  K.box('body', 0.32, 0.08, 0.01, dark, 0, 0.3, 1.435);
  K.box('body', 0.46, 0.06, 0.04, dark, 0, 0.19, 1.45);
  // Two decks with posts at the sides
  K.box('body', 0.48, 0.04, 2.36, frame, 0, 0.24, -0.27);
  K.box('body', 0.48, 0.04, 2.2, frame, 0, 0.52, -0.35);
  for (const sx of [-1, 1]) for (const z of [-1.42, -0.86, -0.3, 0.26, 0.78]) K.box('body', 0.03, 0.54, 0.03, frame, sx * 0.235, 0.49, z);
  for (const sx of [-1, 1]) K.box('body', 0.02, 0.02, 2.2, frame, sx * 0.235, 0.75, -0.35);
  // Cars: three below, three on top, each a body and a cabin with windows
  const car = (z, y, k) => {
    const c = CARS[(Math.floor(ctx.rng() * CARS.length) + k) % CARS.length];
    K.box('body', 0.34, 0.09, 0.62, c, 0, y + 0.065, z);
    K.box('body', 0.28, 0.08, 0.32, c, 0, y + 0.15, z - 0.04);
    K.box('body', 0.285, 0.05, 0.33, glass, 0, y + 0.15, z - 0.04);
    for (const sx of [-1, 1]) for (const dz of [0.2, -0.2]) K.cyl('body', 0.05, 0.05, 0.04, 8, tyre, sx * 0.16, y + 0.05, z + dz, 0, 0, Math.PI / 2);
  };
  [-1.1, -0.38, 0.34].forEach((z, k) => car(z, 0.26, k));
  [-1.12, -0.4, 0.32].forEach((z, k) => car(z, 0.54, k + 3));
  for (const sx of [-1, 1]) K.box('head', 0.06, 0.05, 0.02, null, sx * 0.17, 0.27, 1.442);
  for (const sx of [-1, 1]) K.box('tail', 0.05, 0.04, 0.02, null, sx * 0.19, 0.2, -1.46);
  const headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22');
  const g = new THREE.Group();
  g.add(K.mesh('body', mat('#ffffff', { vertexColors: true })), K.mesh('head', headMat), K.mesh('tail', tailMat));
  g.userData = { headMat, tailMat, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
}
