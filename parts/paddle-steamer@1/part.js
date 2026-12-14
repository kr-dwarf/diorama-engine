// Part: paddle steamer (paddle-steamer@1)
// A river paddle steamer of the steam age, a mover part that sails on water (travel: 'water'), bow at +z. A long
// low hull, a cabin deck with a row of windows, a tall black funnel that puffs smoke, and a stern paddle wheel
// that turns. color 0 white and red, 1 cream and green, 2 white and blue. No name or writing. The cabin windows
// and a mast lamp glow at dusk, night and dawn, and in rain or fog.
export const meta = {
  name: 'paddle-steamer',
  version: 1,
  kind: 'mover',
  travel: 'water',
  speed: 0.8,
  draft: 0.1,
  footprint: [1, 2],
  maxHeight: 1.3,
  budget: 1300,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const TRIMS = [['#eeeae2', '#a8382e'], ['#e6dcc0', '#3f6a48'], ['#eeeae2', '#2f5a8a']];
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
  const [body, trim] = pick(TRIMS, p.color), dark = '#2b2f33', wood = '#7a5634';
  // Hull, deck and cabin
  K.box('hull', 0.56, 0.18, 1.3, trim, 0, 0.09, 0.15);
  K.box('hull', 0.4, 0.18, 0.24, trim, 0, 0.09, 0.72, 0, Math.PI / 4, 0);
  K.box('hull', 0.6, 0.04, 1.4, wood, 0, 0.2, 0.15);
  K.box('hull', 0.48, 0.26, 0.86, body, 0, 0.35, 0.05);
  K.box('hull', 0.56, 0.03, 0.96, trim, 0, 0.495, 0.05);
  K.box('hull', 0.26, 0.16, 0.26, body, 0, 0.59, 0.32);
  // Funnel
  K.cyl('hull', 0.07, 0.08, 0.56, 10, dark, 0, 0.78, 0.02);
  K.cyl('hull', 0.09, 0.09, 0.05, 10, trim, 0, 1.04, 0.02);
  K.box('hull', 0.02, 0.4, 0.02, dark, 0, 0.73, 0.56);
  // Paddle wheel housing at the stern
  for (const sx of [-1, 1]) K.box('hull', 0.04, 0.28, 0.06, dark, sx * 0.3, 0.3, -0.64);
  const boat = new THREE.Group();
  const painted = mat('#ffffff', { vertexColors: true });
  boat.add(K.mesh('hull', painted));
  const wheel = new THREE.Group();
  wheel.position.set(0, 0.3, -0.72);
  for (let i = 0; i < 6; i++) K.box('wheel', 0.54, 0.04, 0.3, wood, 0, 0, 0, (i * Math.PI) / 6, 0, 0);
  K.cyl('wheel', 0.04, 0.04, 0.6, 6, dark, 0, 0, 0, 0, 0, Math.PI / 2);
  wheel.add(K.mesh('wheel', painted));
  boat.add(wheel);
  // Windows (lit from inside after dark) and the mast lamp
  const glass = new THREE.MeshStandardMaterial({ color: '#34404c', emissive: '#000000', roughness: 0.3, flatShading: true });
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) K.box('glass', 0.01, 0.08, 0.1, null, sx * 0.243, 0.38, -0.27 + i * 0.16);
  boat.add(K.mesh('glass', glass));
  const glow = lamp(THREE, '#f2c46a');
  K.box('lamp', 0.05, 0.06, 0.05, null, 0, 0.96, 0.56);
  boat.add(K.mesh('lamp', glow));
  // A puff of smoke that rises from the funnel, grows and fades, then starts again
  const smokeMat = new THREE.MeshStandardMaterial({ color: '#d8d8d4', transparent: true, opacity: 0.5, depthWrite: false, flatShading: true });
  const smoke = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), smokeMat);
  smoke.position.set(0, 1.1, 0.02);
  boat.add(smoke);
  boat.userData = { wheel, glass, glow, smoke, smokeMat, t: 0, phase: 'day', weather: 'clear' };
  return boat;
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.glow.emissiveIntensity = on ? 1.4 : 0;
  const dark = u.phase !== 'day';
  u.glass.color.set(dark ? '#e8c27a' : '#34404c');
  u.glass.emissive.set(dark ? '#4a3816' : '#000000');
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.wheel.rotation.x -= dt * 2.4;
  const k = (u.t * 0.5) % 1;
  u.smoke.position.y = 1.1 + k * 0.18;
  u.smoke.scale.setScalar(0.8 + k * 0.9);
  u.smokeMat.opacity = 0.5 * (1 - k);
}
