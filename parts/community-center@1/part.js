// Part: community centre (community-center@1)
// 2×2 cells. A two-floor neighbourhood community centre with a pitched roof, a glass corner lobby, a row of windows
// on each floor, a ramp up to the door, bike racks and a notice board. No name or lettering. The windows glow at dusk
// and night; snow lies on the roof in winter. wall 0 cream, 1 sage, 2 brick.
export const meta = {
  name: 'community-center',
  version: 1,
  footprint: [2, 2],
  maxHeight: 3.4,
  budget: 1000,
  sizeAs: 'building',
  floors: 2,
  params: {
    wall: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const WALL = ['#ece2cc', '#b9c7a8', '#b0644a'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wall = mat(WALL[Math.round(p.wall)]), roof = mat('roofBlue'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  const W = 1.7, D = 1.3, H = 2.4, z0 = -0.25;
  put(box(W, H, D, wall), 0, H / 2, z0);
  // Pitched roof: two slopes and two gables
  const RISE = 0.6, half = D / 2 + 0.06, slope = Math.hypot(half, RISE), ang = Math.atan2(RISE, half);
  const slopes = [];
  for (const s of [-1, 1]) {
    const r = put(box(W + 0.1, 0.05, slope, roof), 0, H + RISE / 2, z0 + s * half / 2);
    r.rotation.x = s * ang;
    slopes.push(r);
  }
  const gable = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, RISE - 0.03)]);
  for (const s of [-1, 1]) put(new THREE.Mesh(new THREE.ShapeGeometry(gable), wall), s * W / 2, H, z0).rotation.y = s * Math.PI / 2;
  // Windows on two floors, front and back
  const panes = [];
  for (const sz of [-1, 1]) for (const y of [0.6, 1.8]) for (const x of [-0.55, -0.1, 0.35]) panes.push(put(box(0.3, 0.42, 0.02, mat('glass')), x, y, z0 + sz * (D / 2 + 0.01)));
  // Glass lobby at the front corner with the door, and a ramp
  panes.push(put(box(0.36, 0.9, 0.36, mat('glass')), 0.62, 0.45, z0 + D / 2 + 0.17));
  put(box(0.4, 0.05, 0.4, dark), 0.62, 0.92, z0 + D / 2 + 0.17);
  const ramp = put(box(0.3, 0.04, 0.38, mat('#c9c4ba')), 0.62, 0.05, 0.74);
  ramp.rotation.x = 0.15;
  // Bike rack and notice board
  for (let i = 0; i < 3; i++) put(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 8, Math.PI), dark), -0.7 + i * 0.14, 0, 0.72).castShadow = true;
  put(box(0.04, 0.4, 0.04, dark), -0.1, 0.2, 0.82);
  put(box(0.3, 0.2, 0.03, mat('#d9a43a')), -0.1, 0.38, 0.84);
  const snow = [];
  for (const s of [-1, 1]) {
    const sn = put(box(W + 0.06, 0.02, slope - 0.06, mat('snow')), 0, H + RISE / 2 + 0.03, z0 + s * half / 2);
    sn.rotation.x = s * ang;
    sn.castShadow = false;
    sn.visible = false;
    snow.push(sn);
  }
  g.userData = { panes, snow, glass: mat('glass'), lit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.5 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) for (const w of u.panes) w.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.lit : u.glass;
  if (s.season !== undefined || s.weather !== undefined) for (const sn of u.snow) sn.visible = s.season === 'winter' || s.weather === 'snow';
}
