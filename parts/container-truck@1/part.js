// Part: container truck (container-truck@1)
// A tractor unit pulling a flat trailer with one shipping container, a mover part (kind: 'mover') that keeps to
// the roads, front at +z. It suits the railway freight yard. container 0 rust red, 1 blue, 2 green, 3 grey, all
// plain ribbed steel with no logo, numbers or writing. Headlights and tail lights come on at dusk, night and
// dawn, and in rain or fog.
export const meta = {
  name: 'container-truck',
  version: 1,
  kind: 'mover',
  speed: 1.6,
  footprint: [1, 2],
  maxHeight: 0.85,
  budget: 1000,
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const BOXES = ['#9a4a32', '#2f5a8a', '#3f7a52', '#7a7e80'];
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
  const box = pick(BOXES, p.color), cab = '#e6e2d6', dark = '#2b2f33', tyre = '#25282b', glass = '#34404c', steel = '#5a5e62';
  // Tractor: cab with windscreen, grille block and fuel tanks
  K.box('body', 0.5, 0.42, 0.34, cab, 0, 0.44, 0.7);
  K.box('body', 0.46, 0.16, 0.02, glass, 0, 0.56, 0.875);
  K.box('body', 0.4, 0.14, 0.02, dark, 0, 0.32, 0.875);
  for (const sx of [-1, 1]) K.cyl('body', 0.06, 0.06, 0.18, 8, '#b8bcc0', sx * 0.24, 0.2, 0.42, Math.PI / 2, 0, 0);
  K.box('body', 0.4, 0.08, 1.5, steel, 0, 0.2, 0.05);
  for (const sx of [-1, 1]) for (const z of [0.68, 0.38, -0.42, -0.62]) K.cyl('body', 0.1, 0.1, 0.07, 10, tyre, sx * 0.23, 0.1, z, 0, 0, Math.PI / 2);
  // The container, ribbed on its sides, with door bars at the back
  K.box('body', 0.52, 0.48, 1.12, box, 0, 0.48, -0.26);
  for (let i = 0; i < 8; i++) for (const sx of [-1, 1]) K.box('body', 0.01, 0.44, 0.03, dark, sx * 0.262, 0.48, -0.75 + i * 0.14);
  for (const x of [-0.12, 0.12]) K.box('body', 0.02, 0.44, 0.01, dark, x, 0.48, -0.825);
  const truck = new THREE.Group();
  truck.add(K.mesh('body', mat('#ffffff', { vertexColors: true })));
  const headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22');
  for (const sx of [-1, 1]) {
    K.box('head', 0.08, 0.05, 0.02, null, sx * 0.17, 0.3, 0.88);
    K.box('tail', 0.06, 0.05, 0.02, null, sx * 0.17, 0.2, -0.83);
  }
  truck.add(K.mesh('head', headMat), K.mesh('tail', tailMat));
  truck.userData = { headMat, tailMat, phase: 'day', weather: 'clear' };
  return truck;
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
}
