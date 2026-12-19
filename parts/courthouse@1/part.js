// Part: courthouse (courthouse@1)
// 3×2 cells. A two-floor stone courthouse with a wide flight of steps, six tall columns holding a triangular
// pediment over the front, tall windows on both floors and a shallow dome in the middle of the roof. No name,
// lettering or seal. The windows glow at dusk and night; snow lies on the roof in winter. stone 0 pale, 1 sand.
export const meta = {
  name: 'courthouse',
  version: 1,
  footprint: [3, 2],
  maxHeight: 3.6,
  budget: 1400,
  sizeAs: 'building',
  floors: 2,
  params: {
    stone: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const STONE = ['#e9e4da', '#dccaa4'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const stone = mat(STONE[Math.round(p.stone)]), roof = mat('#8f9aa3'), trim = mat('#f4f1ea');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  const W = 2.7, D = 1.3, H = 2.4, z0 = -0.25;
  put(box(W + 0.1, 0.12, D + 0.4, trim), 0, 0.06, z0 + 0.25); // plinth
  put(box(W, H, D, stone), 0, 0.12 + H / 2, z0);
  put(box(W + 0.06, 0.1, D + 0.06, trim), 0, 0.12 + H + 0.05, z0); // cornice
  // Steps up to the portico
  for (let i = 0; i < 3; i++) put(box(1.7 - i * 0.1, 0.06, 0.22 - i * 0.05, trim), 0, 0.03 + i * 0.06, 0.82 - i * 0.05);
  // Portico: six columns and a pediment
  for (let i = 0; i < 6; i++) put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, H - 0.1, 8), trim), -0.75 + i * 0.3, 0.12 + (H - 0.1) / 2, z0 + D / 2 + 0.25).castShadow = true;
  put(box(1.8, 0.12, 0.36, trim), 0, 0.12 + H, z0 + D / 2 + 0.17);
  const ped = new THREE.Shape([new THREE.Vector2(-0.95, 0), new THREE.Vector2(0.95, 0), new THREE.Vector2(0, 0.42)]);
  const pg = put(new THREE.Mesh(new THREE.ExtrudeGeometry(ped, { depth: 0.36, bevelEnabled: false }), trim), 0, 0.18 + H, z0 + D / 2 - 0.01);
  pg.castShadow = true;
  // Tall windows on two floors along the front and back
  const panes = [];
  for (const sz of [-1, 1]) for (const y of [0.7, 1.75]) for (let i = 0; i < 8; i++) {
    const x = -1.19 + i * 0.34;
    if (sz > 0 && Math.abs(x) < 0.9) continue;
    panes.push(put(box(0.16, 0.55, 0.02, mat('glass')), x, y, z0 + sz * (D / 2 + 0.01)));
  }
  for (let i = 0; i < 3; i++) panes.push(put(box(0.2, 0.6, 0.02, mat('glass')), -0.45 + i * 0.45, 1.0, z0 + D / 2 + 0.01));
  put(box(0.36, 0.8, 0.03, mat('door')), 0, 0.52, z0 + D / 2 + 0.02);
  // Shallow dome on a drum
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 14), stone), 0, 0.22 + H + 0.1, z0).castShadow = true;
  put(new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), roof), 0, 0.42 + H, z0).castShadow = true;
  const snow = put(box(W - 0.1, 0.03, D - 0.1, mat('snow')), 0, 0.12 + H + 0.11, z0);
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
