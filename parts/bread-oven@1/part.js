// Part: village bread oven (bread-oven@1)
// 1×1 cells. A domed clay oven on a stone base under a small shingle roof on four posts, with a stack of firewood and
// a long baker's peel leaning on it. The fire glows in its mouth in the early morning, from four to ten, while the
// bread bakes, and the embers stay faintly red the rest of the day. Snow on the roof in winter.
export const meta = {
  name: 'bread-oven',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.9,
  budget: 700,
  params: {},
  listens: ['time', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const stone = mat('#8f8a80'), clay = mat('#b87a52'), wood = mat('#6b4a2e');
  put(box(0.96, 0.02, 0.96, mat('soil')), 0, 0.01, 0).receiveShadow = true;
  // Stone base and the clay dome
  put(box(0.56, 0.24, 0.56, stone), -0.04, 0.14, -0.06).castShadow = true;
  const dome = put(new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), clay), -0.04, 0.26, -0.06);
  dome.castShadow = true;
  // Mouth with the fire inside, and a short flue
  const fire = new THREE.MeshStandardMaterial({ color: '#5a1e0a', emissive: '#ff7a24', emissiveIntensity: 0.2, roughness: 0.9, flatShading: true });
  put(box(0.14, 0.1, 0.06, mat('#2a2220')), -0.04, 0.31, 0.17);
  put(box(0.1, 0.06, 0.02, fire), -0.04, 0.3, 0.2);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.14, 6), clay), -0.04, 0.53, -0.14);
  // Four posts and a shingle roof
  for (const x of [-0.4, 0.32]) for (const z of [-0.4, 0.32]) put(box(0.05, 0.66, 0.05, wood), x, 0.35, z);
  const roof = put(box(0.92, 0.04, 0.92, mat('#7a5a3e')), -0.04, 0.7, -0.04);
  roof.rotation.x = 0.1;
  roof.castShadow = true;
  const snow = put(box(0.86, 0.03, 0.86, mat('snow')), -0.04, 0.735, -0.04);
  snow.rotation.x = 0.1;
  snow.visible = false;
  // Firewood stack and the peel
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) {
    const log = put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 6), wood), 0.36, 0.05 + i * 0.055, 0.1 + j * 0.065 + i * 0.03);
    log.rotation.x = Math.PI / 2;
  }
  const peel = put(box(0.025, 0.5, 0.025, wood), 0.22, 0.27, 0.3);
  peel.rotation.x = -0.35;
  put(box(0.12, 0.1, 0.015, wood), 0.22, 0.05, 0.39);
  g.userData = { fire, snow, t: 0, baking: false, time: 12, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (Number.isFinite(s.time)) u.time = s.time;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.baking = u.time >= 4 && u.time < 10;
  u.fire.emissiveIntensity = u.baking ? 1.5 : 0.2;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  if (!u.baking) return;
  u.t += dt;
  u.fire.emissiveIntensity = 1.5 * (0.8 + 0.2 * Math.sin(u.t * 8) * Math.sin(u.t * 3.1));
}
