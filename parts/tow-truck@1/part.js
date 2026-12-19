// Part: tow truck (tow-truck@1)
// 1×3 cells. A recovery truck: a red cab, a flat back with a boom and a hook arm at the rear, and an amber beacon
// on the cab roof. No company name, number or lettering. It answers a bus that broke down (meta.emergency 'tow',
// 0.88): on a call its beacon flashes; it drives to the bus, hooks it up, tows it to the garage and leaves it
// mended. Head lights glow at dusk, night, dawn and in rain or fog.
export const meta = {
  name: 'tow-truck',
  version: 1,
  kind: 'mover',
  travel: 'road',
  speed: 1.8,
  footprint: [1, 3],
  maxHeight: 1.4,
  budget: 900,
  sizeAs: 'truck',
  params: {},
  listens: ['dayPhase', 'weather'],
  emergency: 'tow',
};

const LEN = 2.6, WID = 0.86, R = 0.15;
const lamp = (THREE, color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.4, flatShading: true });

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const red = mat('#c8463b'), grey = mat('#8a8f94'), dark = mat('metal'), glass = mat('#3a4654'), yellow = mat('#e2b23c');
  const add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
  const wheel = new THREE.CylinderGeometry(R, R, 0.12, 10).rotateZ(Math.PI / 2);
  for (const x of [-WID / 2 + 0.07, WID / 2 - 0.07]) for (const z of [LEN / 2 - 0.35, -LEN / 2 + 0.55, -LEN / 2 + 0.25]) add(wheel, dark, x, R, z);
  // The chassis, the cab with its windscreen, the flat back
  add(new THREE.BoxGeometry(WID - 0.1, 0.1, LEN - 0.1), dark, 0, 0.2, 0);
  add(new THREE.BoxGeometry(WID, 0.62, 0.72), red, 0, 0.56, LEN / 2 - 0.4);
  add(new THREE.BoxGeometry(WID - 0.06, 0.2, 0.02), glass, 0, 0.7, LEN / 2 - 0.035);
  add(new THREE.BoxGeometry(WID + 0.01, 0.18, 0.4), glass, 0, 0.7, LEN / 2 - 0.3);
  add(new THREE.BoxGeometry(WID, 0.1, 1.7), grey, 0, 0.3, -0.42);
  // The boom: a post at the back, an arm leaning back, the cable and the hook bar
  add(new THREE.BoxGeometry(0.16, 0.6, 0.16), yellow, 0, 0.65, -0.75);
  add(new THREE.BoxGeometry(0.12, 0.12, 0.7), yellow, 0, 0.98, -0.98, -0.35);
  add(new THREE.BoxGeometry(0.03, 0.38, 0.03), dark, 0, 0.67, -1.28);
  add(new THREE.BoxGeometry(0.5, 0.06, 0.08), dark, 0, 0.46, -1.28);
  add(new THREE.BoxGeometry(0.06, 0.1, 0.1), dark, 0, 0.34, -1.26);
  const beacon = lamp(THREE, '#f0a020'), headMat = lamp(THREE, '#ece6d0');
  add(new THREE.BoxGeometry(0.3, 0.07, 0.12), beacon, 0, 0.9, LEN / 2 - 0.4);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.12, 0.08, 0.02), headMat, sx * 0.28, 0.35, LEN / 2 - 0.035);
  g.userData = { beacon, headMat, phase: 'day', weather: 'clear', call: false };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  u.headMat.emissiveIntensity = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog' ? 1.3 : 0;
}

// The beacon flashes while the engine says it is on a call (obj.userData.call)
export function tick(obj, dt, t) {
  const u = obj.userData;
  u.beacon.emissiveIntensity = u.call ? (Math.floor((t || 0) * 4) % 2 ? 2.2 : 0.2) : 0;
}
