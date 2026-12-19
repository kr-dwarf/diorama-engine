// Part: shop, second version (shop-basic@2)
// 2×2 cells. The corner shop of @1 (a shop window, a door with a step, a striped awning, a blank sign board, no name
// or logo; the window glows in the evening while the shop is open) with a shop inside (0.85). When the page shows the
// insides, the flat roof and the sign lift away: shelves of goods along the back and the left wall, a counter with a
// till by the door. The shopkeeper stands behind the counter and shoppers at the shelves (meta.rooms).
// @1 stays as it was, so old scenes look the same.
export const meta = {
  name: 'shop-basic',
  version: 2,
  footprint: [2, 2],
  maxHeight: 2.4,
  budget: 1200,
  sizeAs: 'building',
  does: ['shop'],
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
    awning: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'time', 'season', 'weather', 'inside'],
  rooms: [
    { x: 0.62, y: 0.16, z: 0.02, pose: 'stand', face: -Math.PI / 2 },
    { x: -0.1, y: 0.16, z: -0.28, pose: 'stand', face: Math.PI },
    { x: -0.5, y: 0.16, z: 0.05, pose: 'stand', face: -Math.PI / 2 },
  ],
};

const WALLS = ['#e9dcc6', '#cfd8d3', '#e6c9b8', '#d9d2e3'];
const AWNINGS = [['#c8463b', '#f4f2ec'], ['#4f8a5b', '#f4f2ec'], ['#3f6ea8', '#f4f2ec']];
const GOODS = ['#c8463b', '#e2b23c', '#4f8a5b', '#3f6ea8', '#e07b39', '#f4f2ec'];
const W = 1.8, D = 1.3, H = 1.3, T = 0.06, BASE = 0.12, SLAB = 0.04;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const hide = [];
  const box = (w, h, d, m, x, y, z, o = {}) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = !!o.shadow;
    b.receiveShadow = true;
    g.add(b);
    if (o.roof) hide.push(b);
    return b;
  };
  const wall = mat(WALLS[Math.max(0, Math.min(3, Math.round(p.color)))]);
  box(W + 0.04, BASE, D + 0.04, mat('plinth'), 0, BASE / 2, 0, { shadow: true });
  box(W - T * 2, SLAB, D - T * 2, mat('#d8d2c4'), 0, BASE + SLAB / 2, 0);
  // Four walls; the shop window and the door are on the front one
  box(W, H, T, wall, 0, BASE + H / 2, D / 2 - T / 2, { shadow: true });
  box(W, H, T, wall, 0, BASE + H / 2, -D / 2 + T / 2, { shadow: true });
  for (const sx of [-1, 1]) box(T, H, D - T * 2, wall, sx * (W / 2 - T / 2), BASE + H / 2, 0, { shadow: true });
  const glowMat = new THREE.MeshStandardMaterial({ color: '#b9d4e0', emissive: '#ffd58a', emissiveIntensity: 0, roughness: 0.2 });
  box(0.8, 0.62, 0.03, glowMat, -0.4, BASE + 0.48, D / 2 + 0.01);
  box(0.86, 0.05, 0.08, mat('plinth'), -0.4, BASE + 0.14, D / 2 + 0.03);
  box(0.36, 0.74, 0.03, mat('#5a3b26'), 0.5, BASE + 0.37, D / 2 + 0.01);
  box(0.5, 0.08, 0.16, mat('rock'), 0.5, 0.04, D / 2 + 0.08);
  // Striped awning over the window and door, held by the front wall
  const cols = AWNINGS[Math.max(0, Math.min(2, Math.round(p.awning)))];
  const n = 8;
  for (let k = 0; k < n; k++) {
    const s = box(W / n + 0.002, 0.03, 0.28, mat(cols[k % 2]), -W / 2 + (k + 0.5) * (W / n), BASE + 0.98, D / 2 + 0.12);
    s.rotation.x = 0.35;
  }
  // Flat roof, the sign on it, and snow: all lift away when the insides are shown
  const top = BASE + H;
  box(W + 0.1, 0.12, D + 0.1, mat('#6b6f73'), 0, top + 0.06, 0, { roof: true, shadow: true });
  box(1.2, 0.26, 0.05, mat('#f4f2ec'), 0, top + 0.25, D / 2 - 0.05, { roof: true });
  const snow = box(W + 0.1, 0.05, D + 0.1, mat('snow'), 0, top + 0.145, 0);
  snow.visible = false;

  // Inside: shelves along the back and the left wall, each with rows of goods; a counter with a till by the door
  const floor = BASE + SLAB, shelf = mat('#9a7a55');
  const goods = (x0, x1, z, along) => {
    for (const y of [0.22, 0.48]) for (let k = 0; k < 4; k++) {
      const t = (k + 0.5) / 4;
      const c = mat(GOODS[(k + Math.round(y * 10)) % GOODS.length]);
      if (along === 'x') box(0.1, 0.1, 0.1, c, x0 + (x1 - x0) * t, floor + y + 0.05, z);
      else box(0.1, 0.1, 0.1, c, z, floor + y + 0.05, x0 + (x1 - x0) * t);
    }
  };
  box(1.2, 0.6, 0.18, shelf, -0.2, floor + 0.3, -D / 2 + T + 0.09);
  goods(-0.7, 0.3, -D / 2 + T + 0.16, 'x');
  box(0.18, 0.6, 0.6, shelf, -W / 2 + T + 0.09, floor + 0.3, -0.1);
  goods(-0.35, 0.15, -W / 2 + T + 0.16, 'z');
  box(0.2, 0.32, 0.5, mat('#e8e2d6'), 0.38, floor + 0.16, -0.05);
  box(0.24, 0.03, 0.54, mat('#7a5a3c'), 0.38, floor + 0.335, -0.05);
  box(0.12, 0.08, 0.1, mat('metal'), 0.38, floor + 0.39, -0.12);
  // What lifts away goes in one group, so the engine can draw it as one piece and hide it at once (0.85)
  const lid = new THREE.Group();
  g.add(lid);
  for (const m of hide) lid.add(m);
  g.userData = { glowMat, snow, lid, season: 'summer', weather: 'clear', time: 12, inside: false };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  if (Number.isFinite(s.time)) u.time = s.time;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.inside !== undefined) u.inside = !!s.inside;
  const open = u.time >= 8 && u.time < 21;
  const dark = u.phase === 'dusk' || u.phase === 'night' || u.phase === 'dawn';
  u.glowMat.emissiveIntensity = open && dark ? 0.9 : 0;
  u.lid.visible = !u.inside;
  u.snow.visible = !u.inside && (u.season === 'winter' || u.weather === 'snow');
}
