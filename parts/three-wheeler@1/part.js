// Part: three-wheeled light truck (three-wheeler@1)
// A small three-wheeled delivery truck of the 1970s and 80s, a mover part (kind: 'mover') with its front at +z.
// A narrow cab over one front wheel and an open bed with two wheels behind, carrying crates. No brand, no logo,
// no writing. color 0 pale blue, 1 cream, 2 green. The headlight and tail lights come on at dusk, night, dawn
// and in rain or fog.
export const meta = {
  name: 'three-wheeler',
  version: 1,
  kind: 'mover',
  speed: 2.0,
  footprint: [1, 1],
  maxHeight: 0.75,
  budget: 700,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#7fa6c4', '#e3d6b0', '#5f8a62'];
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
  const paint = pick(COLORS, p.color), tyre = '#25282b', glass = '#34404c', steel = '#5a5e62', crate = '#a07a4a';
  // Cab over the front wheel
  K.box('body', 0.44, 0.3, 0.3, paint, 0, 0.36, 0.3);
  K.box('body', 0.4, 0.14, 0.02, glass, 0, 0.44, 0.455);
  for (const sx of [-1, 1]) K.box('body', 0.02, 0.12, 0.18, glass, sx * 0.22, 0.44, 0.3);
  K.box('body', 0.46, 0.03, 0.32, paint, 0, 0.525, 0.3);
  K.box('body', 0.1, 0.12, 0.08, steel, 0, 0.16, 0.36);
  K.cyl('body', 0.09, 0.09, 0.07, 10, tyre, 0, 0.09, 0.36, 0, 0, Math.PI / 2);
  // Bed: frame, side boards, tailgate, two rear wheels and a few crates
  K.box('body', 0.56, 0.05, 0.56, steel, 0, 0.21, -0.17);
  for (const sx of [-1, 1]) K.box('body', 0.02, 0.13, 0.56, paint, sx * 0.27, 0.3, -0.17);
  K.box('body', 0.56, 0.13, 0.02, paint, 0, 0.3, -0.44);
  K.box('body', 0.56, 0.18, 0.02, steel, 0, 0.32, 0.14);
  for (const sx of [-1, 1]) K.cyl('body', 0.09, 0.09, 0.07, 10, tyre, sx * 0.24, 0.09, -0.24, 0, 0, Math.PI / 2);
  K.box('body', 0.5, 0.04, 0.04, steel, 0, 0.17, -0.24);
  for (const [x, z, y] of [[-0.12, -0.05, 0.3], [0.12, -0.05, 0.3], [-0.12, -0.3, 0.3], [0.1, -0.3, 0.3], [0, -0.17, 0.46]]) K.box('body', 0.2, 0.14, 0.2, crate, x, y, z);
  K.box('head', 0.08, 0.07, 0.02, null, 0, 0.32, 0.455);
  for (const sx of [-1, 1]) K.box('tail', 0.05, 0.05, 0.02, null, sx * 0.22, 0.22, -0.455);
  const headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22');
  const truck = new THREE.Group();
  truck.add(K.mesh('body', mat('#ffffff', { vertexColors: true })), K.mesh('head', headMat), K.mesh('tail', tailMat));
  truck.userData = { headMat, tailMat, phase: 'day', weather: 'clear' };
  return truck;
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
}
