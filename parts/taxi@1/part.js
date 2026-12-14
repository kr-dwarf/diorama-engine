// Part: taxi (taxi@1)
// A small sedan taxi, a mover part (kind: 'mover') with its front at +z. A plain lamp box on the roof with no writing,
// no brand and no logo. color 0 orange, 1 white, 2 navy.
// Head and tail lights come on at dusk, night, dawn and in rain or fog; the roof lamp glows a little by day and
// brightly after dark.
export const meta = {
  name: 'taxi',
  version: 1,
  kind: 'mover',
  speed: 2.6,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 700,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#e2892c', '#ecebe6', '#2c3a5c'];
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
  const paint = COLORS[Math.max(0, Math.min(2, Math.round(Number(p.color) || 0)))];
  const tyre = '#25282b', glass = '#34404c', trim = '#3a3d40';
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl('body', 0.1, 0.1, 0.08, 10, tyre, sx * 0.24, 0.1, sz * 0.3, 0, 0, Math.PI / 2);
  K.box('body', 0.56, 0.18, 0.94, paint, 0, 0.19, 0);
  K.box('body', 0.5, 0.17, 0.46, glass, 0, 0.365, -0.04);
  for (const pz of [-0.25, 0.17]) K.box('body', 0.51, 0.17, 0.04, paint, 0, 0.365, pz);
  K.box('body', 0.52, 0.04, 0.44, paint, 0, 0.47, -0.04);
  for (const bz of [-1, 1]) K.box('body', 0.58, 0.06, 0.04, trim, 0, 0.12, bz * 0.48);
  K.box('body', 0.57, 0.025, 0.9, '#f2efe6', 0, 0.25, 0);
  K.box('sign', 0.22, 0.08, 0.09, null, 0, 0.53, -0.04);
  for (const sx of [-1, 1]) {
    K.box('head', 0.09, 0.06, 0.02, null, sx * 0.19, 0.22, 0.48);
    K.box('tail', 0.1, 0.06, 0.02, null, sx * 0.19, 0.22, -0.48);
  }
  const sign = lamp(THREE, '#f4d98a'), headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22');
  const car = new THREE.Group();
  car.add(K.mesh('body', mat('#ffffff', { vertexColors: true })), K.mesh('sign', sign), K.mesh('head', headMat), K.mesh('tail', tailMat));
  car.userData = { sign, headMat, tailMat, phase: 'day', weather: 'clear' };
  return car;
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
  u.sign.emissiveIntensity = on ? 1.4 : 0.3;
}
