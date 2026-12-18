// Part: tanker truck (tanker-truck@1)
// A road tanker, a mover part (kind: 'mover') that keeps to the roads, front at +z: a short cab with a wide windscreen
// over the front wheels, and behind it a long round tank on the chassis with end caps, a walkway and hatches along the
// top, a ladder at the back and a hose box under the side. No name, logo, number plate, number, symbol or lettering.
// color 0 red cab and steel tank, 1 white cab and white tank, 2 blue cab and steel tank. The headlights and tail
// lights come on at dusk, night, dawn and in rain or fog.
export const meta = {
  name: 'tanker-truck',
  version: 1,
  kind: 'mover',
  speed: 1.7,
  footprint: [1, 2],
  maxHeight: 0.8,
  budget: 1400,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = [['#b8362c', '#c9ced2'], ['#eceeee', '#e4e6e6'], ['#2f5f9e', '#c9ced2']];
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
  const [cab, tank] = pick(COLORS, p.color), tyre = '#25282b', dark = '#2f3236', glass = '#3a4a56', steel = '#9ea4a8';
  // Chassis and six wheels
  K.box('body', 0.4, 0.06, 1.84, dark, 0, 0.17, 0);
  for (const sx of [-1, 1]) for (const z of [0.64, -0.36, -0.66]) K.cyl('body', 0.12, 0.12, 0.08, 10, tyre, sx * 0.21, 0.12, z, 0, 0, Math.PI / 2);
  // Cab: windscreen, side windows, roof, mudguards, grille and bumper
  K.box('body', 0.46, 0.38, 0.4, cab, 0, 0.39, 0.7);
  K.box('body', 0.44, 0.04, 0.36, cab, 0, 0.6, 0.68);
  K.box('body', 0.4, 0.15, 0.01, glass, 0, 0.5, 0.905);
  for (const sx of [-1, 1]) K.box('body', 0.01, 0.13, 0.2, glass, sx * 0.235, 0.49, 0.72);
  for (const sx of [-1, 1]) K.box('body', 0.1, 0.03, 0.28, cab, sx * 0.21, 0.27, 0.64);
  K.box('body', 0.32, 0.08, 0.01, dark, 0, 0.31, 0.905);
  K.box('body', 0.46, 0.06, 0.04, dark, 0, 0.2, 0.92);
  for (const sx of [-1, 1]) K.box('body', 0.02, 0.06, 0.04, dark, sx * 0.25, 0.5, 0.86); // mirrors
  // The tank: a long cylinder with end caps, on two saddles
  K.cyl('body', 0.235, 0.235, 1.12, 14, tank, 0, 0.45, -0.34, Math.PI / 2, 0, 0);
  for (const z of [0.23, -0.91]) K.cyl('body', 0.215, 0.215, 0.04, 14, tank, 0, 0.45, z, Math.PI / 2, 0, 0);
  for (const z of [0.1, -0.78]) K.box('body', 0.38, 0.06, 0.08, dark, 0, 0.22, z);
  for (const z of [0.08, -0.34, -0.76]) K.cyl('body', 0.24, 0.24, 0.02, 14, steel, 0, 0.45, z, Math.PI / 2, 0, 0); // bands
  // Walkway and hatches on top, a ladder at the back, a hose box under the side
  K.box('body', 0.12, 0.02, 0.96, steel, 0, 0.69, -0.34);
  for (const z of [-0.04, -0.34, -0.64]) K.cyl('body', 0.05, 0.05, 0.04, 8, steel, 0, 0.71, z);
  for (const sx of [-1, 1]) K.box('body', 0.015, 0.46, 0.015, steel, sx * 0.08, 0.46, -0.94);
  for (const y of [0.3, 0.42, 0.54, 0.66]) K.box('body', 0.16, 0.012, 0.012, steel, 0, y, -0.94);
  K.box('body', 0.06, 0.08, 0.34, dark, 0.2, 0.24, -0.4);
  K.box('body', 0.46, 0.05, 0.03, dark, 0, 0.2, -0.95);
  for (const sx of [-1, 1]) K.box('head', 0.06, 0.05, 0.02, null, sx * 0.17, 0.27, 0.912);
  for (const sx of [-1, 1]) K.box('tail', 0.05, 0.04, 0.02, null, sx * 0.19, 0.24, -0.97);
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
