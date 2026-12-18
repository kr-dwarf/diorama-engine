// Part: field tent (field-tent@1)
// 2×2 cells. A large square field tent of olive canvas: low straight walls, a pitched roof on a ridge pole with its
// guy ropes pegged out at the corners, the front flap rolled up and tied, and a dark inside with two folding cots.
// No marking, number or lettering. The canvas ripples a little in wind and rain. The inside glows from a lamp
// after dark. Snow lies on the roof in winter. tone 0 olive, 1 sand, 2 grey-green.
export const meta = {
  name: 'field-tent',
  version: 1,
  footprint: [2, 2],
  maxHeight: 0.9,
  budget: 900,
  params: {
    tone: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const TONES = ['#6b7448', '#b8a678', '#7a8574'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const canvas = mat(TONES[Math.max(0, Math.min(2, Math.round(p.tone || 0)))]);
  const dark = mat('#2b2d27'), pole = mat('#6b5a40'), rope = mat('#d8d0b8'), cot = mat('#5b5f52');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const glow = new THREE.MeshStandardMaterial({ color: '#2b2d27', emissive: '#ffcf80', emissiveIntensity: 0, roughness: 0.6, flatShading: true });
  const W = 1.5, D = 1.4, WALL = 0.3, RISE = 0.45;
  const body = put(new THREE.Group(), 0, 0, 0);
  // Back and side walls, and the front wall with the open door
  put(box(W, WALL, 0.02, canvas), 0, WALL / 2, -D / 2, body).castShadow = true;
  for (const sx of [-1, 1]) put(box(0.02, WALL, D, canvas), sx * W / 2, WALL / 2, 0, body).castShadow = true;
  for (const sx of [-1, 1]) put(box(0.5, WALL, 0.02, canvas), sx * 0.5, WALL / 2, D / 2, body);
  put(box(0.5, 0.06, 0.06, canvas), 0, WALL - 0.03, D / 2 + 0.01, body); // the rolled-up flap
  put(box(0.6, WALL - 0.02, 0.01, glow), 0, (WALL - 0.02) / 2, -D / 2 + 0.02, body); // the dark inside, lit at night
  // Roof: two slopes from the walls to the ridge
  const half = W / 2 + 0.06, slope = Math.hypot(half, RISE), ang = Math.atan2(RISE, half);
  for (const s of [-1, 1]) {
    const r = put(box(slope, 0.02, D + 0.08, canvas), s * half / 2, WALL + RISE / 2, 0, body);
    r.rotation.z = -s * ang;
    r.castShadow = true;
  }
  for (const s of [-1, 1]) {
    const gable = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, RISE - 0.02)]);
    put(new THREE.Mesh(new THREE.ShapeGeometry(gable), canvas), 0, WALL, s * (D / 2 + 0.001), body).rotation.y = s > 0 ? 0 : Math.PI;
  }
  // Poles at the ends of the ridge, guy ropes to pegs at the corners
  for (const s of [-1, 1]) put(box(0.03, WALL + RISE, 0.03, pole), 0, (WALL + RISE) / 2, s * (D / 2 + 0.03));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x0 = sx * W / 2, z0 = sz * D / 2, x1 = sx * 0.92, z1 = sz * 0.92;
    const len = Math.hypot(x1 - x0, WALL, z1 - z0);
    const r = put(box(0.008, len, 0.008, rope), (x0 + x1) / 2, WALL / 2, (z0 + z1) / 2);
    r.lookAt(x1, 0, z1);
    r.rotateX(Math.PI / 2);
    put(box(0.03, 0.04, 0.03, pole), x1, 0.02, z1);
  }
  // Two folding cots inside, seen through the door
  for (const sx of [-1, 1]) put(box(0.3, 0.06, 0.7, cot), sx * 0.45, 0.03, -0.15, body);
  const snow = new THREE.Group();
  for (const s of [-1, 1]) {
    const r = box(slope - 0.06, 0.02, D + 0.04, mat('#f4f6f8'));
    r.position.set(s * half / 2, WALL + RISE / 2 + 0.02, 0);
    r.rotation.z = -s * ang;
    snow.add(r);
  }
  snow.visible = false;
  body.add(snow);
  g.userData = { body, glow, snow, t: 0, wind: 0, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.glow.emissiveIntensity = u.phase === 'night' || u.phase === 'dusk' ? 0.9 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
  u.wind = u.weather === 'rain' || u.weather === 'snow' ? 1 : 0.3;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.body.scale.y = 1 + Math.sin(u.t * 2.3) * 0.006 * u.wind;
}
