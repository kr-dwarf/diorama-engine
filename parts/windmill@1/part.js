// Part: village windmill (windmill@1)
// 3×2 cells (the sails need the width). A tapering tower of white plaster on a stone base, a wooden cap and four lattice sails on the front.
// The sails turn: slowly in fog, faster on cloudy days and in rain or snow. Snow lies on the cap in winter, and a
// small window glows at night.
export const meta = {
  name: 'windmill',
  version: 1,
  footprint: [3, 2],
  maxHeight: 4.4,
  budget: 1600,
  params: {
    sails: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const SAILS = ['#e8e1d0', '#b8473a'];
const SPEEDS = { clear: 0.7, cloudy: 1.0, rain: 1.4, snow: 1.3, fog: 0.3 };

export function build(ctx, p) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const wood = mat('#6e5038');
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.76, 0.4, 10), mat('#8f8a80'));
  base.position.y = 0.2;
  base.receiveShadow = true;
  g.add(base);
  const H = 2.3;
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.64, H, 10), mat('#ece5d4'));
  tower.position.y = 0.4 + H / 2;
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);
  const door = box(0.3, 0.5, 0.06, mat('door'));
  door.position.set(0, 0.4 + 0.25, 0.64);
  g.add(door);
  const glowMat = new THREE.MeshStandardMaterial({ color: '#3b3a36', emissive: '#ffcf7a', emissiveIntensity: 0, roughness: 0.5, flatShading: true });
  const win = box(0.16, 0.2, 0.05, glowMat);
  win.position.set(0, 0.4 + 1.5, 0.5);
  g.add(win);
  const topY = 0.4 + H;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.7, 10), wood);
  cap.position.y = topY + 0.35;
  cap.castShadow = true;
  g.add(cap);
  const snow = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.48, 10), mat('snow'));
  snow.position.y = topY + 0.47;
  snow.visible = false;
  g.add(snow);
  // The hub and four sails on the front, turning around z
  const axle = box(0.08, 0.08, 0.36, wood);
  axle.position.set(0, topY + 0.1, 0.5);
  g.add(axle);
  const hub = new THREE.Group();
  hub.position.set(0, topY + 0.1, 0.7);
  const cloth = mat(SAILS[Math.max(0, Math.min(1, Math.round(p.sails)))]);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = box(0.05, 1.4, 0.04, wood);
    spar.position.y = 0.7;
    arm.add(spar);
    const sail = box(0.28, 1.1, 0.02, cloth);
    sail.position.set(0.17, 0.83, -0.01);
    arm.add(sail);
    hub.add(arm);
  }
  const boss = box(0.14, 0.14, 0.08, wood);
  hub.add(boss);
  hub.rotation.z = rng() * Math.PI;
  g.add(hub);
  g.userData = { hub, glowMat, snow, speed: SPEEDS.clear, phase: 'day', season: 'summer', weather: 'clear', start: hub.rotation.z };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.speed = SPEEDS[u.weather] ?? SPEEDS.clear;
  u.glowMat.emissiveIntensity = u.phase === 'night' || u.phase === 'dusk' ? 0.85 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.hub.rotation.z -= u.speed * dt;
}
