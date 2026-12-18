// Part: mushroom-house (mushroom-house@1)
// 2×2 cells. A little house inside a giant mushroom: a fat cream stem with a round wooden door, two round windows
// and a crooked stovepipe, under a wide domed cap with pale spots, a ring of gills underneath and a few small
// mushrooms and a stepping-stone path at its foot. People live here (does 'home'). The windows glow after dark.
// cap: 0 red, 1 brown, 2 blue.
export const meta = {
  name: 'mushroom-house',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2.6,
  budget: 1400,
  params: {
    cap: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase'],
  does: ['home'],
};

const CAPS = [['#c2413a', '#f3ead8'], ['#8a5a36', '#e8d7b8'], ['#3f6fa8', '#e6eef6']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const C = CAPS[Math.max(0, Math.min(2, Math.round((p && p.cap) || 0)))];
  const g = new THREE.Group();
  const stem = mat('#ece1c8'), stemDark = mat('#d8cbad'), wood = mat('#7a5434'), gill = mat('#cdbb98');
  const cap = mat(C[0]), spot = mat(C[1]), path = mat('#a19b90'), iron = mat('#4a4642');
  const win = new THREE.MeshStandardMaterial({ color: '#4a3d2c', emissive: '#ffc766', emissiveIntensity: 0, roughness: 0.6, flatShading: true });
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const cyl = (r0, r1, h, m, n = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m);
  // Stem: wider at the foot, slightly bulging
  put(cyl(0.62, 0.74, 0.4, stemDark, 12), 0, 0.2, 0).receiveShadow = true;
  put(cyl(0.58, 0.64, 1.0, stem, 12), 0, 0.9, 0);
  // Door: a round-topped plank door with a ring handle
  put(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.06), wood), 0, 0.33, 0.66);
  put(cyl(0.17, 0.17, 0.06, wood, 10), 0, 0.54, 0.66).rotation.x = Math.PI / 2;
  put(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 4, 8), iron), 0.1, 0.36, 0.7);
  // Round windows
  for (const [a, y] of [[0.75, 0.95], [-0.95, 1.05]]) {
    const w = put(cyl(0.1, 0.1, 0.06, win, 10), Math.sin(a) * 0.6, y, Math.cos(a) * 0.6);
    w.rotation.set(Math.PI / 2, 0, -a);
    w.rotation.order = 'YXZ';
    w.rotation.y = a;
  }
  // Cap: a wide dome with a soft rim and gills under it
  put(cyl(0.92, 0.6, 0.1, gill, 14), 0, 1.4, 0);
  const dome = put(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.95, 0.7, 0.95), cap), 0, 1.42, 0);
  dome.receiveShadow = true;
  put(new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.05, 4, 14).rotateX(Math.PI / 2), cap), 0, 1.44, 0);
  // Pale spots set into the dome
  const spots = [[0, 0.95, 0.18], [0.9, 0.55, 0.13], [2.1, 0.45, 0.15], [3.3, 0.6, 0.12], [4.4, 0.5, 0.14], [5.4, 0.7, 0.1], [1.5, 0.85, 0.1], [3.9, 0.9, 0.11]];
  for (const [a, e, r] of spots) {
    const el = 0.4 + e * 0.8;
    const x = Math.sin(a) * Math.cos(el) * 0.95, z = Math.cos(a) * Math.cos(el) * 0.95, y = Math.sin(el) * 0.7;
    put(new THREE.Mesh(new THREE.SphereGeometry(r, 6, 3).scale(1, 0.4, 1), spot), x * 1.0, 1.42 + y, z).lookAt(x * 3, 1.42 + y * 3, z * 3);
  }
  // A crooked stovepipe through the cap
  put(cyl(0.05, 0.05, 0.5, iron, 6), -0.5, 2.0, -0.35).rotation.z = 0.15;
  put(cyl(0.08, 0.06, 0.06, iron, 6), -0.54, 2.26, -0.35);
  // Little mushrooms and stepping stones at the foot
  for (const [x, z, s] of [[0.75, 0.45, 1], [-0.72, 0.6, 0.8], [0.6, -0.72, 0.7]]) {
    put(cyl(0.03 * s, 0.04 * s, 0.14 * s, stem, 6), x, 0.07 * s, z);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.09 * s, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), cap), x, 0.13 * s, z);
  }
  for (const [x, z] of [[0, 0.8], [0.07, 0.9]]) put(cyl(0.07, 0.08, 0.03, path, 7), x, 0.015, z);
  g.userData = { win };
  return g;
}

export function react(obj, s) {
  if (!s.dayPhase) return;
  obj.userData.win.emissiveIntensity = s.dayPhase === 'night' ? 1.4 : s.dayPhase === 'day' ? 0 : 0.8;
}
