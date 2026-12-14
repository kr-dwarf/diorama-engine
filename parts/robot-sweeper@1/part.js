// Part: street sweeping robot (robot-sweeper@1)
// 1×1 cell. A small round white robot with two spinning side brushes and a light strip for eyes, which goes round
// and round its patch of pavement and parks on its little charging pad in rain and snow. The eyes glow after dark.
// A cap of snow sits on it in winter. No signs or text.
export const meta = {
  name: 'robot-sweeper',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.4,
  budget: 500,
  params: {},
  listens: ['dayPhase', 'season', 'weather'],
};

const R = 0.17; // robot radius
const DOCK = { x: 0, z: -0.28 };
const LOOP = { x: 0, z: 0.06, r: 0.2 };

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  const white = mat('#eef0ee');
  const eyes = new THREE.MeshStandardMaterial({ color: '#5fd9e8', emissive: '#5fd9e8', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  // Charging pad at the back
  put(box(0.44, 0.02, 0.2, mat('#5f8f74')), DOCK.x, 0.01, -0.39).receiveShadow = true;
  put(box(0.3, 0.1, 0.04, white), DOCK.x, 0.07, -0.47);
  // The robot
  const bot = put(new THREE.Group(), DOCK.x, 0, DOCK.z);
  put(new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.12, 14), white), 0, 0.08, 0, bot).castShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.75, R, 0.06, 14), white), 0, 0.17, 0, bot);
  put(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.7, R * 0.7, 0.015, 14), mat('#3a4048')), 0, 0.2075, 0, bot);
  put(box(0.16, 0.03, 0.02, eyes), 0, 0.12, R - 0.005, bot);
  put(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.98, R * 0.98, 0.02, 14), mat('#2b2f33')), 0, 0.02, 0, bot);
  const brushes = [];
  for (const x of [-0.11, 0.11]) {
    const b = put(new THREE.Group(), x, 0.015, 0.1, bot);
    for (let i = 0; i < 3; i++) {
      const bristle = box(0.012, 0.008, 0.1, mat('#6b7177'));
      bristle.rotation.y = (i * Math.PI) / 3;
      put(bristle, 0, 0, 0, b);
    }
    brushes.push(b);
  }
  const snow = put(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.68, R * 0.72, 0.03, 12), mat('snow')), 0, 0.23, 0, bot);
  snow.visible = false;
  g.userData = { bot, brushes, eyes, snow, a: 0, mode: 'dock', phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.mode = u.weather === 'rain' || u.weather === 'snow' ? 'dock' : 'loop';
  u.eyes.emissiveIntensity = u.phase !== 'day' || u.weather === 'fog' ? 1.4 : 0.3;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  const bot = u.bot;
  let tx, tz;
  if (u.mode === 'loop') {
    u.a += dt * 0.6;
    tx = LOOP.x + Math.cos(u.a) * LOOP.r;
    tz = LOOP.z + Math.sin(u.a) * LOOP.r;
  } else {
    tx = DOCK.x;
    tz = DOCK.z;
  }
  const dx = tx - bot.position.x, dz = tz - bot.position.z;
  const d = Math.hypot(dx, dz);
  const step = Math.min(d, dt * 0.25);
  if (d > 1e-4) {
    bot.position.x += (dx / d) * step;
    bot.position.z += (dz / d) * step;
    bot.rotation.y = Math.atan2(dx, dz);
  }
  const moving = d > 0.01;
  for (const b of u.brushes) b.rotation.y += moving ? dt * 14 : 0;
}
