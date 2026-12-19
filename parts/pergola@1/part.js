// Part: pergola (pergola@1)
// 2×1 cells. A shady park walk: two rows of white wooden posts holding cross beams, climbing roses and leaves
// twining over the top, two benches facing each other underneath and a gravel floor. The flowers bloom in spring and
// summer, the leaves turn gold in autumn and the beams go bare under snow in winter. Small lamps on two posts glow
// after dark. flowers 0 pink, 1 white, 2 violet.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'pergola',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.3,
  budget: 900,
  sizeAs: 'free',
  params: {
    flowers: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season'],
};

const FLOWER = ['#e07aa0', '#f4f2ec', '#9a70c0'];
const LEAF = { spring: '#6aa84f', summer: '#4e8f3a', autumn: '#d39a2f', winter: '#6b5a40' };

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const white = mat('#f4f2ec'), wood = mat('#8a5a3a');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  put(box(1.9, 0.02, 0.8, mat('path')), 0, 0.01, 0).receiveShadow = true;
  for (const x of [-0.85, -0.28, 0.28, 0.85]) for (const sz of [-1, 1]) put(box(0.05, 1.0, 0.05, white), x, 0.5, sz * 0.34);
  for (const sz of [-1, 1]) put(box(1.85, 0.05, 0.05, white), 0, 1.02, sz * 0.34);
  for (let i = 0; i < 7; i++) put(box(0.04, 0.04, 0.86, white), -0.84 + i * 0.28, 1.065, 0);
  // Leaves and flowers twined over the top
  const leaves = [], flowers = [];
  for (let i = 0; i < 6; i++) {
    const l = put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), mat(LEAF.summer)), -0.75 + i * 0.3, 1.1, (i % 2 ? 0.15 : -0.15));
    l.scale.y = 0.5;
    l.castShadow = true;
    leaves.push(l);
    flowers.push(put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), mat(FLOWER[Math.round(p.flowers)])), -0.75 + i * 0.3, 1.16, (i % 2 ? 0.05 : -0.05)));
  }
  // Two benches facing each other
  for (const sz of [-1, 1]) {
    put(box(0.8, 0.04, 0.16, wood), 0, 0.2, sz * 0.22);
    put(box(0.8, 0.14, 0.03, wood), 0, 0.3, sz * 0.31);
    for (const x of [-0.35, 0.35]) put(box(0.04, 0.18, 0.14, mat('metal')), x, 0.09, sz * 0.22);
  }
  const lamps = [];
  for (const x of [-0.85, 0.85]) lamps.push(put(box(0.06, 0.08, 0.06, mat('lampGlow')), x, 0.85, 0.39));
  g.userData = {
    leaves, flowers, lamps, leafMats: Object.fromEntries(Object.entries(LEAF).map(([k, c]) => [k, mat(c)])),
    off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1.2 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season !== undefined && u.leafMats[s.season]) {
    for (const l of u.leaves) { l.material = u.leafMats[s.season]; l.scale.y = s.season === 'winter' ? 0.25 : 0.5; }
    for (const f of u.flowers) f.visible = s.season === 'spring' || s.season === 'summer';
  }
  if (s.dayPhase !== undefined) for (const l of u.lamps) l.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.on : u.off;
}
