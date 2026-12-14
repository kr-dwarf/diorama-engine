// Part: cargo pod (cargo-pod@1)
// A small self-driving delivery pod of the future city, a mover part (kind: 'mover') that keeps to the roads,
// front at +z. A rounded box on four small wheels with no driver's seat, a dark sensor band and a sensor dome on
// top. color 0 white, 1 orange, 2 pale green. No logo or writing. The front light bar and the sensor dome glow
// softly by day and brighter after dark and in rain or fog.
export const meta = {
  name: 'cargo-pod',
  version: 1,
  kind: 'mover',
  speed: 1.6,
  footprint: [1, 1],
  maxHeight: 0.6,
  budget: 700,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#eef0f2', '#e08a3a', '#a8d0a0'];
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
  const paint = pick(COLORS, p.color), dark = '#2b2f33', tyre = '#25282b';
  K.box('body', 0.5, 0.34, 0.74, paint, 0, 0.3, 0);
  K.box('body', 0.46, 0.04, 0.7, paint, 0, 0.49, 0);
  K.box('body', 0.52, 0.08, 0.76, dark, 0, 0.36, 0);
  K.box('body', 0.01, 0.2, 0.3, '#c8ccd0', 0.255, 0.28, -0.12);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl('body', 0.08, 0.08, 0.06, 10, tyre, sx * 0.22, 0.08, sz * 0.26, 0, 0, Math.PI / 2);
  const pod = new THREE.Group();
  pod.add(K.mesh('body', mat('#ffffff', { vertexColors: true })));
  const glow = lamp(THREE, '#9ae6f0');
  K.box('glow', 0.4, 0.04, 0.02, null, 0, 0.24, 0.37);
  const dome = new THREE.SphereGeometry(0.06, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  K.add('glow', dome, null, 0, 0.51, 0.1);
  pod.add(K.mesh('glow', glow));
  pod.userData = { glow, phase: 'day', weather: 'clear' };
  glow.emissiveIntensity = 0.5;
  return pod;
}

export function react(obj, s) {
  const u = obj.userData;
  u.glow.emissiveIntensity = lightsOn(u, s) ? 1.5 : 0.5;
}
