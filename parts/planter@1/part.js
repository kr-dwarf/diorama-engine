// Part: planter (planter@1)
// 1×1 cell. A square stone planter for a civic square: a raised bed with a ledge to sit on and flowers that follow
// the season (bulbs in spring, full color in summer, a few dry tufts in autumn, snow in winter).
export const meta = {
  name: 'planter',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.6,
  budget: 400,
  params: {
    flowers: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season', 'weather'],
  does: ['sit'],
};

const BLOOM = [['#e2556a', '#f2c84a', '#f4f1e8'], ['#8a6ad0', '#e48ab0', '#f4f1e8'], ['#f08a3a', '#f2c84a', '#e2556a']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const stone = mat('#cfc8bc'), ledge = mat('#b9b2a6');
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.BoxGeometry(0.86, 0.26, 0.86), stone, 0, 0.13, 0).castShadow = true;
  add(new THREE.BoxGeometry(0.92, 0.04, 0.92), ledge, 0, 0.28, 0);
  add(new THREE.BoxGeometry(0.74, 0.02, 0.74), mat('#5a4434'), 0, 0.29, 0);
  // Green leaves: a few low clumps
  const leaf = mat('#4f8a46');
  const clumps = [];
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2], [0, 0]]) {
    clumps.push(add(new THREE.IcosahedronGeometry(0.13, 0).scale(1, 0.7, 1), leaf, x, 0.36, z));
  }
  // Flowers: small blossoms on top of the clumps, in the chosen colors
  const colors = BLOOM[Math.round(p.flowers || 0)] || BLOOM[0];
  const blooms = [];
  let i = 0;
  for (const [x, z] of [[-0.24, -0.16], [-0.12, -0.26], [0.16, -0.24], [0.27, -0.12], [-0.27, 0.15], [-0.14, 0.27], [0.15, 0.24], [0.25, 0.14], [0.02, 0.05], [-0.06, -0.06]]) {
    blooms.push(add(new THREE.OctahedronGeometry(0.045, 0), mat(colors[i++ % colors.length]), x, 0.44, z));
  }
  const dry = mat('#a08a5a');
  const snow = add(new THREE.BoxGeometry(0.9, 0.05, 0.9), mat('snow'), 0, 0.33, 0);
  snow.visible = false;
  g.userData = { clumps, blooms, leaf, dry, snow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const win = u.season === 'winter';
  u.blooms.forEach((b, i) => { b.visible = u.season === 'summer' || (u.season === 'spring' && i % 2 === 0); });
  u.clumps.forEach(c => { c.material = u.season === 'autumn' ? u.dry : u.leaf; c.visible = !win; c.scale.y = u.season === 'autumn' ? 0.7 : 1; });
  u.snow.visible = win || u.weather === 'snow';
}
