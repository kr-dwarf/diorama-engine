// Part: tree house (tree-house@1)
// 2×2 cells. A great old tree with a thick trunk and a wide crown, and a little plank house built among its lowest
// branches: a round window, a shingled roof, a rope ladder down to the ground and a small balcony. A lantern by the
// door and the window glow after dark. The leaves turn gold in autumn and go bare-white in winter, and the house
// sways very slightly in the wind.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'tree-house',
  version: 1,
  footprint: [2, 2],
  maxHeight: 3.6,
  budget: 1000,
  sizeAs: 'free',
  listens: ['dayPhase', 'season', 'weather'],
};

const LEAF = { spring: '#6aa84f', summer: '#4e8f3a', autumn: '#d39a2f', winter: '#e8ecee' };

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const bark = mat('bark'), plank = mat('#a8794a'), roof = mat('#6b4a36'), rope = mat('#d8c9a0');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.4, 8), bark), -0.2, 1.2, -0.2).castShadow = true;
  for (const [x, z, r] of [[0.15, -0.2, -0.9], [-0.5, 0.05, 0.9], [-0.2, -0.55, 0.5]]) {
    const b = put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.8, 6), bark), -0.2 + x * 0.6, 1.9, -0.2 + z * 0.6);
    b.rotation.set(z * 1.2, 0, r);
  }
  // The crown: several leaf clumps that change with the season
  const leaves = [];
  for (const [x, y, z, r] of [[-0.2, 2.7, -0.2, 0.75], [0.3, 2.45, -0.35, 0.5], [-0.55, 2.5, 0.1, 0.5], [-0.15, 3.05, 0.15, 0.45]]) {
    const l = put(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(LEAF.summer)), x, y, z);
    l.castShadow = true;
    leaves.push(l);
  }
  // The house on a platform among the lower branches
  const house = put(new THREE.Group(), 0.25, 1.3, 0.25);
  put(box(0.95, 0.06, 0.95, plank), 0, 0, 0, house);
  put(box(0.6, 0.5, 0.55, plank), 0.05, 0.28, -0.05, house);
  const roofG = new THREE.ConeGeometry(0.5, 0.35, 4).rotateY(Math.PI / 4);
  put(new THREE.Mesh(roofG, roof), 0.05, 0.7, -0.05, house).castShadow = true;
  const win = put(new THREE.Mesh(new THREE.CircleGeometry(0.08, 10), mat('glass')), 0.05, 0.35, 0.226, house);
  put(box(0.16, 0.3, 0.01, mat('door')), 0.25, 0.18, 0.23, house);
  for (const x of [-0.44, 0.44]) put(box(0.03, 0.22, 0.03, plank), x, 0.13, 0.44, house);
  put(box(0.9, 0.03, 0.03, plank), 0, 0.24, 0.44, house); // balcony rail
  const lamp = put(new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), mat('lampGlow')), 0.4, 0.42, 0.24, house);
  // Rope ladder to the ground
  for (const x of [-0.08, 0.08]) put(box(0.015, 1.3, 0.015, rope), 0.65 + x, 0.65, 0.68);
  for (let i = 0; i < 6; i++) put(box(0.18, 0.02, 0.02, plank), 0.65, 0.15 + i * 0.2, 0.68);
  g.userData = { leaves, house, win, lamp, t: 0, wind: 0.3, leafMats: Object.fromEntries(Object.entries(LEAF).map(([k, c]) => [k, mat(c)])),
    glass: mat('glass'), glassLit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.6 }),
    off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1.2 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season !== undefined && u.leafMats[s.season]) for (const l of u.leaves) l.material = u.leafMats[s.season];
  if (s.dayPhase !== undefined) {
    const on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
    u.win.material = on ? u.glassLit : u.glass;
    u.lamp.material = on ? u.on : u.off;
  }
  if (s.weather !== undefined) u.wind = s.weather === 'rain' || s.weather === 'snow' ? 1 : 0.3;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.house.rotation.z = Math.sin(u.t * 1.1) * 0.006 * u.wind;
}
