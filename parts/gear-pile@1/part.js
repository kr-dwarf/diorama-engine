// Part: fishing gear pile (gear-pile@1)
// 1×1 cells. What lies about on every small harbor's quay: a heap of nets with orange floats, a coiled rope, red
// rubber tubs stacked in a tower, white foam fish boxes, a folded blue tarp held down by a tyre, and a few traps.
// Snow on top of the heap in winter. net 0 green, 1 blue, 2 brick red.
export const meta = {
  name: 'gear-pile',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.6,
  budget: 800,
  params: {
    net: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season', 'weather'],
};

const NETS = ['#3e8a56', '#3b6fa8', '#a24a3a'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const netM = mat(NETS[Math.max(0, Math.min(2, Math.round(p.net)))]);
  // Concrete patch of quay
  put(box(0.96, 0.02, 0.96, mat('#bdbab1')), 0, 0.01, 0).receiveShadow = true;
  // Net heap and its floats
  const heap = put(new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), netM), -0.18, 0.13, -0.14);
  heap.scale.set(1.2, 0.55, 1);
  heap.castShadow = true;
  const fl = mat('#f08a2c');
  for (const [x, y, z] of [[-0.36, 0.1, -0.02], [-0.2, 0.22, -0.02], [-0.02, 0.12, -0.08], [-0.3, 0.2, -0.24], [-0.06, 0.18, -0.26]]) {
    put(new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), fl), x, y, z);
  }
  const heapSnow = put(new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mat('snow')), -0.18, 0.2, -0.14);
  heapSnow.scale.set(1.2, 0.35, 1);
  heapSnow.visible = false;
  // Coiled rope
  const rope = put(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 4, 12), mat('#d9c79a')), 0.2, 0.045, 0.24);
  rope.rotation.x = Math.PI / 2;
  // Tower of rubber tubs
  const tub = mat('#c8382e');
  for (let i = 0; i < 4; i++) put(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.1, 10), tub), 0.26, 0.07 + i * 0.07, -0.24);
  // Foam fish boxes
  const foam = mat('#f4f4f1');
  for (let i = 0; i < 3; i++) put(box(0.22, 0.09, 0.16, foam), 0.24, 0.065 + i * 0.09, 0.0);
  const boxSnow = put(box(0.22, 0.02, 0.16, mat('snow')), 0.24, 0.3, 0.0);
  boxSnow.visible = false;
  // Folded blue tarp with a tyre on it
  put(box(0.32, 0.05, 0.22, mat('#2f6fc0')), -0.18, 0.045, 0.28);
  const tyre = put(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.03, 4, 10), mat('#2b2b2d')), -0.18, 0.1, 0.28);
  tyre.rotation.x = Math.PI / 2;
  // Two crab traps
  for (const [x, z] of [[-0.38, 0.06], [0.0, 0.38]]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 8), mat('#5a7f8c')), x, 0.055, z);
  g.userData = { snows: [heapSnow, boxSnow], season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = snowy;
}
