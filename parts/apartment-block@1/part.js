// Part: 1980s apartment block (apartment-block@1)
// 3×2 cells. A plain concrete slab of three to five storeys: a balcony with an iron rail on every upper floor, a
// band of windows on each floor front and back, a colored stripe down each end wall (no numbers or names), a
// stair tower and a round water tank on the flat roof, and a small entrance canopy. Windows glow after dark and
// in rain or fog. Snow on the roof in winter.
export const meta = {
  name: 'apartment-block',
  version: 1,
  footprint: [3, 2],
  maxHeight: 4.8,
  budget: 1400,
  params: {
    floors: { type: 'number', min: 3, max: 5, default: 5 },
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const STRIPES = ['#c25a4a', '#4a7ab0', '#5a9a6a'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const n = Math.max(3, Math.min(5, Math.round(p.floors)));
  const stripe = mat(STRIPES[Math.max(0, Math.min(2, Math.round(p.paint)))]);
  const wall = mat('#d9d4c8'), concrete = mat('#9b968c'), rail = mat('#5d6266');
  const glow = new THREE.MeshStandardMaterial({ color: '#8fa6b2', emissive: '#ffd99a', emissiveIntensity: 0, roughness: 0.25, flatShading: true });
  const W = 2.7, D = 1.1, CZ = -0.2, FH = 0.8, B = 0.06;
  const F = CZ + D / 2, K = CZ - D / 2, R = B + n * FH;
  put(box(W + 0.06, B, D + 0.06, concrete), 0, B / 2, CZ);
  const body = put(box(W, n * FH, D, wall), 0, B + (n * FH) / 2, CZ);
  body.castShadow = true;
  body.receiveShadow = true;
  for (let f = 0; f < n; f++) {
    const y0 = B + f * FH;
    put(box(W - 0.3, 0.32, 0.02, glow), 0, y0 + 0.42, F + 0.011);
    put(box(W - 0.3, 0.28, 0.02, glow), 0, y0 + 0.44, K - 0.011);
    if (f > 0) {
      put(box(W - 0.1, 0.04, 0.22, concrete), 0, y0 + 0.02, F + 0.11);
      put(box(W - 0.1, 0.16, 0.025, rail), 0, y0 + 0.12, F + 0.21);
    }
  }
  for (const s of [-1, 1]) put(box(0.02, n * FH, 0.3, stripe), s * (W / 2 + 0.01), B + (n * FH) / 2, CZ + 0.1);
  // Entrance canopy over the door in the middle of the ground floor
  put(box(0.36, 0.5, 0.02, mat('#6b4e38')), 0, B + 0.25, F + 0.012);
  put(box(0.56, 0.04, 0.2, concrete), 0, B + 0.6, F + 0.1);
  // Roof: slab, parapet, stair tower and water tank
  put(box(W + 0.04, 0.06, D + 0.04, concrete), 0, R + 0.03, CZ);
  put(box(W, 0.1, 0.04, concrete), 0, R + 0.11, F - 0.02);
  put(box(W, 0.1, 0.04, concrete), 0, R + 0.11, K + 0.02);
  const tower = put(box(0.5, 0.36, 0.46, wall), 0.7, R + 0.06 + 0.18, CZ - 0.12);
  tower.castShadow = true;
  put(box(0.54, 0.04, 0.5, concrete), 0.7, R + 0.06 + 0.38, CZ - 0.12);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 10), mat('#3f6fa8')), -0.8, R + 0.06 + 0.13, CZ - 0.1);
  const snow = put(box(W - 0.12, 0.03, D - 0.14, mat('snow')), 0, R + 0.075, CZ);
  snow.visible = false;
  const towerSnow = put(box(0.5, 0.03, 0.46, mat('snow')), 0.7, R + 0.06 + 0.415, CZ - 0.12);
  towerSnow.visible = false;
  g.userData = { glow, snows: [snow, towerSnow], floors: n, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = dark ? 0.8 : 0;
  const snow = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snows) m.visible = snow;
}
