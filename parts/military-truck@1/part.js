// Part: military truck (military-truck@1)
// A boxy six-wheeled army truck, a mover part (kind: 'mover') that keeps to the roads, front at +z: a flat-nosed cab
// with a split windscreen, a spare wheel behind the cab, and a cargo bed under a canvas cover on hoops. It drives in
// a convoy (meta.convoy): behind another convoy vehicle it takes the same turns, so the column stays together.
// No star, number plate, number, symbol or lettering. color 0 olive, 1 sand, 2 grey-green. The headlights and tail
// lights come on at dusk, night, dawn and in rain or fog.
export const meta = {
  name: 'military-truck',
  version: 1,
  kind: 'mover',
  speed: 1.8,
  convoy: true,
  footprint: [1, 2],
  maxHeight: 0.8,
  budget: 1000,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = [['#5b6b3a', '#6f7a4c'], ['#b09a6a', '#c4b184'], ['#6f7a68', '#858f7c']];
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
  const [paint, cover] = pick(COLORS, p.color), tyre = '#25282b', dark = '#2f322d', glass = '#3a4a52';
  // Chassis and six wheels (two at the front, four under the bed)
  K.box('body', 0.4, 0.06, 1.8, dark, 0, 0.17, 0);
  for (const sx of [-1, 1]) for (const z of [0.62, -0.25, -0.6]) K.cyl('body', 0.12, 0.12, 0.08, 10, tyre, sx * 0.21, 0.12, z, 0, 0, Math.PI / 2);
  // The cab: flat nose, roof, split windscreen, mudguards and bumper
  K.box('body', 0.46, 0.36, 0.42, paint, 0, 0.38, 0.62);
  K.box('body', 0.46, 0.03, 0.44, paint, 0, 0.575, 0.61);
  for (const sx of [-1, 1]) K.box('body', 0.18, 0.14, 0.01, glass, sx * 0.105, 0.47, 0.835);
  for (const sx of [-1, 1]) K.box('body', 0.01, 0.12, 0.2, glass, sx * 0.235, 0.46, 0.64);
  K.box('body', 0.46, 0.06, 0.04, dark, 0, 0.2, 0.86);
  K.box('body', 0.3, 0.08, 0.01, dark, 0, 0.3, 0.836); // grille
  for (const sx of [-1, 1]) K.box('body', 0.1, 0.03, 0.26, paint, sx * 0.21, 0.26, 0.62);
  // Spare wheel behind the cab
  K.cyl('body', 0.1, 0.1, 0.07, 10, tyre, 0, 0.36, 0.36, Math.PI / 2, 0, 0);
  // The bed: low sides, canvas cover on hoops, a tailboard
  K.box('body', 0.48, 0.08, 1.12, paint, 0, 0.24, -0.38);
  for (const sx of [-1, 1]) K.box('body', 0.02, 0.1, 1.12, paint, sx * 0.235, 0.33, -0.38);
  K.box('body', 0.48, 0.1, 0.02, paint, 0, 0.33, -0.935);
  K.box('body', 0.46, 0.3, 1.08, cover, 0, 0.53, -0.38);
  K.box('body', 0.42, 0.04, 1.08, cover, 0, 0.695, -0.38);
  for (const z of [-0.84, -0.6, -0.36, -0.12, 0.12]) K.box('body', 0.47, 0.02, 0.02, paint, 0, 0.7, z * 0.9 - 0.02);
  for (const sx of [-1, 1]) K.box('head', 0.06, 0.05, 0.02, null, sx * 0.17, 0.27, 0.846);
  for (const sx of [-1, 1]) K.box('tail', 0.05, 0.04, 0.02, null, sx * 0.19, 0.22, -0.95);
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
