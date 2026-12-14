// Part: cottage vegetable garden (vegetable-garden@1)
// 2×1 cells. Two raised beds behind a low woven wattle fence, rows of cabbages and leeks, a bean pole tent and a
// scarecrow in a hat. The plants are small in spring, full in summer, turn yellow in autumn when pumpkins appear, and
// are gone in winter, when snow lies on the bare beds.
export const meta = {
  name: 'vegetable-garden',
  version: 1,
  footprint: [2, 1],
  maxHeight: 0.9,
  budget: 1100,
  params: {},
  listens: ['season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const wattle = mat('#8a6a46'), soil = mat('soil'), wood = mat('#6b4a2e');
  put(box(1.96, 0.02, 0.96, mat('grass')), 0, 0.01, 0).receiveShadow = true;
  // Wattle fence round three sides, open at the front
  put(box(1.9, 0.16, 0.03, wattle), 0, 0.1, -0.45);
  for (const x of [-0.95, 0.95]) put(box(0.03, 0.16, 0.9, wattle), x * 0.98, 0.1, 0);
  for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) put(box(0.03, 0.22, 0.03, wood), x, 0.12, -0.45);
  // Two raised beds
  const beds = [];
  for (const x of [-0.45, 0.42]) {
    put(box(0.74, 0.08, 0.66, wood), x, 0.05, -0.04);
    put(box(0.68, 0.02, 0.6, soil), x, 0.1, -0.04);
    const s = put(box(0.68, 0.02, 0.6, mat('snow')), x, 0.12, -0.04);
    s.visible = false;
    beds.push(s);
  }
  // Plants: cabbages in the left bed, leeks in the right; one shared leaf colour that turns in autumn
  const leaf = new THREE.MeshStandardMaterial({ color: '#5a9a4a', roughness: 0.8, flatShading: true });
  const plants = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const c = put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), leaf), -0.67 + i * 0.22, 0.15, -0.26 + j * 0.22);
    plants.push(c);
  }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const l = put(box(0.025, 0.14, 0.025, leaf), 0.17 + i * 0.16, 0.18, -0.26 + j * 0.22);
    plants.push(l);
  }
  // Pumpkins at the front edge, only in autumn
  const pumpkins = [];
  for (const x of [-0.6, -0.3, 0.55]) {
    const pk = put(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 5), mat('#e0822a')), x, 0.065, 0.36);
    pk.scale.y = 0.75;
    pk.visible = false;
    pumpkins.push(pk);
  }
  // Bean poles tied in a tent at the back right
  for (const [dx, dz] of [[-0.06, -0.06], [0.06, -0.06], [0, 0.06]]) {
    const pole = put(box(0.02, 0.6, 0.02, wood), 0.78 + dx * 0.5, 0.39, -0.3 + dz * 0.5);
    pole.rotation.set(dz * 1.2, 0, -dx * 1.2);
  }
  // Scarecrow
  put(box(0.03, 0.7, 0.03, wood), -0.02, 0.37, 0.12);
  put(box(0.42, 0.03, 0.03, wood), -0.02, 0.56, 0.12);
  put(box(0.16, 0.22, 0.08, mat('#7a5a3a')), -0.02, 0.52, 0.12);
  put(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 5), mat('#d9c79a')), -0.02, 0.69, 0.12);
  put(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.1, 8), mat('#8a6a3a')), -0.02, 0.78, 0.12);
  g.userData = { leaf, plants, pumpkins, beds, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const winter = u.season === 'winter' || u.weather === 'snow';
  const size = u.season === 'spring' ? 0.5 : 1;
  for (const p of u.plants) { p.visible = !winter; p.scale.setScalar(size); }
  u.leaf.color.set(u.season === 'autumn' ? '#b8a23a' : '#5a9a4a');
  for (const p of u.pumpkins) p.visible = u.season === 'autumn' && !winter;
  for (const b of u.beds) b.visible = winter;
}
