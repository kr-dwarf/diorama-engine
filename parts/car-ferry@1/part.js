// Part: car ferry (car-ferry@1)
// A small seaside car ferry, a mover part that sails on water (travel: 'water'), bow at +z. A flat open deck
// with two small cars aboard, a white bridge with a dark window band set to one side, a short funnel, and
// railings. color 0 white and blue, 1 white and red, 2 white and green. No name, logo or writing. The bridge
// windows, the mast light and the side lights come on at dusk, night and dawn, and in rain or fog.
export const meta = {
  name: 'car-ferry',
  version: 1,
  kind: 'mover',
  travel: 'water',
  speed: 1.0,
  draft: 0.12,
  footprint: [1, 2],
  maxHeight: 1.0,
  budget: 1000,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#2f5a9a', '#b8433a', '#3f7a52'];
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
  const white = '#eeeae2', band = pick(COLORS, p.color), deck = '#7a7e80', rail = '#cfd3d6';
  K.box('hull', 0.86, 0.22, 1.8, band, 0, 0.11, 0);
  K.box('hull', 0.88, 0.06, 1.82, white, 0, 0.25, 0);
  K.box('hull', 0.82, 0.02, 1.7, deck, 0, 0.285, 0);
  for (const sx of [-1, 1]) K.box('hull', 0.02, 0.08, 1.7, rail, sx * 0.42, 0.33, 0);
  // Bridge house on the right side, with a funnel behind it
  K.box('hull', 0.22, 0.34, 0.56, white, 0.3, 0.46, -0.3);
  K.box('hull', 0.24, 0.03, 0.6, band, 0.3, 0.645, -0.3);
  K.cyl('hull', 0.06, 0.07, 0.2, 8, band, 0.3, 0.75, -0.48);
  K.box('hull', 0.02, 0.2, 0.02, '#5a5e62', 0.3, 0.76, -0.12);
  // Two small cars parked on deck
  for (const [z, c] of [[0.45, '#b8433a'], [-0.05, '#e3d6b0']]) {
    K.box('hull', 0.22, 0.1, 0.38, c, -0.1, 0.35, z);
    K.box('hull', 0.2, 0.08, 0.2, '#34404c', -0.1, 0.44, z - 0.02);
  }
  const glass = new THREE.MeshStandardMaterial({ color: '#2e3c4a', emissive: '#000000', roughness: 0.3, flatShading: true });
  K.box('glass', 0.23, 0.08, 0.57, null, 0.3, 0.56, -0.3);
  const mast = lamp(THREE, '#f4f0dc'), port = lamp(THREE, '#c23a30'), stbd = lamp(THREE, '#3aa05a');
  K.box('mast', 0.04, 0.04, 0.04, null, 0.3, 0.88, -0.12);
  K.box('port', 0.03, 0.04, 0.06, null, -0.44, 0.27, 0.6);
  K.box('stbd', 0.03, 0.04, 0.06, null, 0.44, 0.27, 0.6);
  const ferry = new THREE.Group();
  ferry.add(K.mesh('hull', mat('#ffffff', { vertexColors: true })), K.mesh('glass', glass), K.mesh('mast', mast), K.mesh('port', port), K.mesh('stbd', stbd));
  ferry.userData = { glass, lights: [mast, port, stbd], phase: 'day', weather: 'clear' };
  return ferry;
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  for (const l of u.lights) l.emissiveIntensity = on ? 1.3 : 0;
  const dark = u.phase !== 'day';
  u.glass.color.set(dark ? '#e8c27a' : '#2e3c4a');
  u.glass.emissive.set(dark ? '#4a3816' : '#000000');
}
