// Part: motorcycle (motorcycle@1)
// A road motorcycle with its rider, a mover part (kind: 'mover') that keeps to the roads, front at +z: two spoked
// wheels, a fuel tank, a seat and a handlebar, and a rider leaning a little forward in a jacket and a full helmet
// with a dark visor. No name, logo, number plate, number, symbol or lettering. color 0 red, 1 black, 2 blue (the
// bike's paint and the rider's jacket). The headlight and the tail light come on at dusk, night, dawn and in rain
// or fog.
export const meta = {
  name: 'motorcycle',
  version: 1,
  kind: 'mover',
  speed: 2.6,
  footprint: [1, 1],
  maxHeight: 0.6,
  budget: 1200,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = [['#c0362c', '#3a3f45'], ['#2b2d30', '#6b4a32'], ['#2f62a8', '#2d3540']];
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
  const [paint, jacket] = pick(COLORS, p.color), tyre = '#222426', chrome = '#b8bec2', dark = '#2f3236', skin = '#2a2a2a';
  // Wheels with a hub, the frame between them and the forks
  for (const z of [0.27, -0.27]) {
    K.cyl('body', 0.11, 0.11, 0.05, 14, tyre, 0, 0.11, z, 0, 0, Math.PI / 2);
    K.cyl('body', 0.04, 0.04, 0.06, 8, chrome, 0, 0.11, z, 0, 0, Math.PI / 2);
  }
  K.box('body', 0.05, 0.05, 0.5, dark, 0, 0.17, 0);
  K.box('body', 0.03, 0.2, 0.03, chrome, 0, 0.2, 0.3, -0.35, 0, 0);
  K.box('body', 0.1, 0.1, 0.16, dark, 0, 0.17, 0.02); // engine
  K.cyl('body', 0.02, 0.02, 0.26, 6, chrome, 0.06, 0.12, -0.15, Math.PI / 2, 0, 0); // exhaust
  // Tank, seat, tail and front guard
  K.box('body', 0.12, 0.08, 0.16, paint, 0, 0.27, 0.12);
  K.box('body', 0.11, 0.04, 0.22, dark, 0, 0.27, -0.08);
  K.box('body', 0.1, 0.04, 0.12, paint, 0, 0.27, -0.24);
  K.box('body', 0.06, 0.02, 0.14, paint, 0, 0.23, 0.29);
  K.box('body', 0.26, 0.02, 0.02, chrome, 0, 0.35, 0.24); // handlebar
  // Rider: legs, body leaning forward, arms to the bar, helmet and visor
  for (const sx of [-1, 1]) {
    K.box('body', 0.05, 0.05, 0.16, jacket, sx * 0.07, 0.31, 0.0);
    K.box('body', 0.045, 0.12, 0.05, '#2d3138', sx * 0.08, 0.22, 0.1);
    K.box('body', 0.04, 0.04, 0.2, jacket, sx * 0.1, 0.42, 0.14, 0.45, 0, 0);
  }
  K.box('body', 0.18, 0.22, 0.12, jacket, 0, 0.44, -0.02, 0.35, 0, 0);
  K.add('body', new THREE.SphereGeometry(0.075, 10, 8), paint, 0, 0.6 - 0.075, 0.05);
  K.box('body', 0.1, 0.04, 0.02, skin, 0, 0.525, 0.12);
  K.box('head', 0.05, 0.04, 0.02, null, 0, 0.3, 0.33);
  K.box('tail', 0.05, 0.03, 0.02, null, 0, 0.3, -0.31);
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
