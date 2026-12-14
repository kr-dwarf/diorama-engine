// Part: recycling corner (recycling-bins@1)
// 1×1 cell. A row of four sorting bins in different colors (for plastic, cans, paper and glass) on a small pad
// under a light roof, with a few flattened boxes stacked at the end. Snow on the roof in winter. No signs or text.
export const meta = {
  name: 'recycling-bins',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.9,
  budget: 600,
  params: {},
  listens: ['season', 'weather'],
};

const BINS = ['#3f7fd0', '#e8b23a', '#3fa564', '#8a9096'];

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  put(box(0.94, 0.03, 0.7, mat('#c9c6bd')), 0, 0.015, -0.12).receiveShadow = true;
  BINS.forEach((c, i) => {
    const x = -0.33 + i * 0.2;
    put(box(0.18, 0.42, 0.3, mat(c)), x, 0.24, -0.2).castShadow = true;
    put(box(0.19, 0.04, 0.31, mat('#3e4347')), x, 0.47, -0.2);
    put(box(0.1, 0.015, 0.02, mat('#2b2f33')), x, 0.4, -0.044);
  });
  // Flattened boxes stacked beside the bins
  for (let i = 0; i < 3; i++) put(box(0.32, 0.03, 0.22, mat('#b98a5a')), 0.1, 0.045 + i * 0.03, 0.12);
  // Light roof on two posts at the back
  for (const x of [-0.44, 0.44]) put(box(0.04, 0.78, 0.04, mat('metal')), x, 0.42, -0.42);
  put(box(0.96, 0.03, 0.46, mat('#dfe3e2')), 0, 0.82, -0.22).castShadow = true;
  const snow = put(box(0.92, 0.04, 0.42, mat('snow')), 0, 0.855, -0.22);
  snow.visible = false;
  g.userData = { snow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
