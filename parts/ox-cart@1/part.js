// Part: ox cart (ox-cart@1)
// A Joseon-era ox cart, a mover part (kind: 'mover') that keeps to the roads, front at +z. A brown ox under a
// wooden yoke pulls a two-wheeled cart on long shafts; the ox nods as it walks. load 0 straw rice sacks,
// 1 firewood. A paper lantern hung from the shaft glows at dusk, night and dawn, and in rain or fog.
export const meta = {
  name: 'ox-cart',
  version: 1,
  kind: 'mover',
  speed: 0.9,
  footprint: [1, 2],
  maxHeight: 0.9,
  budget: 1000,
  params: {
    load: { type: 'number', min: 0, max: 1, default: 0 },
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
  const hide = '#9a6036', dark = '#5a3a22', horn = '#d8ccb0', wood = '#8a6a44', old = '#6e5234';
  // The ox: body, legs, tail and hump; the head nods on its own
  K.box('body', 0.3, 0.28, 0.56, hide, 0, 0.44, 0.48);
  K.box('body', 0.2, 0.1, 0.16, hide, 0, 0.6, 0.64);
  for (const sx of [-1, 1]) for (const z of [0.28, 0.68]) K.box('body', 0.08, 0.32, 0.08, dark, sx * 0.1, 0.16, z);
  K.box('body', 0.03, 0.24, 0.03, dark, 0, 0.4, 0.19, 0.2, 0, 0);
  // Yoke over the neck and two long shafts back to the cart
  K.box('body', 0.52, 0.05, 0.06, wood, 0, 0.62, 0.72);
  for (const sx of [-1, 1]) K.box('body', 0.04, 0.04, 0.96, wood, sx * 0.22, 0.5, 0.0, -0.12, 0, 0);
  // Cart: bed, rails, two big wheels on an axle
  K.box('body', 0.56, 0.06, 0.7, old, 0, 0.4, -0.56);
  for (const sx of [-1, 1]) K.box('body', 0.03, 0.1, 0.7, wood, sx * 0.27, 0.48, -0.56);
  K.box('body', 0.56, 0.1, 0.03, wood, 0, 0.48, -0.9);
  K.cyl('body', 0.03, 0.03, 0.72, 6, dark, 0, 0.28, -0.56, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) {
    K.cyl('body', 0.28, 0.28, 0.05, 10, wood, sx * 0.33, 0.28, -0.56, 0, 0, Math.PI / 2);
    K.cyl('body', 0.06, 0.06, 0.07, 6, dark, sx * 0.33, 0.28, -0.56, 0, 0, Math.PI / 2);
  }
  if (Math.round(Number(p.load) || 0) === 1) {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) K.cyl('body', 0.05, 0.05, 0.6, 6, j ? '#7a5634' : '#8e6a44', -0.2 + i * 0.1, 0.48 + j * 0.09, -0.56, Math.PI / 2, 0, 0);
  } else {
    for (const [x, y, z] of [[-0.13, 0.52, -0.4], [0.13, 0.52, -0.4], [-0.13, 0.52, -0.72], [0.13, 0.52, -0.72], [0, 0.66, -0.56]]) {
      K.cyl('body', 0.11, 0.12, 0.26, 7, '#cdb58a', x, y, z, Math.PI / 2, 0, 0);
    }
  }
  const cart = new THREE.Group();
  const painted = mat('#ffffff', { vertexColors: true });
  cart.add(K.mesh('body', painted));
  // Head with horns, nodding about the neck
  const head = new THREE.Group();
  head.position.set(0, 0.52, 0.68);
  K.box('head', 0.16, 0.18, 0.22, hide, 0, 0.02, 0.1);
  K.box('head', 0.12, 0.08, 0.06, '#c9a483', 0, -0.03, 0.23);
  for (const sx of [-1, 1]) K.cyl('head', 0.012, 0.025, 0.1, 4, horn, sx * 0.1, 0.12, 0.06, 0, 0, -sx * 0.6);
  head.add(K.mesh('head', painted));
  cart.add(head);
  // Paper lantern on a short pole off the left shaft
  const glow = lamp(THREE, '#f2c46a');
  K.box('pole', 0.02, 0.16, 0.02, wood, 0.22, 0.6, 0.3);
  cart.add(K.mesh('pole', painted));
  K.cyl('lamp', 0.05, 0.05, 0.1, 6, null, 0.22, 0.63, 0.36);
  cart.add(K.mesh('lamp', glow));
  cart.userData = { head, glow, t: 0, phase: 'day', weather: 'clear' };
  return cart;
}

export function react(obj, s) {
  const u = obj.userData;
  u.glow.emissiveIntensity = lightsOn(u, s) ? 1.4 : 0;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.head.rotation.x = Math.sin(u.t * 3) * 0.08;
}
