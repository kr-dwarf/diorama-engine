// Template: a tree (template-tree@1). Copy this folder to parts/<your-name>@1, rename meta.name, and change the
// lines marked CHANGE. It already passes node tools/check-part.mjs with no warnings.
//
// What it shows: a tree about 3.3 cells tall (8 m) on one cell: a trunk, three clumps of leaves that rest on it
// and on each other, a little of ctx.rng so no two trees are quite the same, and colors that follow the seasons
// (blossom-free green in spring and summer, orange in autumn, bare and snowy in winter).
export const meta = {
  name: 'template-tree',         // CHANGE: your part's name; the folder is <name>@<version>
  version: 1,
  footprint: [1, 1],
  maxHeight: 4.2,
  budget: 600,
  sizeAs: 'tree',                // size chart: 2.8-6.4 high
  params: {
    size: { type: 'number', min: 0.9, max: 1.2, default: 1 }, // CHANGE: how much bigger or smaller
  },
  listens: ['season'],
};

const SEASON = { spring: 'leafB', summer: 'leafA', autumn: '#d0813a', winter: 'snow' }; // CHANGE: leaf colors

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const k = p.size;
  // Trunk from the ground up, a little narrower at the top
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * k, 0.09 * k, 1.6 * k, 7), mat('bark'));
  trunk.position.y = 0.8 * k;
  trunk.castShadow = true;
  g.add(trunk);
  // Leaves: three clumps, each overlapping the one below so none floats. Keep them within ±0.5 of the middle.
  const leaves = [];
  const clumps = [[0, 1.75, 0, 0.38], [0.04, 2.4, -0.03, 0.33], [-0.03, 2.85, 0.02, 0.24]];
  for (const [x, y, z, r] of clumps) {
    const wobble = 0.9 + ctx.rng() * 0.15; // every tree a little different
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * k * wobble, 1), mat(SEASON.summer));
    m.position.set(x * k, y * k, z * k);
    m.castShadow = true;
    g.add(m);
    leaves.push(m);
  }
  g.userData = { leaves, mats: Object.fromEntries(Object.entries(SEASON).map(([s, c]) => [s, mat(c)])) };
  return g;
}

export function react(obj, s) {
  if (s.season === undefined) return;
  const u = obj.userData;
  for (const m of u.leaves) m.material = u.mats[s.season] || u.mats.summer;
}
