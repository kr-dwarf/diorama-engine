// Part: pocket park (pocket-park@1)
// 2×2 cells. A small green square between towers: a lawn with a round pool and a low bubbling jet, planters of
// shrubs, a long wooden bench, a light pergola with climbing green on top and four light posts that glow after
// dark and in rain or fog. Snow covers the lawn and planters in winter. No signs or text.
export const meta = {
  name: 'pocket-park',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.5,
  budget: 1400,
  params: {},
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const white = mat('#eef0ee');
  const glow = new THREE.MeshStandardMaterial({ color: '#f4f2ec', emissive: '#ffe2a3', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const snows = [];
  const snowy = (o) => { o.visible = false; snows.push(o); return o; };
  // Pale paving and a lawn
  put(box(1.9, 0.03, 1.9, mat('#d6d8d3')), 0, 0.015, 0).receiveShadow = true;
  put(box(1.3, 0.03, 1.1, mat('grass')), -0.2, 0.045, -0.25);
  snowy(put(box(1.28, 0.02, 1.08, mat('snow')), -0.2, 0.07, -0.25));
  // Round pool with a white rim and a low jet that bobs
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 16), white), -0.3, 0.07, -0.35);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 16), mat('water')), -0.3, 0.115, -0.35);
  const jet = put(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.12, 8), mat('#bfe0f0')), -0.3, 0.185, -0.35);
  // Planters with shrubs
  const shrubs = [mat('leafA'), mat('leafB'), mat('leafC')];
  [[0.7, -0.7], [0.7, -0.2], [0.2, -0.75]].forEach(([x, z], i) => {
    put(box(0.36, 0.2, 0.36, mat('#c9ccc8')), x, 0.13, z);
    put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), shrubs[i % 3]), x, 0.36, z).castShadow = true;
    snowy(put(box(0.2, 0.04, 0.2, mat('snow')), x, 0.5, z));
  });
  // Long wooden bench facing the pool
  put(box(0.9, 0.04, 0.22, mat('#a87a4f')), -0.2, 0.26, 0.42);
  for (const x of [-0.55, 0.15]) put(box(0.05, 0.23, 0.18, mat('metal')), x, 0.13, 0.42);
  put(box(0.9, 0.16, 0.03, mat('#a87a4f')), -0.2, 0.36, 0.54);
  // Pergola over the bench with green on top
  for (const x of [-0.7, 0.3]) for (const z of [0.3, 0.7]) put(box(0.05, 1.2, 0.05, white), x, 0.63, z);
  put(box(1.1, 0.05, 0.5, white), -0.2, 1.255, 0.5).castShadow = true;
  for (let i = 0; i < 4; i++) put(box(0.22, 0.08, 0.46, shrubs[i % 3]), -0.62 + i * 0.28, 1.32, 0.5);
  snowy(put(box(1.06, 0.04, 0.46, mat('snow')), -0.2, 1.38, 0.5));
  // Four light posts
  for (const [x, z] of [[-0.86, 0.1], [0.86, 0.86], [0.86, 0.15], [-0.86, -0.86]]) {
    put(box(0.04, 0.7, 0.04, mat('metal')), x, 0.38, z);
    put(box(0.08, 0.1, 0.08, glow), x, 0.78, z);
  }
  g.userData = { glow, snows, jet, t: 0, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = dark ? 1.3 : 0;
  const winter = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = winter;
  u.jet.visible = !winter;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  if (u.jet.visible) u.jet.scale.y = 0.85 + 0.15 * Math.sin(u.t * 3);
}
