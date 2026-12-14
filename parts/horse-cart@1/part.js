// Part: horse cart (horse-cart@1)
// A medieval horse cart, a mover part (kind: 'mover') that keeps to the roads, front at +z. A bay horse in a
// collar pulls a four-wheeled wagon on two shafts; the horse's head bobs as it walks. cover 0 an open bed of
// sacks and barrels, 1 a canvas cover on hoops. No writing, emblems or coats of arms. A lantern on the front
// board glows at dusk, night and dawn, and in rain or fog.
export const meta = {
  name: 'horse-cart',
  version: 1,
  kind: 'mover',
  speed: 1.1,
  footprint: [1, 2],
  maxHeight: 0.95,
  budget: 1100,
  params: {
    cover: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};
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
  const wood = '#8a6a44', old = '#6a4e30', horse = '#7a4a2a', mane = '#2e2018', iron = '#3a3a3a', sack = '#cdb98c', canvas = '#e2d8bc';
  // Wagon bed on four spoked wheels, behind the horse
  K.box('body', 0.5, 0.06, 0.86, old, 0, 0.26, -0.42);
  for (const sx of [-1, 1]) K.box('body', 0.03, 0.14, 0.86, wood, sx * 0.25, 0.36, -0.42);
  for (const bz of [-1, 1]) K.box('body', 0.5, 0.14, 0.03, wood, 0, 0.36, -0.42 + bz * 0.43);
  for (const sx of [-1, 1]) for (const wz of [-0.72, -0.12]) K.cyl('body', 0.14, 0.14, 0.04, 10, old, sx * 0.29, 0.14, wz, 0, 0, Math.PI / 2);
  for (const wz of [-0.72, -0.12]) K.box('body', 0.6, 0.03, 0.03, iron, 0, 0.14, wz);
  if (Math.round(Number(p.cover) || 0) >= 1) {
    const half = new THREE.CylinderGeometry(0.25, 0.25, 0.8, 10, 1, true, Math.PI / 2, Math.PI);
    half.rotateX(Math.PI / 2);
    K.add('body', half, canvas, 0, 0.43, -0.42, 0, 0, Math.PI / 2);
    K.box('body', 0.46, 0.18, 0.02, canvas, 0, 0.52, -0.84);
  } else {
    for (const [x, z] of [[-0.12, -0.2], [0.12, -0.25], [-0.1, -0.55]]) K.box('body', 0.18, 0.14, 0.18, sack, x, 0.36, z);
    for (const z of [-0.6, -0.68]) K.cyl('body', 0.08, 0.08, 0.2, 8, wood, 0.12, 0.39, z);
  }
  // Driver's board, two shafts and the horse
  K.box('body', 0.5, 0.04, 0.1, wood, 0, 0.44, 0.0);
  for (const sx of [-1, 1]) K.box('body', 0.03, 0.03, 0.5, old, sx * 0.15, 0.34, 0.22);
  K.box('body', 0.2, 0.22, 0.42, horse, 0, 0.42, 0.42);
  for (const [x, z] of [[-0.07, 0.27], [0.07, 0.27], [-0.07, 0.57], [0.07, 0.57]]) K.box('body', 0.06, 0.32, 0.06, horse, x, 0.16, z);
  K.box('body', 0.03, 0.18, 0.04, mane, 0, 0.42, 0.2, 0.4, 0, 0);
  K.cyl('body', 0.12, 0.12, 0.04, 8, old, 0, 0.52, 0.6, Math.PI / 2, 0, 0);
  const wagon = new THREE.Group();
  const painted = mat('#ffffff', { vertexColors: true });
  wagon.add(K.mesh('body', painted));
  // The head and neck nod on a pivot at the shoulders
  const head = new THREE.Group();
  head.position.set(0, 0.5, 0.6);
  K.box('head', 0.12, 0.26, 0.12, horse, 0, 0.1, 0.05, 0.5, 0, 0);
  K.box('head', 0.1, 0.1, 0.22, horse, 0, 0.2, 0.18);
  K.box('head', 0.03, 0.18, 0.1, mane, 0, 0.16, 0.0, 0.5, 0, 0);
  head.add(K.mesh('head', painted));
  wagon.add(head);
  const glow = lamp(THREE, '#f2c46a');
  K.box('lamp', 0.07, 0.1, 0.07, null, 0.22, 0.52, 0.0);
  wagon.add(K.mesh('lamp', glow));
  wagon.userData = { head, glow, t: 0, phase: 'day', weather: 'clear' };
  return wagon;
}

export function react(obj, s) {
  const u = obj.userData;
  u.glow.emissiveIntensity = lightsOn(u, s) ? 1.4 : 0;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.head.rotation.x = Math.sin(u.t * 4) * 0.08;
}
