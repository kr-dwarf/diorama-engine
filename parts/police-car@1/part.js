// Part: police car (police-car@1)
// 1×2 cells. A patrol car: a white saloon with dark doors, a light bar on the roof and a push bar in front.
// No badge, crest, word, number or lettering. It answers a lost child (meta.emergency 'police', 0.88): on a call
// its light bar flashes red and blue; it drives to the child, takes them in and brings them home. Head and tail
// lights come on at dusk, night, dawn and in rain or fog.
export const meta = {
  name: 'police-car',
  version: 1,
  kind: 'mover',
  travel: 'road',
  speed: 2.4,
  footprint: [1, 2],
  maxHeight: 0.8,
  budget: 800,
  sizeAs: 'car',
  params: {},
  listens: ['dayPhase', 'weather'],
  emergency: 'police',
};

const LEN = 1.72, WID = 0.78, R = 0.12;
const lamp = (THREE, color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.4, flatShading: true });

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const white = mat('#f2f1ec'), doors = mat('#24303f'), dark = mat('metal'), glass = mat('#3a4654');
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const wheel = new THREE.CylinderGeometry(R, R, 0.1, 10).rotateZ(Math.PI / 2);
  for (const x of [-WID / 2 + 0.06, WID / 2 - 0.06]) for (const z of [LEN / 2 - 0.33, -LEN / 2 + 0.33]) add(wheel, dark, x, R, z);
  // Body: the lower shell, the dark doors along both sides, the cabin with its windows
  add(new THREE.BoxGeometry(WID, 0.22, LEN), white, 0, 0.2, 0);
  add(new THREE.BoxGeometry(WID + 0.01, 0.16, 0.7), doors, 0, 0.21, 0.02);
  add(new THREE.BoxGeometry(WID - 0.08, 0.18, 0.86), white, 0, 0.4, -0.06);
  add(new THREE.BoxGeometry(WID - 0.06, 0.12, 0.8), glass, 0, 0.41, -0.06);
  // Push bar in front
  add(new THREE.BoxGeometry(0.5, 0.12, 0.04), dark, 0, 0.18, LEN / 2 + 0.01);
  // Light bar on the roof
  add(new THREE.BoxGeometry(0.5, 0.03, 0.12), dark, 0, 0.505, -0.02);
  const lampA = lamp(THREE, '#e23a2a'), lampB = lamp(THREE, '#2a5ae2'), headMat = lamp(THREE, '#ece6d0'), tailMat = lamp(THREE, '#9a2a22');
  add(new THREE.BoxGeometry(0.22, 0.06, 0.1), lampA, -0.12, 0.55, -0.02);
  add(new THREE.BoxGeometry(0.22, 0.06, 0.1), lampB, 0.12, 0.55, -0.02);
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.12, 0.06, 0.02), headMat, sx * 0.25, 0.24, LEN / 2 + 0.005);
    add(new THREE.BoxGeometry(0.1, 0.06, 0.02), tailMat, sx * 0.27, 0.25, -LEN / 2 - 0.005);
  }
  g.userData = { lampA, lampB, headMat, tailMat, phase: 'day', weather: 'clear', call: false };
  return g;
}

function lightsOn(u, s) {
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  return u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
}

export function react(obj, s) {
  const u = obj.userData;
  const on = lightsOn(u, s);
  u.headMat.emissiveIntensity = on ? 1.3 : 0;
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
}

// The light bar flashes, its two halves in turn, while the engine says it is on a call (obj.userData.call)
export function tick(obj, dt, t) {
  const u = obj.userData;
  const k = Math.floor((t || 0) * 6) % 2;
  u.lampA.emissiveIntensity = u.call ? (k ? 2.4 : 0.1) : 0;
  u.lampB.emissiveIntensity = u.call ? (k ? 0.1 : 2.4) : 0;
}
