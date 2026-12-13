// Part: unmanned corner shop (smart-kiosk@1)
// 2×1 cells. A small glass-fronted shop with a white frame, a sliding door, shelves of colorful goods inside, a glowing
// light band above the front (no text) and a green roof with a solar panel. Open all day and night; the shop glows
// after dark and on dark rainy or foggy days. Snow on the roof in winter. People shop here.
// band 0 teal, 1 orange, 2 pink.
export const meta = {
  name: 'smart-kiosk',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.4,
  budget: 1100,
  does: ['shop'],
  params: {
    band: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const BANDS = ['#3fbfb0', '#f29a3a', '#e86fa0'];
const GOODS = ['#e5483b', '#f2b233', '#3fbf6a', '#3e6fb0', '#e86fa0', '#f1eee6'];
const W = 1.8, D = 0.8, H = 1.0;

export function build(ctx, p) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const frame = mat('#eef0ee');
  const bandCol = BANDS[Math.max(0, Math.min(2, Math.round(p.band)))];
  // Floor, back and side walls
  at(box(W, 0.06, D, mat('#c9c6bd')), 0, 0.03, 0).receiveShadow = true;
  const back = at(box(W, H, 0.06, frame), 0, 0.06 + H / 2, -D / 2 + 0.03);
  back.castShadow = true;
  for (const s of [-1, 1]) at(box(0.06, H, D, frame), s * (W / 2 - 0.03), 0.06 + H / 2, 0).castShadow = true;
  // Shelves inside with rows of goods
  const shelf = mat('#d9dbd8');
  for (const x of [-0.5, 0.5]) {
    at(box(0.6, 0.72, 0.18, shelf), x, 0.06 + 0.36, -D / 2 + 0.15);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) {
      const c = GOODS[Math.floor(rng() * GOODS.length)];
      at(box(0.08, 0.12, 0.06, mat(c)), x - 0.22 + k * 0.11, 0.18 + r * 0.22, -D / 2 + 0.25);
    }
  }
  // A small counter with a self-checkout screen
  at(box(0.3, 0.44, 0.24, frame), 0, 0.06 + 0.22, 0.05);
  at(box(0.16, 0.12, 0.02, mat('glass')), 0, 0.56, 0.05);
  // Glass front with a sliding door outline
  const glow = new THREE.MeshStandardMaterial({ color: '#7f97a8', emissive: '#fff4dc', emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.55, flatShading: true });
  at(box(W - 0.12, H - 0.16, 0.03, glow), 0, 0.06 + (H - 0.16) / 2, D / 2 - 0.03);
  at(box(0.03, H - 0.16, 0.04, frame), 0.2, 0.06 + (H - 0.16) / 2, D / 2 - 0.02);
  at(box(0.03, H - 0.16, 0.04, frame), 0.62, 0.06 + (H - 0.16) / 2, D / 2 - 0.02);
  // Light band above the front and the roof
  const bandMat = new THREE.MeshStandardMaterial({ color: bandCol, emissive: bandCol, emissiveIntensity: 0.15, roughness: 0.4, flatShading: true });
  at(box(W, 0.16, 0.08, bandMat), 0, 0.06 + H - 0.08, D / 2 - 0.02);
  const roof = at(box(W + 0.06, 0.06, D + 0.06, mat('#5f8f74')), 0, 0.06 + H + 0.03, 0);
  roof.castShadow = true;
  at(box(0.9, 0.03, 0.5, mat('#2a3a55')), -0.3, 0.06 + H + 0.075, -0.05);
  const snow = at(box(W, 0.04, D, mat('snow')), 0, 0.06 + H + 0.08, 0);
  snow.visible = false;
  g.userData = { glow, bandMat, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day';
  const gloom = u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = dark ? 0.7 : gloom ? 0.3 : 0;
  u.bandMat.emissiveIntensity = dark || gloom ? 1.2 : 0.15;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
