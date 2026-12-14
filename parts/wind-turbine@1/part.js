// Part: small wind turbine (wind-turbine@1)
// 1×1 cell. A slim white mast on a round footing with a small nacelle and three blades that turn all the time,
// faster in rain and snow, slower in fog. A small red light on top blinks after dark. Snow on the nacelle in winter.
// No signs or text.
export const meta = {
  name: 'wind-turbine',
  version: 1,
  footprint: [1, 1],
  maxHeight: 2.6,
  budget: 500,
  params: {},
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  const white = mat('#eef0ee');
  const light = new THREE.MeshStandardMaterial({ color: '#7a2a24', emissive: '#ff3b2f', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  // Footing and mast
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 10), mat('#c9ccc8')), 0, 0.04, 0).receiveShadow = true;
  const MAST = 1.9;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, MAST, 8), white), 0, 0.08 + MAST / 2, 0).castShadow = true;
  // Nacelle with a tail
  const top = 0.08 + MAST;
  put(box(0.12, 0.12, 0.3, white), 0, top + 0.06, -0.03);
  put(box(0.02, 0.1, 0.12, white), 0, top + 0.08, -0.22);
  const snow = put(box(0.12, 0.03, 0.28, mat('snow')), 0, top + 0.135, -0.03);
  snow.visible = false;
  put(box(0.04, 0.04, 0.04, light), 0, top + 0.14, -0.12);
  // Rotor: hub and three blades in the x-y plane, facing +z
  const rotor = put(new THREE.Group(), 0, top + 0.06, 0.15);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 8).rotateX(Math.PI / 2), white), 0, 0, 0, rotor);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * 2 * Math.PI) / 3;
    rotor.add(arm);
    put(box(0.06, 0.38, 0.015, white), 0, 0.22, 0, arm);
  }
  g.userData = { rotor, light, snow, t: 0, phase: 'day', season: 'summer', weather: 'clear', speed: 3 };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.speed = u.weather === 'rain' || u.weather === 'snow' ? 6 : u.weather === 'fog' ? 1.2 : 3;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
  if (u.phase === 'day') u.light.emissiveIntensity = 0;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.rotor.rotation.z -= dt * u.speed;
  if (u.phase !== 'day') u.light.emissiveIntensity = u.t % 1.6 < 0.3 ? 1.6 : 0;
}
