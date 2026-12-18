// Part: scout car (scout-car@1)
// A small open four-wheel-drive utility car, a mover part (kind: 'mover') that keeps to the roads, front at +z: a
// flat bonnet with a slotted grille, round headlights, a fold-down windscreen frame, two seats, a roll bar and a
// spare wheel on the back. It drives in a convoy (meta.convoy), keeping with the convoy vehicle in front of it.
// No star, number plate, number, symbol or lettering. color 0 olive, 1 sand, 2 grey-green. The headlights and tail
// lights come on at dusk, night, dawn and in rain or fog.
export const meta = {
  name: 'scout-car',
  version: 1,
  kind: 'mover',
  speed: 2.3,
  convoy: true,
  footprint: [1, 1],
  maxHeight: 0.55,
  budget: 900,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#5b6b3a', '#b09a6a', '#6f7a68'];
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
  const paint = pick(COLORS, p.color), tyre = '#25282b', dark = '#2f322d', seat = '#3b3a33';
  for (const sx of [-1, 1]) for (const z of [0.26, -0.24]) K.cyl('body', 0.1, 0.1, 0.07, 10, tyre, sx * 0.2, 0.1, z, 0, 0, Math.PI / 2);
  // Body tub, bonnet, mudguards
  K.box('body', 0.38, 0.14, 0.76, paint, 0, 0.2, 0);
  K.box('body', 0.36, 0.05, 0.28, paint, 0, 0.295, 0.24);
  for (const sx of [-1, 1]) for (const z of [0.26, -0.24]) K.box('body', 0.1, 0.02, 0.24, paint, sx * 0.2, 0.215, z);
  K.box('body', 0.3, 0.1, 0.01, dark, 0, 0.23, 0.381); // slotted grille
  for (let i = 0; i < 6; i++) K.box('body', 0.012, 0.08, 0.01, paint, -0.1 + i * 0.04, 0.23, 0.386);
  // Windscreen frame, two seats, a roll bar
  K.box('body', 0.36, 0.02, 0.02, dark, 0, 0.42, 0.1);
  for (const sx of [-1, 1]) K.box('body', 0.02, 0.13, 0.02, dark, sx * 0.17, 0.35, 0.1);
  for (const sx of [-1, 1]) { K.box('body', 0.13, 0.04, 0.14, seat, sx * 0.09, 0.29, -0.02); K.box('body', 0.13, 0.13, 0.03, seat, sx * 0.09, 0.35, -0.09); }
  K.box('body', 0.34, 0.02, 0.02, dark, 0, 0.5, -0.16);
  for (const sx of [-1, 1]) K.box('body', 0.02, 0.23, 0.02, dark, sx * 0.17, 0.385, -0.16);
  // Spare wheel on the back
  K.cyl('body', 0.09, 0.09, 0.05, 10, tyre, 0, 0.27, -0.405, Math.PI / 2, 0, 0);
  for (const sx of [-1, 1]) K.cyl('head', 0.03, 0.03, 0.02, 8, null, sx * 0.13, 0.29, 0.385, Math.PI / 2, 0, 0);
  for (const sx of [-1, 1]) K.box('tail', 0.04, 0.03, 0.02, null, sx * 0.16, 0.22, -0.385);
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
