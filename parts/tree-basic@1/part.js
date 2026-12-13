// Part: basic tree (tree-basic@1)
// Contract: exports only meta, build(ctx, params), react(obj, state), tick(obj, dt, t).
// Leaves change with the season (spring blossom pink, autumn colors, winter snow), and snow settles on them when it snows.
// No imports, network or page access: only THREE and the palette from ctx.
export const meta = {
  name: 'tree-basic',
  version: 1,
  footprint: [2, 2],
  maxHeight: 6,
  budget: 1500,
  params: {
    height: { type: 'number', min: 2, max: 5, default: 3.2 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const h = params.height;
  const tree = new THREE.Group();

  // Trunk: from the ground up to the crown
  const trunkH = h * 0.4;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.17, trunkH + 0.2, 6), mat('bark'));
  trunk.position.y = (trunkH + 0.2) / 2;
  trunk.castShadow = true;
  tree.add(trunk);

  // Leaf clumps: always stacked overlapping, even on tall trees (so no gap makes them look floating).
  // Taller trees get more clumps (2-5), getting a little smaller toward the top.
  const crown = new THREE.Group();
  crown.position.y = trunkH;
  // Each tree clones its leaf materials (their color changes with the season)
  const leaves = ['leafA', 'leafB', 'leafC'].map(n => mat(n).clone());
  const r0 = 0.55 + rng() * 0.2;
  const rTop = r0 * 0.8;
  const first = r0 * 0.55;               // center of the first clump (wraps the top of the trunk)
  const last = Math.max(first, h - trunkH - rTop); // top of the last clump reaches exactly the height
  const n = Math.min(5, Math.max(2, Math.ceil((last - first) / (0.7 * rTop)) + 1));
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : i / (n - 1);
    const r = r0 + (rTop - r0) * u;
    const which = Math.floor(rng() * leaves.length);
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), leaves[which]);
    blob.position.set((rng() - 0.5) * 0.3, first + (last - first) * u, (rng() - 0.5) * 0.3);
    blob.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    blob.castShadow = true;
    crown.add(blob);
  }
  // Trunk inside the crown: sways with the crown so it never pokes out between clumps
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, last, 5), mat('bark'));
  inner.position.y = last / 2;
  crown.add(inner);
  tree.add(crown);

  tree.userData.crown = crown;
  tree.userData.phase = rng() * Math.PI * 2;
  tree.userData.sway = 1;
  tree.userData.leaves = leaves;
  tree.userData.kind = rng(); // decides whether it blossoms in spring and its autumn color
  tree.userData.season = 'summer';
  tree.userData.weather = 'clear';
  return tree;
}

// Three leaf colors per season (in place of leafA, leafB, leafC)
const SEASON_LEAVES = {
  spring: ['#7dbf55', '#9fd36b', '#6aae4a'],
  blossom: ['#f3b6c8', '#f7cfdb', '#e9a3b9'],
  summer: ['#4e8f3a', '#64a548', '#3d7a34'],
  autumn: ['#d9822b', '#c4492f', '#e0b13a'],
  autumnLate: ['#c9a23a', '#b9862e', '#a8692b'],
  winter: ['#e9eef0', '#dfe7ea', '#cdd8dc'],
};

function paintLeaves(obj) {
  const u = obj.userData;
  let set = u.season;
  if (set === 'spring' && u.kind < 0.35) set = 'blossom';
  if (set === 'autumn' && u.kind > 0.6) set = 'autumnLate';
  const cols = SEASON_LEAVES[set] || SEASON_LEAVES.summer;
  // Snowfall whitens the leaves even outside winter
  const snowy = u.weather === 'snow' && u.season !== 'winter' ? 0.55 : 0;
  u.leaves.forEach((m, i) => {
    m.color.set(cols[i]);
    if (snowy) m.color.lerp(m.color.clone().set('#f2f5f7'), snowy);
  });
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.sway = state.dayPhase === 'night' ? 0.35 : 1;
  if (state.season || state.weather) {
    if (state.season) u.season = state.season;
    if (state.weather) u.weather = state.weather;
    paintLeaves(obj);
  }
  // Sways a little more in rain and snow
  if (state.weather) u.windy = state.weather === 'rain' ? 1.8 : state.weather === 'snow' ? 1.3 : 1;
}

export function tick(obj, dt, t) {
  const c = obj.userData.crown;
  const a = obj.userData.sway * (obj.userData.windy || 1) * 0.035;
  c.rotation.z = Math.sin(t * 1.3 + obj.userData.phase) * a;
  c.rotation.x = Math.cos(t * 1.1 + obj.userData.phase) * a * 0.6;
}
