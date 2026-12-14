// Part: Joseon sailing boat (sail-boat@1)
// A flat-bottomed wooden boat of the Joseon era with one mast and a ribbed cloth sail, a mover part that sails
// on water (travel: 'water'), bow at +z. The sail swings a little with the wind. sail 0 hemp, 1 faded straw.
// A paper lantern on the mast glows at dusk, night and dawn, and in rain or fog.
export const meta = {
  name: 'sail-boat',
  version: 1,
  kind: 'mover',
  travel: 'water',
  speed: 1.0,
  draft: 0.12,
  footprint: [1, 2],
  maxHeight: 1.6,
  budget: 900,
  params: {
    sail: { type: 'number', min: 0, max: 1, default: 0 },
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
  const wood = '#8a6a44', old = '#6e5234', cloth = pick(['#d9c9a0', '#c4b07a'], p.sail);
  // Hull: flat bottom, plank sides, a raised square bow and a stern deck
  K.box('hull', 0.48, 0.14, 1.56, old, 0, 0.07, 0);
  for (const sx of [-1, 1]) K.box('hull', 0.05, 0.16, 1.6, wood, sx * 0.25, 0.2, 0);
  K.box('hull', 0.5, 0.2, 0.06, wood, 0, 0.22, 0.77);
  K.box('hull', 0.5, 0.16, 0.06, wood, 0, 0.2, -0.77);
  K.box('hull', 0.46, 0.04, 0.4, wood, 0, 0.26, -0.58);
  for (const z of [-0.2, 0.3]) K.box('hull', 0.46, 0.03, 0.06, old, 0, 0.26, z);
  // Mast and a long stern oar
  K.box('hull', 0.06, 1.34, 0.06, old, 0, 0.8, 0.22);
  K.box('hull', 0.03, 0.03, 0.62, old, 0.12, 0.34, -0.6, 0.35, 0, 0);
  const boat = new THREE.Group();
  const painted = mat('#ffffff', { vertexColors: true });
  boat.add(K.mesh('hull', painted));
  // The sail: a tall cloth with bamboo ribs, hung on the mast and swinging round it
  const sail = new THREE.Group();
  sail.position.set(0, 0, 0.22);
  K.box('sail', 0.02, 0.86, 0.56, cloth, 0.045, 0.92, -0.26);
  for (let i = 0; i < 5; i++) K.box('sail', 0.03, 0.02, 0.6, '#5a4630', 0.06, 0.52 + i * 0.2, -0.26);
  sail.add(K.mesh('sail', painted));
  boat.add(sail);
  const glow = lamp(THREE, '#f2c46a');
  K.cyl('lamp', 0.05, 0.05, 0.1, 6, null, 0, 1.36, 0.29);
  boat.add(K.mesh('lamp', glow));
  boat.userData = { sail, glow, t: 0, phase: 'day', weather: 'clear' };
  return boat;
}

export function react(obj, s) {
  const u = obj.userData;
  u.glow.emissiveIntensity = lightsOn(u, s) ? 1.4 : 0;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.sail.rotation.y = 0.15 + Math.sin(u.t * 0.6) * 0.1;
}
