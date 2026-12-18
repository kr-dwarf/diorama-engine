// Part: fire engine (fire-engine@1)
// A red town fire engine, a mover part (kind: 'mover') with its front at +z: a short cab, a body with silver lockers
// down both sides, a white band, and a ladder lying on the roof. No crest, no number, no writing and no logo.
// It answers fires (meta.emergency 'fire', 0.76): on a call its light bar flashes red, half and half; it drives to the
// house on fire and stays beside it until the fire is out. Head and tail lights come on at dusk, night, dawn and in
// rain or fog.
export const meta = {
  name: 'fire-engine',
  version: 1,
  kind: 'mover',
  speed: 2.3,
  footprint: [1, 2],
  maxHeight: 0.85,
  budget: 900,
  params: {},
  listens: ['dayPhase', 'weather'],
  emergency: 'fire',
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
// A light of its own: dark by day, lit by react or tick
const lamp = (THREE, color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.4, flatShading: true });

export function build(ctx) {
  const { THREE, mat } = ctx;
  const K = kit(THREE);
  const red = '#c8302a', dark = '#2a2c2f', tyre = '#25282b', glass = '#34404c', steel = '#c9ccd0', white = '#f2efe6';
  // Six wheels: two at the front, two pairs at the back
  for (const sx of [-1, 1]) for (const z of [0.6, -0.28, -0.6]) K.cyl('body', 0.12, 0.12, 0.09, 10, tyre, sx * 0.3, 0.12, z, 0, 0, Math.PI / 2);
  K.box('body', 0.62, 0.08, 1.84, dark, 0, 0.17, 0);
  // Cab, its windscreen and side windows, the bumper
  K.box('body', 0.66, 0.42, 0.5, red, 0, 0.42, 0.66);
  K.box('body', 0.58, 0.15, 0.02, glass, 0, 0.53, 0.915);
  K.box('body', 0.67, 0.13, 0.3, glass, 0, 0.53, 0.7);
  K.box('body', 0.68, 0.06, 0.04, steel, 0, 0.18, 0.93);
  // Body with three silver lockers a side, the white band and the rear step
  K.box('body', 0.68, 0.46, 1.22, red, 0, 0.44, -0.27);
  for (const z of [-0.62, -0.27, 0.08]) K.box('body', 0.69, 0.27, 0.3, steel, 0, 0.45, z);
  K.box('body', 0.69, 0.035, 1.84, white, 0, 0.27, 0);
  K.box('body', 0.6, 0.04, 0.08, steel, 0, 0.2, -0.92);
  // The ladder on the roof, on a turntable at the back
  K.box('body', 0.24, 0.06, 0.24, steel, 0, 0.7, -0.66);
  for (const sx of [-1, 1]) K.box('body', 0.03, 0.03, 1.5, steel, sx * 0.15, 0.75, -0.18);
  for (let i = 0; i < 11; i++) K.box('body', 0.3, 0.02, 0.02, steel, 0, 0.75, -0.88 + i * 0.14);
  // Light bar on the cab roof, two halves that flash in turn
  K.box('body', 0.5, 0.03, 0.1, dark, 0, 0.645, 0.68);
  K.box('lampA', 0.2, 0.06, 0.09, null, -0.12, 0.69, 0.68);
  K.box('lampB', 0.2, 0.06, 0.09, null, 0.12, 0.69, 0.68);
  for (const sx of [-1, 1]) {
    K.box('head', 0.1, 0.06, 0.02, null, sx * 0.22, 0.3, 0.92);
    K.box('tail', 0.09, 0.07, 0.02, null, sx * 0.25, 0.3, -0.9);
  }
  const lampA = lamp(THREE, '#e23a2a'), lampB = lamp(THREE, '#ff6a3a'), headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22');
  const truck = new THREE.Group();
  truck.add(K.mesh('body', mat('#ffffff', { vertexColors: true })), K.mesh('lampA', lampA), K.mesh('lampB', lampB), K.mesh('head', headMat), K.mesh('tail', tailMat));
  truck.userData = { lampA, lampB, headMat, tailMat, phase: 'day', weather: 'clear', call: false };
  return truck;
}

// Lights come on at dusk, night and dawn, and in rain or fog
function lightsOn(u, s) {
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  return u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
}

// The light bar flashes, its two halves in turn, while the engine says it is on a call (obj.userData.call)
export function tick(obj, dt, t) {
  const u = obj.userData;
  const k = Math.floor((t || 0) * 6) % 2;
  u.lampA.emissiveIntensity = u.call ? (k ? 2.4 : 0.1) : 0;
  u.lampB.emissiveIntensity = u.call ? (k ? 0.1 : 2.4) : 0;
}
