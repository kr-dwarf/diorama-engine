// Part: car charging post (charger@1)
// 1×1 cell. A slim white charging post with a small screen and a coiled cable on a hook, under a little canopy
// topped with a solar panel, on a painted pad. A light ring around the post breathes slowly after dark and in fog.
// Snow lies on the canopy in winter. No brand, no text.
// ring 0 green, 1 cyan, 2 violet.
export const meta = {
  name: 'charger',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.3,
  budget: 600,
  params: {
    ring: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const RINGS = ['#5fe08a', '#5fd9e8', '#a98bff'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const white = mat('#eef0ee');
  const ringCol = RINGS[Math.max(0, Math.min(2, Math.round(p.ring)))];
  // A green-painted pad with a white edge
  at(box(0.9, 0.02, 0.9, mat('#5f8f74')), 0, 0.01, 0).receiveShadow = true;
  at(box(0.92, 0.015, 0.06, white), 0, 0.012, 0.43);
  // The post with its screen, socket and light ring
  const post = at(box(0.2, 0.78, 0.16, white), 0, 0.41, -0.2);
  post.castShadow = true;
  at(box(0.14, 0.12, 0.01, mat('glass')), 0, 0.62, -0.115);
  at(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8).rotateX(Math.PI / 2), mat('#2b2f33')), 0, 0.42, -0.11);
  const ringMat = new THREE.MeshStandardMaterial({ color: ringCol, emissive: ringCol, emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  at(box(0.22, 0.03, 0.18, ringMat), 0, 0.76, -0.2);
  // Cable coiled on a hook at the side
  at(box(0.04, 0.03, 0.06, mat('#2b2f33')), 0.12, 0.5, -0.2);
  at(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 12).rotateY(Math.PI / 2), mat('#2b2f33')), 0.14, 0.44, -0.2);
  // Canopy on two legs with a solar panel on top
  for (const x of [-0.34, 0.34]) at(box(0.04, 1.04, 0.04, mat('metal')), x, 0.52, -0.34);
  const canopy = at(box(0.8, 0.04, 0.62, white), 0, 1.06, -0.1);
  canopy.castShadow = true;
  at(box(0.72, 0.03, 0.54, mat('#2a3a55')), 0, 1.095, -0.1);
  const snow = at(box(0.78, 0.04, 0.6, mat('snow')), 0, 1.13, -0.1);
  snow.visible = false;
  g.userData = { ringMat, snow, on: false, t: 0, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.on = u.phase !== 'day' || u.weather === 'fog' || u.weather === 'rain';
  u.ringMat.emissiveIntensity = u.on ? 1 : 0.25;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  if (u.on) u.ringMat.emissiveIntensity = 0.6 + 0.5 * Math.sin(u.t * 1.6);
}
