// Part: seaside hut (beach-hut@1)
// 1×1 cell. A small painted wooden house raised on short stilts, with a gable roof, a door with three steps, a round
// window that glows at night and a little porch rail. Snow lies on the roof in winter. People live here.
// color 0 sea blue, 1 sun yellow, 2 mint, 3 coral.
export const meta = {
  name: 'beach-hut',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.3,
  budget: 700,
  does: ['home'],
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const COLORS = ['#5a8fbf', '#e8c35a', '#8ccbb3', '#e2836c'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const paint = mat(COLORS[Math.max(0, Math.min(3, Math.round(p.color)))]);
  const trim = mat('#f2efe6'), wood = mat('#8c6a4a');
  const FLOOR = 0.18, W = 0.66, D = 0.6, H = 0.6;
  // Stilts and a plank floor
  for (const x of [-0.28, 0.28]) for (const z of [-0.24, 0.24]) at(box(0.06, FLOOR, 0.06, wood), x, FLOOR / 2, z - 0.06);
  at(box(0.76, 0.04, 0.84, wood), 0, FLOOR + 0.02, 0.02);
  // Walls with white corner boards
  const walls = at(box(W, H, D, paint), 0, FLOOR + 0.04 + H / 2, -0.06);
  walls.castShadow = true;
  walls.receiveShadow = true;
  for (const x of [-W / 2, W / 2]) for (const z of [-0.06 - D / 2, -0.06 + D / 2]) at(box(0.04, H, 0.04, trim), x, FLOOR + 0.04 + H / 2, z);
  // Door and steps at the front (+z)
  at(box(0.18, 0.4, 0.03, trim), -0.14, FLOOR + 0.04 + 0.2, -0.06 + D / 2 + 0.01);
  at(box(0.14, 0.36, 0.03, mat('door')), -0.14, FLOOR + 0.04 + 0.18, -0.06 + D / 2 + 0.02);
  for (let i = 0; i < 3; i++) at(box(0.2, 0.05, 0.08, wood), -0.14, 0.025 + i * 0.06, 0.46 - i * 0.03);
  // Round window that glows after dark
  const glowMat = new THREE.MeshStandardMaterial({ color: '#3b4a5c', emissive: '#ffd27a', emissiveIntensity: 0, roughness: 0.5, flatShading: true });
  const win = at(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12).rotateX(Math.PI / 2), glowMat), 0.14, FLOOR + 0.04 + 0.36, -0.06 + D / 2 + 0.01);
  win.castShadow = false;
  at(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.015, 4, 12), trim), 0.14, FLOOR + 0.04 + 0.36, -0.06 + D / 2 + 0.025);
  // Porch rail on the right of the steps
  for (const x of [0.06, 0.34]) at(box(0.03, 0.16, 0.03, trim), x, FLOOR + 0.04 + 0.08, 0.42);
  at(box(0.31, 0.03, 0.03, trim), 0.2, FLOOR + 0.04 + 0.16, 0.42);
  // Gable roof: two slopes meeting at a ridge along x
  const top = FLOOR + 0.04 + H;
  const rise = 0.3, half = D / 2 + 0.08, slope = Math.hypot(half, rise), ang = Math.atan2(rise, half);
  const roofMat = mat('#f2efe6');
  const snow = [];
  for (const s of [-1, 1]) {
    const r = at(box(W + 0.14, 0.04, slope, roofMat), 0, top + rise / 2, -0.06 + s * half / 2);
    r.rotation.x = s * ang;
    r.castShadow = true;
    const sn = at(box(W + 0.1, 0.03, slope - 0.04, mat('snow')), 0, top + rise / 2 + 0.03, -0.06 + s * half / 2);
    sn.rotation.x = s * ang;
    sn.visible = false;
    snow.push(sn);
  }
  // Gable ends filled in the wall color
  const tri = new THREE.Shape();
  tri.moveTo(-D / 2, 0);
  tri.lineTo(D / 2, 0);
  tri.lineTo(0, rise);
  tri.lineTo(-D / 2, 0);
  for (const s of [-1, 1]) {
    const gab = new THREE.Mesh(new THREE.ShapeGeometry(tri).rotateY(Math.PI / 2), paint);
    at(gab, s * (W / 2 - 0.001), top, -0.06);
  }
  g.userData = { glowMat, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.glowMat.emissiveIntensity = u.phase === 'night' || u.phase === 'dusk' || u.weather === 'fog' ? 0.9 : 0;
  const on = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snow) m.visible = on;
}
