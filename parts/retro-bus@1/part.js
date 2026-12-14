// Part: 1980s city bus (retro-bus@1)
// A boxy city bus of the 1980s, a mover part (kind: 'mover') with its front at +z: a cream body with a colored
// band, a long row of windows, a flat front with a blank route board, and chrome bumpers. No brand, no logo, no
// writing. band 0 blue, 1 red, 2 green. The lights, the route board and the lit windows come on at dusk, night,
// dawn and in rain or fog.
export const meta = {
  name: 'retro-bus',
  version: 1,
  kind: 'mover',
  speed: 2.0,
  footprint: [1, 2],
  maxHeight: 0.95,
  budget: 900,
  params: {
    band: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const BANDS = ['#2f5a9a', '#b8433a', '#4c8a5a'];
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
  const cream = '#e6dcc0', band = pick(BANDS, p.band), tyre = '#25282b', chrome = '#cfd3d6', roofc = '#d8ceb2';
  K.box('body', 0.56, 0.48, 1.8, cream, 0, 0.42, 0);
  K.box('body', 0.57, 0.1, 1.81, band, 0, 0.28, 0);
  K.box('body', 0.57, 0.03, 1.81, band, 0, 0.66, 0);
  K.box('body', 0.52, 0.05, 1.7, roofc, 0, 0.685, 0);
  K.box('body', 0.2, 0.05, 0.3, '#9a9488', 0, 0.73, -0.3);
  for (const bz of [-1, 1]) K.box('body', 0.58, 0.06, 0.04, chrome, 0, 0.18, bz * 0.91);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl('body', 0.11, 0.11, 0.08, 10, tyre, sx * 0.25, 0.11, sz * 0.6, 0, 0, Math.PI / 2);
  // Window row and windscreen (they light up from inside after dark), and the blank route board
  for (const sx of [-1, 1]) K.box('glass', 0.01, 0.16, 1.4, null, sx * 0.285, 0.54, -0.1);
  K.box('glass', 0.5, 0.22, 0.01, null, 0, 0.5, 0.905);
  K.box('board', 0.36, 0.06, 0.01, null, 0, 0.635, 0.905);
  for (const sx of [-1, 1]) {
    K.box('head', 0.07, 0.07, 0.02, null, sx * 0.21, 0.26, 0.905);
    K.box('tail', 0.07, 0.1, 0.02, null, sx * 0.22, 0.3, -0.905);
  }
  const glass = new THREE.MeshStandardMaterial({ color: '#3b4a5c', emissive: '#000000', roughness: 0.3, flatShading: true });
  const board = lamp(THREE, '#e8a73a'), headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22');
  const bus = new THREE.Group();
  bus.add(K.mesh('body', mat('#ffffff', { vertexColors: true })), K.mesh('glass', glass), K.mesh('board', board), K.mesh('head', headMat), K.mesh('tail', tailMat));
  bus.userData = { glass, board, headMat, tailMat, phase: 'day', weather: 'clear' };
  return bus;
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  const dark = u.phase !== 'day';
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
  u.board.emissiveIntensity = on ? 1.1 : 0.2;
  u.glass.color.set(dark ? '#e8c27a' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#4a3816' : '#000000');
}
