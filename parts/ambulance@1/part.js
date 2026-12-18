// Part: ambulance (ambulance@1)
// A white box ambulance, a mover part (kind: 'mover') with its front at +z: a van cab in front of a tall box with a
// small side window, a red band along both sides and the rear doors. No cross, no star, no writing and no logo.
// It answers people taken ill (meta.emergency 'medical', 0.76): on a call its light bar flashes red and blue; it
// drives to the person, takes them to the clinic and helps them in. Head and tail lights come on at dusk, night,
// dawn and in rain or fog.
export const meta = {
  name: 'ambulance',
  version: 1,
  kind: 'mover',
  speed: 2.5,
  footprint: [1, 2],
  maxHeight: 0.8,
  budget: 700,
  params: {},
  listens: ['dayPhase', 'weather'],
  emergency: 'medical',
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
  const white = '#f1f0eb', red = '#c8302a', dark = '#2a2c2f', tyre = '#25282b', glass = '#34404c', grey = '#d6d8da';
  for (const sx of [-1, 1]) for (const z of [0.42, -0.45]) K.cyl('body', 0.1, 0.1, 0.08, 10, tyre, sx * 0.27, 0.1, z, 0, 0, Math.PI / 2);
  // The cab: a low bonnet, the cabin above it with its windscreen and side windows, the bumper
  K.box('body', 0.6, 0.22, 0.3, white, 0, 0.25, 0.53);
  K.box('body', 0.6, 0.22, 0.26, white, 0, 0.47, 0.3);
  K.box('body', 0.56, 0.13, 0.02, glass, 0, 0.47, 0.435);
  K.box('body', 0.61, 0.12, 0.16, glass, 0, 0.48, 0.3);
  K.box('body', 0.62, 0.05, 0.04, dark, 0, 0.16, 0.69);
  // The box behind it, its side window, the rear doors and the red band
  K.box('body', 0.64, 0.52, 0.86, white, 0, 0.4, -0.24);
  K.box('body', 0.65, 0.1, 0.2, glass, 0, 0.55, -0.05);
  K.box('body', 0.5, 0.4, 0.01, grey, 0, 0.4, -0.675);
  K.box('body', 0.01, 0.4, 0.012, dark, 0, 0.4, -0.682);
  K.box('body', 0.65, 0.06, 1.3, red, 0, 0.32, -0.02);
  // Light bar on the front of the box roof, red and blue
  K.box('body', 0.5, 0.03, 0.1, dark, 0, 0.675, 0.12);
  K.box('lampA', 0.2, 0.06, 0.09, null, -0.12, 0.72, 0.12);
  K.box('lampB', 0.2, 0.06, 0.09, null, 0.12, 0.72, 0.12);
  for (const sx of [-1, 1]) {
    K.box('head', 0.09, 0.06, 0.02, null, sx * 0.2, 0.28, 0.685);
    K.box('tail', 0.07, 0.08, 0.02, null, sx * 0.28, 0.3, -0.675);
  }
  const lampA = lamp(THREE, '#e23a2a'), lampB = lamp(THREE, '#2a5ae2'), headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22');
  const van = new THREE.Group();
  van.add(K.mesh('body', mat('#ffffff', { vertexColors: true })), K.mesh('lampA', lampA), K.mesh('lampB', lampB), K.mesh('head', headMat), K.mesh('tail', tailMat));
  van.userData = { lampA, lampB, headMat, tailMat, phase: 'day', weather: 'clear', call: false };
  return van;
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
