// Part: stacked bottle crates (bottle-crates@1)
// 1×1 cell. Plastic bottle crates in yellow, green and blue, stacked one to three high in four piles, with the
// bottle tops showing in each top crate, as they stood outside stores and restaurants. Snow on the top crates in
// winter. No names or labels.
export const meta = {
  name: 'bottle-crates',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 600,
  params: {
    stack: { type: 'number', min: 1, max: 3, default: 2 },
  },
  listens: ['season', 'weather'],
};

const CRATES = ['#d9b23a', '#4f8a5b', '#3f7fb8'];
const GLASS = ['#5a3a22', '#3f6b45'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const n = Math.max(1, Math.min(3, Math.round(p.stack)));
  const CW = 0.34, CH = 0.18, CD = 0.26;
  const piles = [[-0.19, -0.15, n], [0.19, -0.15, Math.max(1, n - 1)], [-0.19, 0.16, Math.max(1, n - 1)], [0.19, 0.16, n]];
  const snows = [];
  piles.forEach(([x, z, h], i) => {
    for (let k = 0; k < h; k++) {
      const c = put(box(CW, CH, CD, mat(CRATES[(i + k) % 3])), x, CH / 2 + k * CH, z);
      c.castShadow = true;
    }
    const top = h * CH;
    for (const dx of [-0.1, 0, 0.1]) for (const dz of [-0.06, 0.06]) put(box(0.04, 0.06, 0.04, mat(GLASS[i % 2])), x + dx, top + 0.03, z + dz);
    const sn = put(box(CW - 0.02, 0.025, CD - 0.02, mat('snow')), x, top + 0.07, z);
    sn.visible = false;
    snows.push(sn);
  });
  g.userData = { snows, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const snow = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snows) m.visible = snow;
}
