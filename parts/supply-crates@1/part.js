// Part: supply crates (supply-crates@1)
// 1×1 cell. A small supply dump on a wooden pallet: a stack of olive crates with darker lids and rope handles, a row
// of jerrycans and a canvas sheet folded over a crate. No stencils, numbers, symbols or lettering. Snow lies on the
// tops in winter. tone 0 olive, 1 sand, 2 grey.
export const meta = {
  name: 'supply-crates',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.45,
  budget: 700,
  params: {
    tone: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season', 'weather'],
};

const TONES = [['#5f6b3c', '#4c5730'], ['#b6a170', '#9e8a5e'], ['#7b8078', '#62675f']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const [body, lid] = TONES[Math.max(0, Math.min(2, Math.round(p.tone || 0)))].map(c => mat(c));
  const wood = mat('#9c7b52'), rope = mat('#d8d0b8'), can = mat('#4f5a33'), sheet = mat('#7a7458');
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  put(box(0.7, 0.05, 0.6, wood), -0.08, 0.025, -0.08).receiveShadow = true;
  const crate = (x, y, z, w, h, d, ry = 0) => {
    const c = put(box(w, h, d, body), x, y + h / 2, z); c.rotation.y = ry; c.castShadow = true;
    const l = put(box(w + 0.02, 0.025, d + 0.02, lid), x, y + h + 0.012, z); l.rotation.y = ry;
    for (const s of [-1, 1]) { const r = put(box(0.06, 0.02, 0.012, rope), x + Math.cos(ry) * s * (w / 2 + 0.006), y + h * 0.7, z - Math.sin(ry) * s * (w / 2 + 0.006)); r.rotation.y = ry + Math.PI / 2; }
    return y + h + 0.025;
  };
  crate(-0.25, 0.05, -0.2, 0.3, 0.16, 0.22);
  crate(0.08, 0.05, -0.2, 0.3, 0.16, 0.22);
  crate(-0.09, 0.235, -0.2, 0.3, 0.14, 0.22, 0.12);
  crate(-0.24, 0.05, 0.08, 0.22, 0.14, 0.2);
  // A canvas sheet folded over the low crate
  put(box(0.25, 0.03, 0.23, sheet), -0.24, 0.205, 0.08);
  put(box(0.02, 0.1, 0.23, sheet), -0.355, 0.15, 0.08);
  // Jerrycans in a row
  for (let i = 0; i < 3; i++) {
    put(box(0.07, 0.16, 0.12, can), 0.07 + i * 0.1, 0.13, 0.12).castShadow = true;
    put(box(0.03, 0.02, 0.06, can), 0.07 + i * 0.1, 0.22, 0.1);
  }
  const snow = new THREE.Group();
  for (const [x, y, z, w, d] of [[-0.09, 0.4, -0.2, 0.3, 0.22], [-0.24, 0.225, 0.08, 0.24, 0.22], [0.17, 0.215, 0.12, 0.3, 0.12]]) {
    const s = box(w, 0.015, d, mat('#f4f6f8'));
    s.position.set(x, y, z);
    snow.add(s);
  }
  snow.visible = false;
  g.add(snow);
  g.userData = { snow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
