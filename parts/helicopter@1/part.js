// Part: helicopter (helicopter@1)
// A small helicopter, a mover part that flies (travel: 'air'), nose at +z. A round cabin with a tinted nose, skids,
// a tail boom with a fin, a two-blade main rotor that turns fast and a small tail rotor. No markings or writing.
// color 0 red, 1 white, 2 blue. A red beacon on the fin blinks, brighter after dark and in rain or fog.
export const meta = {
  name: 'helicopter',
  version: 1,
  kind: 'mover',
  travel: 'air',
  speed: 2.6,
  footprint: [2, 2],
  maxHeight: 1.0,
  budget: 1200,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#c4372f', '#eeeae0', '#2c4a7a'];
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
  const paint = pick(COLORS, p.color), dark = '#2b2f33', glass = '#2e3c4a', metal = '#8e9296';
  // Cabin, tinted nose and belly
  K.add('body', new THREE.SphereGeometry(0.26, 8, 6).scale(0.85, 0.85, 1.5), paint, 0, 0.48, 0.12);
  K.add('body', new THREE.SphereGeometry(0.2, 8, 6).scale(0.95, 0.8, 1), glass, 0, 0.5, 0.42);
  K.box('body', 0.3, 0.06, 0.5, dark, 0, 0.27, 0.1);
  // Skids on two cross tubes
  for (const sx of [-1, 1]) {
    K.box('body', 0.04, 0.04, 0.8, metal, sx * 0.22, 0.03, 0.1);
    for (const sz of [-0.12, 0.32]) K.box('body', 0.03, 0.22, 0.03, metal, sx * 0.17, 0.15, sz, 0, 0, sx * 0.35);
  }
  // Tail boom, fin and tail plane
  K.box('body', 0.08, 0.08, 0.66, paint, 0, 0.53, -0.6);
  K.box('body', 0.03, 0.26, 0.16, paint, 0, 0.64, -0.89);
  K.box('body', 0.3, 0.025, 0.1, paint, 0, 0.53, -0.8);
  // Rotor mast
  K.cyl('body', 0.04, 0.05, 0.12, 6, dark, 0, 0.74, 0.08);
  const heli = new THREE.Group();
  heli.add(K.mesh('body', mat('#ffffff', { vertexColors: true })));
  // Main rotor: two blades and a hub, turning on the mast
  const rotor = new THREE.Group();
  rotor.position.set(0, 0.8, 0.08);
  K.cyl('rotor', 0.06, 0.06, 0.05, 6, dark, 0, 0, 0);
  K.box('rotor', 1.8, 0.015, 0.08, dark, 0, 0.02, 0);
  rotor.add(K.mesh('rotor', mat('#ffffff', { vertexColors: true })));
  heli.add(rotor);
  // Tail rotor on the left of the fin, turning on its own axle
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.05, 0.66, -0.91);
  K.box('tail', 0.04, 0.04, 0.04, dark, 0, 0, 0);
  K.box('tail', 0.015, 0.3, 0.04, dark, 0.02, 0, 0);
  tailRotor.add(K.mesh('tail', mat('#ffffff', { vertexColors: true })));
  heli.add(tailRotor);
  const beacon = lamp(THREE, '#e03131');
  K.box('beacon', 0.04, 0.04, 0.04, null, 0, 0.79, -0.91);
  heli.add(K.mesh('beacon', beacon));
  heli.userData = { rotor, tailRotor, beacon, bright: 0.6, phase: 'day', weather: 'clear' };
  return heli;
}

export function react(obj, s) {
  const u = obj.userData;
  u.bright = lightsOn(u, s) ? 2 : 0.6;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  u.rotor.rotation.y += dt * 30;
  u.tailRotor.rotation.x += dt * 40;
  u.beacon.emissiveIntensity = ((t || 0) % 1.4) < 0.15 ? u.bright : 0;
}
