// Part: convenience store (convenience-store@1)
// 2×1 cells. A small white corner store open all day and night: a full glass front with shelves inside, a blank
// colored band along the top where a sign would be, and a plastic table under a parasol with two chairs out front.
// The inside glows after dark and in rain or fog. Snow on the roof and the parasol in winter. No brand, no text.
// band 0 green, 1 blue, 2 orange.
export const meta = {
  name: 'convenience-store',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.4,
  budget: 1000,
  params: {
    band: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const BANDS = ['#3fae6a', '#3f7fd0', '#ef8a3a'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const white = mat('#f2f1ec');
  const band = mat(BANDS[Math.max(0, Math.min(2, Math.round(p.band)))]);
  const glow = new THREE.MeshStandardMaterial({ color: '#d9e6ea', emissive: '#fff3d6', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  // Pavement in front
  put(box(1.96, 0.02, 0.96, mat('#c9c6bd')), 0, 0.01, 0).receiveShadow = true;
  // Store body
  const BW = 1.84, BH = 1.12, Z0 = -0.46, Z1 = 0.06;
  put(box(BW, BH, Z1 - Z0, white), 0, 0.02 + BH / 2, (Z0 + Z1) / 2).castShadow = true;
  // Glass front with a lit inside, mullions and a door
  const fz = Z1 + 0.006;
  put(box(1.6, 0.8, 0.012, glow), 0, 0.46, fz);
  for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) put(box(0.03, 0.8, 0.02, mat('#8a9096')), x, 0.46, fz + 0.004);
  put(box(1.62, 0.03, 0.02, mat('#8a9096')), 0, 0.075, fz + 0.004);
  // Shelf rows seen through the glass
  for (const y of [0.3, 0.5, 0.7]) put(box(1.5, 0.05, 0.02, mat('#b9c2c8')), 0, y, fz - 0.012);
  // Sign band and a thin roof edge
  put(box(BW + 0.02, 0.16, 0.03, band), 0, 0.98, fz + 0.01);
  put(box(BW + 0.06, 0.04, Z1 - Z0 + 0.06, white), 0, 0.02 + BH + 0.02, (Z0 + Z1) / 2);
  const roofSnow = put(box(BW, 0.04, Z1 - Z0, mat('snow')), 0, 0.02 + BH + 0.06, (Z0 + Z1) / 2);
  roofSnow.visible = false;
  // Table, two chairs and a parasol out front
  const TX = 0.55, TZ = 0.28;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 6), mat('#e8e6df')), TX, 0.16, TZ);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 12), mat('#e8e6df')), TX, 0.31, TZ);
  for (const dx of [-0.2, 0.2]) {
    put(box(0.1, 0.18, 0.1, mat('#e8e6df')), TX + dx, 0.11, TZ);
    put(box(0.1, 0.12, 0.02, mat('#e8e6df')), TX + dx, 0.26, TZ - 0.05);
  }
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.52, 6), mat('metal')), TX, 0.58, TZ);
  const shade = put(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.1, 8), band), TX, 0.88, TZ);
  shade.castShadow = true;
  const shadeSnow = put(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.05, 8), mat('snow')), TX, 0.94, TZ);
  shadeSnow.visible = false;
  g.userData = { glow, snows: [roofSnow, shadeSnow], phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = dark ? 1.1 : 0.25;
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = snowy;
}
