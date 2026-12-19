// Part: air cargo containers (cargo-containers@1)
// 2×1 cells. A row of the rounded metal containers that ride in a plane's hold, each on a low roller dolly, with a
// sloped corner so they fit the curve of the hull and a cargo net across the open one. No lettering or numbers.
// Snow settles on top in winter. count 2, 3 or 4 containers.
export const meta = {
  name: 'cargo-containers',
  version: 1,
  footprint: [2, 1],
  maxHeight: 0.8,
  budget: 700,
  sizeAs: 'free',
  params: {
    count: { type: 'number', min: 2, max: 4, default: 3 },
  },
  listens: ['season', 'weather'],
};

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const alu = mat('#b9bec3'), dolly = mat('#e2b23c'), net = mat('#3a3f44');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  const n = Math.round(p.count || 3), step = 1.8 / n, snow = [];
  // The container profile: a box with one top corner cut off, drawn as a shape and pushed out along z
  const W = step - 0.08, H = 0.6;
  const shape = new THREE.Shape([[-W / 2, 0], [W / 2, 0], [W / 2, H * 0.65], [W / 2 - W * 0.3, H], [-W / 2, H]].map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.7, bevelEnabled: false }).translate(0, 0, -0.35);
  for (let i = 0; i < n; i++) {
    const x = -0.9 + step * (i + 0.5);
    put(box(step - 0.04, 0.08, 0.8, dolly), x, 0.04, 0);
    const c = put(new THREE.Mesh(geo, alu), x, 0.08, 0);
    c.castShadow = true;
    if (i === n - 1) for (const y of [0.25, 0.45]) put(box(W - 0.06, 0.02, 0.01, net), x, y, 0.36);
    else put(box(W - 0.1, 0.46, 0.01, mat('#a3a9ae')), x, 0.34, 0.355);
    const sn = put(box(W * 0.65, 0.02, 0.66, mat('snow')), x - W * 0.15, 0.69, 0);
    sn.castShadow = false;
    snow.push(sn);
  }
  for (const s of snow) s.visible = false;
  g.userData = { snow };
  return g;
}

export function react(obj, s) {
  if (s.season === undefined && s.weather === undefined) return;
  for (const sn of obj.userData.snow) sn.visible = s.season === 'winter' || s.weather === 'snow';
}
