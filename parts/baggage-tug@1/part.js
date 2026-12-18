// Part: baggage tug (baggage-tug@1)
// A small low airport tug, a mover part (kind: 'mover') with its front at +z, pulling one open baggage cart with a
// few suitcases behind it. A short cab with a roof on posts, a tow bar to the cart, and an amber light on the roof
// that flashes all the time. No logo, number or lettering. color 0 yellow, 1 white, 2 orange. The headlights and
// tail lights come on at dusk, night, dawn and in rain or fog.
export const meta = {
  name: 'baggage-tug',
  version: 1,
  kind: 'mover',
  speed: 1.6,
  footprint: [1, 2],
  maxHeight: 0.6,
  budget: 900,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#e8c040', '#eef0f1', '#e8823a'];
const BAGS = ['#3f5f8a', '#a04a3a', '#2b2d31', '#4f7a4f', '#c9a24a', '#7a7f86'];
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
  const paint = pick(COLORS, p.color), tyre = '#25282b', steel = '#5a5e62', seat = '#2b2d31';
  // The tug, in front: a low body, a seat under a roof on four posts
  K.box('body', 0.42, 0.16, 0.5, paint, 0, 0.16, 0.6);
  K.box('body', 0.4, 0.08, 0.16, paint, 0, 0.28, 0.76);
  K.box('body', 0.22, 0.12, 0.1, seat, 0, 0.3, 0.52);
  for (const sx of [-1, 1]) for (const z of [0.4, 0.78]) K.box('body', 0.02, 0.26, 0.02, steel, sx * 0.19, 0.37, z);
  K.box('body', 0.44, 0.02, 0.44, paint, 0, 0.51, 0.59);
  for (const sx of [-1, 1]) for (const z of [0.44, 0.76]) K.cyl('body', 0.08, 0.08, 0.06, 10, tyre, sx * 0.2, 0.08, z, 0, 0, Math.PI / 2);
  // Tow bar and the cart behind: a flat bed on four small wheels, a frame, and suitcases
  K.box('body', 0.04, 0.03, 0.3, steel, 0, 0.12, 0.2);
  K.box('body', 0.44, 0.04, 0.7, steel, 0, 0.16, -0.4);
  for (const sx of [-1, 1]) for (const z of [-0.65, -0.15]) K.cyl('body', 0.06, 0.06, 0.05, 10, tyre, sx * 0.19, 0.06, z, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) for (const z of [-0.74, -0.06]) K.box('body', 0.02, 0.24, 0.02, steel, sx * 0.21, 0.3, z);
  for (const sx of [-1, 1]) K.box('body', 0.02, 0.02, 0.7, steel, sx * 0.21, 0.42, -0.4);
  [[-0.1, -0.2, 0.18], [0.1, -0.22, 0.16], [-0.1, -0.5, 0.15], [0.1, -0.55, 0.2], [0, -0.36, 0.12]].forEach(([x, z, h], k) => K.box('body', 0.16, h, 0.12, BAGS[(k + Math.round(Number(p.color) || 0)) % BAGS.length], x, 0.18 + h / 2 + (k === 4 ? 0.18 : 0), z));
  for (const sx of [-1, 1]) K.box('head', 0.06, 0.04, 0.02, null, sx * 0.14, 0.2, 0.855);
  for (const sx of [-1, 1]) K.box('tail', 0.05, 0.04, 0.02, null, sx * 0.18, 0.18, -0.755);
  K.box('beacon', 0.07, 0.05, 0.07, null, 0, 0.545, 0.59);
  const headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22'), beaconMat = lamp(THREE, '#f0a020');
  const tug = new THREE.Group();
  tug.add(K.mesh('body', mat('#ffffff', { vertexColors: true })), K.mesh('head', headMat), K.mesh('tail', tailMat), K.mesh('beacon', beaconMat));
  tug.userData = { headMat, tailMat, beaconMat, t: 0, phase: 'day', weather: 'clear' };
  return tug;
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.beaconMat.emissiveIntensity = u.t % 1 < 0.35 ? 1.8 : 0.1;
}
