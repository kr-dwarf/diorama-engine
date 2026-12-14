// Part: beehives (beehives@1)
// 1×1 cells. Three woven straw bee skeps on a plank bench under a little thatched shelter, with a patch of flowers in
// front. In spring and summer the flowers bloom; in autumn they turn brown; in winter the skeps wear straw hoods and
// snow lies on the shelter.
export const meta = {
  name: 'beehives',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.9,
  budget: 1100,
  params: {},
  listens: ['season', 'weather'],
};

const FLOWERS = ['#e0607a', '#f0c53a', '#8a6ad0', '#f6f4ee'];

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const wood = mat('#7a5a3e'), straw = mat('#c9a75e');
  put(box(0.96, 0.02, 0.96, mat('grass')), 0, 0.01, 0).receiveShadow = true;
  // Bench and the shelter over it
  for (const x of [-0.38, 0.38]) for (const z of [-0.36, -0.08]) put(box(0.04, 0.2, 0.04, wood), x, 0.11, z);
  put(box(0.84, 0.04, 0.34, wood), 0, 0.22, -0.22);
  for (const x of [-0.42, 0.42]) put(box(0.04, 0.42, 0.04, wood), x, 0.45, -0.4);
  const roof = put(box(0.94, 0.06, 0.46, straw), 0, 0.68, -0.24);
  roof.rotation.x = 0.35;
  const snow = put(box(0.88, 0.03, 0.4, mat('snow')), 0, 0.72, -0.24);
  snow.rotation.x = 0.35;
  snow.visible = false;
  // Three skeps of stacked straw rings, with a dark entrance at the foot
  const hoods = [];
  for (const x of [-0.28, 0, 0.28]) {
    for (let i = 0; i < 4; i++) {
      const r = 0.1 - i * 0.022;
      put(new THREE.Mesh(new THREE.CylinderGeometry(r - 0.012, r, 0.045, 10), straw), x, 0.262 + i * 0.044, -0.22);
    }
    put(box(0.05, 0.025, 0.02, mat('#2a2220')), x, 0.255, -0.12);
    const hood = put(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 8), mat('#b39a52')), x, 0.37, -0.22);
    hood.visible = false;
    hoods.push(hood);
  }
  // Flowers in front: stems and heads, the heads change with the season
  const heads = FLOWERS.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true }));
  const stem = mat('leafA');
  let k = 0;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const x = -0.36 + i * 0.18 + (j % 2) * 0.06, z = 0.08 + j * 0.13;
    put(box(0.015, 0.1, 0.015, stem), x, 0.07, z);
    put(box(0.05, 0.03, 0.05, heads[k++ % heads.length]), x, 0.13, z);
  }
  g.userData = { heads, hoods, snow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const winter = u.season === 'winter' || u.weather === 'snow';
  u.heads.forEach((m, i) => m.color.set(u.season === 'autumn' ? '#8a6a3a' : winter ? '#6f6a5c' : FLOWERS[i]));
  for (const h of u.hoods) h.visible = winter;
  u.snow.visible = winter;
}
