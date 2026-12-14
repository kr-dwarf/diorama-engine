// Part: filling station (gas-station@1)
// 2×2 cells. A small filling station: a flat canopy on four posts over two pump islands, a little shop with a
// window at the back and a blank colored sign on a pole. The canopy's underside lights after dark and in rain or
// fog. Snow on the canopy and the shop roof in winter. No brand, no prices, no text.
// accent 0 red, 1 green, 2 blue.
export const meta = {
  name: 'gas-station',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.7,
  budget: 1200,
  params: {
    accent: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ACCENTS = ['#d8433a', '#3fa564', '#3f73c8'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const white = mat('#f2f1ec');
  const accent = mat(ACCENTS[Math.max(0, Math.min(2, Math.round(p.accent)))]);
  const glow = new THREE.MeshStandardMaterial({ color: '#e8eef0', emissive: '#f4f8ff', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const snows = [];
  // Concrete forecourt
  put(box(1.96, 0.03, 1.96, mat('#bdbab2')), 0, 0.015, 0).receiveShadow = true;
  // Shop at the back
  put(box(1.1, 0.62, 0.5, white), -0.3, 0.34, -0.7).castShadow = true;
  put(box(0.6, 0.3, 0.012, mat('glass')), -0.45, 0.38, -0.444);
  put(box(0.18, 0.44, 0.012, mat('door')), 0.05, 0.25, -0.444);
  put(box(1.14, 0.08, 0.012, accent), -0.3, 0.6, -0.442);
  put(box(1.16, 0.04, 0.56, white), -0.3, 0.67, -0.7);
  snows.push(put(box(1.1, 0.03, 0.5, mat('snow')), -0.3, 0.705, -0.7));
  // Canopy on four posts
  const CY = 1.2;
  for (const x of [-0.6, 0.6]) for (const z of [-0.2, 0.6]) put(box(0.06, CY, 0.06, white), x, 0.03 + CY / 2, z);
  put(box(1.5, 0.12, 1.1, white), 0, 0.03 + CY + 0.06, 0.2).castShadow = true;
  put(box(1.52, 0.06, 1.12, accent), 0, 0.03 + CY + 0.03, 0.2);
  put(box(1.3, 0.01, 0.9, glow), 0, 0.03 + CY - 0.005, 0.2);
  snows.push(put(box(1.46, 0.04, 1.06, mat('snow')), 0, 0.03 + CY + 0.14, 0.2));
  // Two pump islands with a pump each
  for (const x of [-0.35, 0.35]) {
    put(box(0.18, 0.06, 0.6, mat('#d9d6cd')), x, 0.06, 0.2);
    put(box(0.14, 0.4, 0.2, white), x, 0.29, 0.2);
    put(box(0.15, 0.08, 0.21, accent), x, 0.45, 0.2);
    put(box(0.1, 0.06, 0.012, mat('glass')), x, 0.36, 0.306);
    put(box(0.02, 0.16, 0.02, mat('#2b2f33')), x + 0.08, 0.24, 0.26);
  }
  // A blank sign on a pole at the front corner
  put(box(0.05, 1.1, 0.05, mat('metal')), 0.86, 0.58, 0.86);
  put(box(0.24, 0.34, 0.06, accent), 0.86, 1.3, 0.86);
  put(box(0.18, 0.26, 0.065, white), 0.86, 1.3, 0.86);
  g.userData = { glow, snows, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = dark ? 1.4 : 0;
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = snowy;
}
