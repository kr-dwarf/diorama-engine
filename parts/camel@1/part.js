// Part: camel (camel@1)
// 1×2 cells. A one-humped camel standing on long legs, with a woven saddle blanket over the hump, two leather bags hanging at its sides, a rope halter and
// a small bell at its neck. It chews, swings its head slowly and flicks its tail now and then. Its coat is thicker
// and darker in winter. coat 0 sand, 1 brown, 2 pale.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'camel',
  version: 1,
  footprint: [1, 2],
  maxHeight: 1.0,
  budget: 700,
  sizeAs: 'free',
  params: {
    coat: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season'],
};

const COAT = [['#c8a070', '#a88050'], ['#8a6040', '#6a4830'], ['#e0d0b0', '#c0b090']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const [light, dark] = COAT[Math.round(p.coat)].map(c => mat(c));
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  const body = new THREE.Group();
  g.add(body);
  for (const sx of [-1, 1]) for (const z of [0.35, -0.35]) put(box(0.07, 0.5, 0.07, light), sx * 0.12, 0.25, z, body);
  const trunk = put(new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 6), light), 0, 0.6, 0, body);
  trunk.scale.set(0.8, 0.6, 1.8);
  trunk.castShadow = true;
  put(new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), light), 0, 0.78, -0.02, body).castShadow = true;
  // Saddle blanket over the hump
  const blanket = put(box(0.4, 0.02, 0.36, mat('#b8352c')), 0, 0.88, -0.02, body);
  blanket.castShadow = false;
  put(box(0.42, 0.03, 0.05, mat('#e2b23c')), 0, 0.87, -0.2, body);
  for (const sx of [-1, 1]) put(box(0.1, 0.22, 0.26, mat('#8a5a3a')), sx * 0.25, 0.72, -0.05, body); // saddle bags
  // Neck and head on a pivot
  const neck = put(new THREE.Group(), 0, 0.62, 0.38, body);
  const n = put(box(0.09, 0.36, 0.1, light), 0, 0.14, 0.1, neck);
  n.rotation.x = 0.55;
  const head = put(new THREE.Group(), 0, 0.29, 0.22, neck);
  put(box(0.1, 0.1, 0.22, light), 0, 0, 0.06, head);
  for (const sx of [-1, 1]) put(box(0.02, 0.04, 0.02, dark), sx * 0.04, 0.06, -0.03, head);
  const jaw = put(box(0.08, 0.03, 0.1, dark), 0, -0.05, 0.1, head);
  put(box(0.11, 0.015, 0.015, mat('#d8c9a0')), 0, 0, 0.14, head); // halter
  put(new THREE.Mesh(new THREE.SphereGeometry(0.02, 5, 4), mat('#c9a24a')), 0, -0.05, -0.02, neck);
  const tail = put(box(0.02, 0.2, 0.02, dark), 0, 0.52, -0.43, body);
  g.userData = { neck, jaw, tail, light, dark, trunk, t: 0, summer: light, winter: dark };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season !== undefined) u.trunk.material = s.season === 'winter' ? u.winter : u.summer;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.neck.rotation.y = Math.sin(u.t * 0.3) * 0.4;
  u.jaw.position.x = Math.sin(u.t * 5) * 0.01;
  u.tail.rotation.z = u.t % 6 < 0.6 ? Math.sin(u.t * 18) * 0.4 : 0;
}
