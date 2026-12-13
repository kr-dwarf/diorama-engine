// Part: shop (shop-basic@1)
// 2×2 cells. A small corner shop: a shop window, a door with a step, a striped awning and a blank sign board
// (no name or logo). The window glows in the evening while the shop is open. People go in to shop.
export const meta = {
  name: 'shop-basic',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2.4,
  budget: 700,
  does: ['shop'],
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
    awning: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'time', 'season', 'weather'],
};

const WALLS = ['#e9dcc6', '#cfd8d3', '#e6c9b8', '#d9d2e3'];
const AWNINGS = [['#c8463b', '#f4f2ec'], ['#4f8a5b', '#f4f2ec'], ['#3f6ea8', '#f4f2ec']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const W = 1.8, D = 1.3, H = 1.6;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const wall = mat(WALLS[Math.max(0, Math.min(3, Math.round(p.color)))]);
  const plinth = box(W + 0.04, 0.12, D + 0.04, mat('plinth'));
  plinth.position.y = 0.06;
  g.add(plinth);
  const body = box(W, H, D, wall);
  body.position.y = 0.12 + H / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const roof = box(W + 0.1, 0.12, D + 0.1, mat('#6b6f73'));
  roof.position.y = 0.12 + H + 0.06;
  g.add(roof);
  const sign = box(1.2, 0.26, 0.05, mat('#f4f2ec'));
  sign.position.set(0, 0.12 + H + 0.25, D / 2 - 0.05);
  g.add(sign);
  const glowMat = new THREE.MeshStandardMaterial({ color: '#b9d4e0', emissive: '#ffd58a', emissiveIntensity: 0, roughness: 0.2 });
  const win = box(0.8, 0.7, 0.03, glowMat);
  win.position.set(-0.4, 0.62, D / 2 + 0.01);
  g.add(win);
  const sill = box(0.86, 0.05, 0.08, mat('plinth'));
  sill.position.set(-0.4, 0.25, D / 2 + 0.03);
  g.add(sill);
  const door = box(0.36, 0.78, 0.03, mat('#5a3b26'));
  door.position.set(0.5, 0.12 + 0.39, D / 2 + 0.01);
  g.add(door);
  const step = box(0.5, 0.08, 0.16, mat('rock'));
  step.position.set(0.5, 0.04, D / 2 + 0.08);
  g.add(step);
  // Striped awning over the window and door
  const cols = AWNINGS[Math.max(0, Math.min(2, Math.round(p.awning)))];
  const n = 8;
  for (let k = 0; k < n; k++) {
    const s = box(W / n + 0.002, 0.03, 0.28, mat(cols[k % 2]));
    s.position.set(-W / 2 + (k + 0.5) * (W / n), 1.12, D / 2 + 0.12);
    s.rotation.x = 0.35;
    g.add(s);
  }
  const snow = box(W + 0.1, 0.05, D + 0.1, mat('snow'));
  snow.position.y = 0.12 + H + 0.145;
  snow.visible = false;
  g.add(snow);
  g.userData = { glowMat, snow, season: 'summer', weather: 'clear', time: 12 };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  if (Number.isFinite(s.time)) u.time = s.time;
  if (s.dayPhase) u.phase = s.dayPhase;
  const open = u.time >= 8 && u.time < 21;
  const dark = u.phase === 'dusk' || u.phase === 'night' || u.phase === 'dawn';
  u.glowMat.emissiveIntensity = open && dark ? 0.9 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
