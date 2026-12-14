// Part: vertical farm (vertical-farm@1)
// 2×2 cells. An open white tower of growing floors on a low plinth: each floor holds long planter rows of greens
// under a strip of grow lights, with slim corner columns, glass rails and a roof of solar panels. The grow lights
// glow violet after dark and in rain or fog. Snow lies on the roof in winter. No signs or text.
// tiers 4 to 6 floors.
export const meta = {
  name: 'vertical-farm',
  version: 1,
  footprint: [2, 2],
  maxHeight: 4.0,
  budget: 1600,
  params: {
    tiers: { type: 'number', min: 4, max: 6, default: 6 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const tiers = Math.max(4, Math.min(6, Math.round(p.tiers)));
  const white = mat('#eef0ee');
  const glow = new THREE.MeshStandardMaterial({ color: '#c9b6ff', emissive: '#b07cff', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const greens = [mat('leafA'), mat('leafB'), mat('leafC')];
  const W = 1.5, TH = 0.56, BASE = 0.14;
  // Plinth with a strip of planting along the front
  put(box(1.8, BASE, 1.8, mat('#d9dcd8')), 0, BASE / 2, 0).receiveShadow = true;
  put(box(1.6, 0.08, 0.16, greens[1]), 0, BASE + 0.04, 0.8);
  // Corner columns run the full height
  const H = tiers * TH;
  for (const x of [-W / 2, W / 2]) for (const z of [-W / 2, W / 2]) put(box(0.08, H, 0.08, white), x, BASE + H / 2, z).castShadow = true;
  for (let i = 0; i < tiers; i++) {
    const y = BASE + i * TH;
    // Floor slab
    put(box(W + 0.08, 0.06, W + 0.08, white), 0, y + 0.03, 0);
    // Three planter rows with greens on top
    for (let r = 0; r < 3; r++) {
      const z = -0.48 + r * 0.48;
      put(box(1.2, 0.1, 0.18, mat('#9aa0a4')), 0, y + 0.11, z);
      put(box(1.16, 0.08, 0.14, greens[(i + r) % 3]), 0, y + 0.2, z);
    }
    // Grow light strip hanging under the next floor
    put(box(1.2, 0.03, 0.9, glow), 0, y + TH - 0.015, 0);
    // Glass rails on the two open sides
    put(box(W, 0.14, 0.02, mat('glass')), 0, y + 0.13, W / 2 + 0.03);
    put(box(0.02, 0.14, W, mat('glass')), W / 2 + 0.03, y + 0.13, 0);
  }
  // Roof slab with solar panels
  const roofY = BASE + H;
  put(box(W + 0.16, 0.08, W + 0.16, white), 0, roofY + 0.04, 0).castShadow = true;
  for (const x of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) put(box(0.66, 0.04, 0.66, mat('#2a3a55')), x, roofY + 0.1, z);
  const snow = put(box(W + 0.12, 0.04, W + 0.12, mat('snow')), 0, roofY + 0.14, 0);
  snow.visible = false;
  g.userData = { glow, snow, tiers, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = dark ? 1.3 : 0.2;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
