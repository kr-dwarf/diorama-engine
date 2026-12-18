// Part: camper van (camper-van@1)
// A holiday motorhome, a mover part (kind: 'mover') that keeps to the roads, front at +z: a van cab with a bed
// box over it, a tall living box behind with side windows and a door, a roof hatch, a bicycle on a rack at the back
// and a striped awning rolled up along the side. No name, logo, number plate, number, symbol or lettering.
// color 0 cream with a teal stripe, 1 white with an orange stripe, 2 sand with a brown stripe. The headlights and tail
// lights come on at dusk, night, dawn and in rain or fog, and so do the windows, a warm glow inside.
export const meta = {
  name: 'camper-van',
  version: 1,
  kind: 'mover',
  speed: 1.9,
  footprint: [1, 2],
  maxHeight: 0.8,
  budget: 1400,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = [['#efe6cf', '#3e8f8a'], ['#f2f2ef', '#d9792b'], ['#d9c7a2', '#7a5235']];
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
  const [body, stripe] = pick(COLORS, p.color), tyre = '#25282b', dark = '#2f3236', glass = '#3a4a56';
  // Chassis and four wheels
  K.box('body', 0.4, 0.06, 1.7, dark, 0, 0.16, 0);
  for (const sx of [-1, 1]) for (const z of [0.6, -0.5]) K.cyl('body', 0.11, 0.11, 0.08, 10, tyre, sx * 0.21, 0.11, z, 0, 0, Math.PI / 2);
  // Cab: sloped nose and windscreen, side windows
  K.box('body', 0.46, 0.16, 0.2, body, 0, 0.27, 0.8);
  K.box('body', 0.46, 0.2, 0.3, body, 0, 0.38, 0.6);
  K.box('body', 0.42, 0.13, 0.01, glass, 0, 0.42, 0.755, -0.25, 0, 0);
  for (const sx of [-1, 1]) K.box('body', 0.01, 0.1, 0.16, glass, sx * 0.235, 0.42, 0.62);
  K.box('body', 0.46, 0.05, 0.04, dark, 0, 0.2, 0.91);
  // The living box with the bed over the cab
  K.box('body', 0.48, 0.44, 1.12, body, 0, 0.42 + 0.06, -0.22);
  K.box('body', 0.48, 0.16, 0.3, body, 0, 0.62, 0.48);
  K.box('body', 0.485, 0.05, 1.42, stripe, 0, 0.36, -0.07);
  for (const sx of [-1, 1]) {
    K.box('win', 0.01, 0.1, 0.22, null, sx * 0.242, 0.56, -0.05);
    K.box('win', 0.01, 0.1, 0.16, null, sx * 0.242, 0.56, -0.55);
  }
  K.box('body', 0.01, 0.3, 0.14, '#c9c1ae', -0.242, 0.45, 0.22); // door
  K.box('body', 0.03, 0.04, 0.9, stripe, 0.255, 0.66, -0.25); // awning, rolled up
  K.box('body', 0.16, 0.04, 0.16, '#dfe3e5', 0, 0.72, -0.25); // roof hatch
  // Bicycle on a rack at the back
  K.box('body', 0.4, 0.03, 0.06, dark, 0, 0.3, -0.81);
  for (const sx of [-1, 1]) K.cyl('body', 0.08, 0.08, 0.015, 12, '#202224', sx * 0.11, 0.4, -0.83, 0, 0, Math.PI / 2);
  K.box('body', 0.22, 0.015, 0.015, '#b8362c', 0, 0.43, -0.83);
  K.box('body', 0.015, 0.12, 0.015, '#b8362c', 0, 0.36, -0.82);
  for (const sx of [-1, 1]) K.box('head', 0.06, 0.05, 0.02, null, sx * 0.17, 0.27, 0.912);
  for (const sx of [-1, 1]) K.box('tail', 0.04, 0.06, 0.02, null, sx * 0.2, 0.34, -0.79);
  const headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22'), winMat = new THREE.MeshStandardMaterial({ color: '#3a4a56', emissive: '#ffcf8a', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const g = new THREE.Group();
  g.add(K.mesh('body', mat('#ffffff', { vertexColors: true })), K.mesh('head', headMat), K.mesh('tail', tailMat), K.mesh('win', winMat));
  g.userData = { headMat, tailMat, winMat, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
  u.winMat.emissiveIntensity = u.phase !== 'day' ? 0.7 : 0;
}
