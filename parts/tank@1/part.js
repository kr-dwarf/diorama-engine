// Part: tank (tank@1)
// A model tank, a mover part (kind: 'mover') that keeps to the roads, front at +z: a long low hull on two tracks with
// road wheels, side skirts, a rounded turret with a hatch on top and a long gun. The turret turns slowly from side to
// side as it goes. It drives in a convoy (meta.convoy), keeping with the convoy vehicle in front of it. It never
// fires: there is no flash, smoke or sound. No star, cross, number, symbol or lettering. color 0 olive, 1 sand,
// 2 grey-green. Its small driving lights come on at dusk, night, dawn and in rain or fog.
export const meta = {
  name: 'tank',
  version: 1,
  kind: 'mover',
  speed: 1.1,
  convoy: true,
  footprint: [1, 2],
  maxHeight: 0.6,
  budget: 1000,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = [['#5b6b3a', '#4c5a30'], ['#b09a6a', '#9c875c'], ['#6f7a68', '#5f695a']];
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
  const [paint, shade] = pick(COLORS, p.color), track = '#2b2a27', wheel = '#3a3b36';
  // Tracks with road wheels, and side skirts over them
  for (const sx of [-1, 1]) {
    K.box('body', 0.12, 0.14, 1.5, track, sx * 0.2, 0.08, 0);
    for (let i = 0; i < 6; i++) K.cyl('body', 0.055, 0.055, 0.13, 8, wheel, sx * 0.2, 0.075, -0.6 + i * 0.24, 0, 0, Math.PI / 2);
    K.box('body', 0.03, 0.08, 1.42, shade, sx * 0.275, 0.17, 0);
  }
  // Hull: a low box with a sloped front plate
  K.box('body', 0.52, 0.12, 1.36, paint, 0, 0.21, -0.05);
  K.box('body', 0.5, 0.03, 0.24, paint, 0, 0.21, 0.72, -0.5, 0, 0);
  K.box('body', 0.4, 0.04, 0.3, shade, 0, 0.29, -0.55); // engine deck
  // Turret on a ring, turned by tick: the gun is part of it
  K.cyl('turret', 0.22, 0.25, 0.14, 10, paint, 0, 0.34, 0);
  K.cyl('turret', 0.07, 0.07, 0.03, 8, shade, -0.07, 0.425, -0.06);
  K.box('turret', 0.1, 0.08, 0.1, shade, 0, 0.34, 0.24);
  K.cyl('turret', 0.025, 0.03, 0.58, 8, shade, 0, 0.34, 0.58, Math.PI / 2, 0, 0);
  for (const sx of [-1, 1]) K.box('head', 0.04, 0.03, 0.02, null, sx * 0.2, 0.25, 0.79);
  for (const sx of [-1, 1]) K.box('tail', 0.04, 0.03, 0.02, null, sx * 0.2, 0.22, -0.745);
  const headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22');
  const g = new THREE.Group();
  const painted = mat('#ffffff', { vertexColors: true });
  const turret = K.mesh('turret', painted);
  g.add(K.mesh('body', painted), turret, K.mesh('head', headMat), K.mesh('tail', tailMat));
  g.userData = { turret, headMat, tailMat, t: 0, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.headMat.emissiveIntensity = on ? 1.1 : 0;
  u.tailMat.emissiveIntensity = on ? 1 : 0;
}

// The turret looks slowly from side to side; the gun stays over the hull
export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.turret.rotation.y = Math.sin(u.t * 0.25) * 0.5;
}
