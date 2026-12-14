// Part: cog ship (cog-ship@1)
// A medieval cog, a mover part that sails on water (travel: 'water'), bow at +z. A round, deep wooden hull with
// raised castles at bow and stern, one mast with a square sail on a yard, and a steering oar. sail 0 plain,
// 1 two-tone stripes, 2 patched. No coats of arms, emblems or writing. A stern lantern glows at dusk, night and
// dawn, and in rain or fog. The sail swells and eases a little with the wind.
export const meta = {
  name: 'cog-ship',
  version: 1,
  kind: 'mover',
  travel: 'water',
  speed: 0.9,
  draft: 0.14,
  footprint: [1, 2],
  maxHeight: 1.7,
  budget: 1100,
  params: {
    sail: { type: 'number', min: 0, max: 2, default: 0 },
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
  const wood = '#7a5634', dark = '#553a22', rope = '#5a4630';
  const s = Math.round(Number(p.sail) || 0);
  // Hull: a deep body, a bow that narrows, and castles fore and aft
  K.box('hull', 0.5, 0.28, 1.3, dark, 0, 0.14, -0.05);
  for (const sx of [-1, 1]) K.box('hull', 0.04, 0.16, 1.34, wood, sx * 0.26, 0.34, -0.05);
  K.box('hull', 0.34, 0.3, 0.3, dark, 0, 0.17, 0.74, 0, Math.PI / 4, 0);
  K.box('hull', 0.5, 0.18, 0.34, wood, 0, 0.47, 0.58);
  K.box('hull', 0.5, 0.24, 0.36, wood, 0, 0.5, -0.56);
  for (const sx of [-1, 1]) K.box('hull', 0.03, 0.1, 0.36, dark, sx * 0.25, 0.67, -0.56);
  K.box('hull', 0.5, 0.03, 0.9, wood, 0, 0.36, 0.0);
  K.box('hull', 0.04, 0.42, 0.06, dark, 0, 0.26, -0.79, -0.25, 0, 0);
  // Mast, yard and a rope to the bow
  K.cyl('hull', 0.035, 0.045, 1.3, 6, dark, 0, 1.0, 0.05);
  K.box('hull', 0.86, 0.04, 0.04, dark, 0, 1.5, 0.09);
  K.box('hull', 0.015, 0.015, 0.95, rope, 0, 1.15, 0.45, 0.85, 0, 0);
  const ship = new THREE.Group();
  const painted = mat('#ffffff', { vertexColors: true });
  ship.add(K.mesh('hull', painted));
  // The square sail hangs from the yard and bellies forward
  const sail = new THREE.Group();
  sail.position.set(0, 1.5, 0.1);
  const base = s === 2 ? '#d6c9a4' : '#e6dcc0';
  if (s === 1) for (let i = 0; i < 6; i++) K.box('sail', 0.13, 0.66, 0.02, i % 2 ? '#b0453a' : '#e6dcc0', -0.325 + i * 0.13, -0.36, 0);
  else K.box('sail', 0.78, 0.66, 0.02, base, 0, -0.36, 0);
  if (s === 2) for (const [x, y] of [[-0.18, -0.2], [0.2, -0.5]]) K.box('sail', 0.16, 0.14, 0.01, '#b8a47a', x, y, 0.016);
  sail.add(K.mesh('sail', painted));
  ship.add(sail);
  const glow = lamp(THREE, '#f2c46a');
  K.box('lamp', 0.07, 0.1, 0.07, null, 0, 0.78, -0.72);
  ship.add(K.mesh('lamp', glow));
  ship.userData = { sail, glow, t: 0, phase: 'day', weather: 'clear' };
  return ship;
}

export function react(obj, s) {
  const u = obj.userData;
  u.glow.emissiveIntensity = lightsOn(u, s) ? 1.4 : 0;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.sail.rotation.x = -0.12 - Math.sin(u.t * 0.7) * 0.06;
}
