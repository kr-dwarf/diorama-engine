// Part: museum (museum@1)
// 3×2 cells. A one-floor modern museum: a long low white box with a deep overhanging flat roof, a full-height glass
// front showing pale walls inside, a big round sculpture on the lawn and a row of banners on poles. No name, logo or
// lettering. The glass front glows at dusk and night; snow lies on the roof in winter.
// banner 0 red, 1 blue, 2 yellow.
export const meta = {
  name: 'museum',
  version: 1,
  footprint: [3, 2],
  maxHeight: 1.8,
  budget: 1000,
  sizeAs: 'building',
  floors: 1,
  params: {
    banner: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const BANNER = ['#c8463b', '#3f6ea8', '#e2b23c'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const white = mat('#f3f1ec'), grey = mat('#7d858c'), banner = mat(BANNER[Math.round(p.banner)]);
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  const W = 2.5, D = 1.1, H = 1.3, z0 = -0.38;
  put(box(W, H, D, white), 0, H / 2, z0);
  put(box(W + 0.3, 0.1, D + 0.3, grey), 0.05, H + 0.05, z0 + 0.12); // the overhanging roof
  for (const x of [-1.3, 1.4]) put(box(0.06, H, 0.06, grey), x, H / 2, z0 + D / 2 + 0.24); // roof posts
  // Glass front with pale walls behind it
  const panes = [put(box(1.8, 1.05, 0.02, mat('glass')), -0.25, 0.53, z0 + D / 2 + 0.01)];
  for (let i = 0; i < 4; i++) put(box(0.02, 1.05, 0.03, grey), -1.15 + i * 0.6, 0.53, z0 + D / 2 + 0.02);
  put(box(0.3, 0.8, 0.03, mat('door')), 0.95, 0.4, z0 + D / 2 + 0.02);
  // A round sculpture on a plinth on the lawn
  put(box(0.3, 0.12, 0.3, grey), -0.9, 0.06, 0.75);
  const ring = put(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 6, 14), mat('#c9a24a')), -0.9, 0.38, 0.75);
  ring.castShadow = true;
  // Banners on poles along the path
  for (const x of [0.3, 0.75, 1.2]) {
    put(box(0.03, 1.0, 0.03, mat('metal')), x, 0.5, 0.82);
    put(box(0.02, 0.4, 0.16, banner), x, 0.75, 0.9);
  }
  const snow = put(box(W + 0.26, 0.03, D + 0.26, mat('snow')), 0.05, H + 0.115, z0 + 0.12);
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
