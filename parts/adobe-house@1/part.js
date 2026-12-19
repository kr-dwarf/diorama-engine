// Part: adobe house (adobe-house@1)
// 2×2 cells. A one-floor house of sun-dried earth with rounded corners and thick walls, a flat roof with wooden beam
// ends sticking out under the parapet, small deep-set windows with blue frames, a wooden door, a ladder up to the
// roof and strings of dried red peppers by the door. Inspired by desert towns in general, not one real place. The
// windows glow at dusk and night; a thin layer of snow lies on the roof in winter. earth 0 tan, 1 ochre, 2 rose.
export const meta = {
  name: 'adobe-house',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.6,
  budget: 900,
  sizeAs: 'building',
  floors: 1,
  params: {
    earth: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const EARTH = ['#d4b48a', '#d39a5a', '#d49a8a'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const earth = mat(EARTH[Math.round(p.earth)]), wood = mat('#6b4a36'), blue = mat('#3f7ab0');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  const W = 1.5, D = 1.3, H = 1.2, z0 = -0.2;
  put(box(W, H, D, earth), 0, H / 2, z0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, H + 0.06, 6), earth), sx * W / 2, (H + 0.06) / 2, z0 + sz * D / 2).castShadow = true;
  put(box(W + 0.04, 0.1, D + 0.04, earth), 0, H + 0.05, z0); // parapet band
  for (let i = 0; i < 5; i++) put(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 5).rotateX(Math.PI / 2), wood), -0.55 + i * 0.275, H - 0.12, z0 + D / 2 + 0.05);
  const panes = [];
  for (const [x, z, sx] of [[-0.4, D / 2, 0], [0.45, D / 2, 0], [0, -D / 2, 0]]) {
    put(box(0.26, 0.26, 0.03, blue), x, 0.7, z0 + z + (z > 0 ? 0.005 : -0.005));
    panes.push(put(box(0.18, 0.18, 0.035, mat('glass')), x, 0.7, z0 + z + (z > 0 ? 0.006 : -0.006)));
  }
  put(box(0.3, 0.6, 0.03, wood), 0.05, 0.3, z0 + D / 2 + 0.01);
  // Ladder up to the roof on the right side
  for (const dz of [-0.1, 0.1]) put(box(0.025, 1.35, 0.025, wood), W / 2 + 0.12, 0.66, z0 + 0.2 + dz).rotation.z = 0.12;
  for (let i = 0; i < 5; i++) put(box(0.02, 0.02, 0.22, wood), W / 2 + 0.16 - i * 0.03, 0.2 + i * 0.24, z0 + 0.2);
  // Dried peppers by the door
  for (const x of [-0.18, 0.28]) for (let i = 0; i < 4; i++) put(new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 5), mat('#c8352c')), x, 0.65 - i * 0.07, z0 + D / 2 + 0.04);
  const snow = put(box(W - 0.06, 0.02, D - 0.06, mat('snow')), 0, H + 0.01, z0);
  snow.castShadow = false;
  snow.visible = false;
  g.userData = { panes, snow, glass: mat('glass'), lit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.5 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) for (const w of u.panes) w.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.lit : u.glass;
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}
