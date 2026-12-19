// Part: radar tower (radar-tower@1)
// 1×1 cells. A lattice mast on a concrete pad with a wide curved radar dish on top that turns round and round, a
// small equipment hut at its foot and a red light on top that blinks after dark.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'radar-tower',
  version: 1,
  footprint: [1, 1],
  maxHeight: 2.2,
  budget: 600,
  sizeAs: 'free',
  listens: ['dayPhase'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const steel = mat('#d9dcdf'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  put(box(0.8, 0.05, 0.8, mat('#c9c4ba')), 0, 0.025, 0).receiveShadow = true;
  // A four-sided tapering lattice mast, with service rings at three heights
  const mast = put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.2, 1.7, 4, 1, true), steel), 0, 0.9, 0);
  mast.rotation.y = Math.PI / 4;
  mast.castShadow = true;
  for (const y of [0.55, 1.05, 1.5]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.2 - y * 0.075, 0.2 - y * 0.075, 0.03, 8), dark), 0, y, 0);
  put(box(0.3, 0.26, 0.26, mat('wall')), 0.22, 0.18, 0.22); // equipment hut
  put(box(0.08, 0.12, 0.01, mat('door')), 0.22, 0.11, 0.355);
  // The dish turns on top
  const head = put(new THREE.Group(), 0, 1.78, 0);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.12, 8), dark), 0, 0, 0, head);
  const dish = put(box(0.7, 0.24, 0.04, steel), 0, 0.12, 0.1, head);
  dish.rotation.x = -0.2;
  put(box(0.04, 0.04, 0.14, dark), 0, 0.08, 0.02, head);
  const light = put(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), mat('signalRed')), 0, 1.86, 0);
  g.userData = { head, light, t: 0, night: false, off: mat('signalRed'), on: mat('#ff5a4a', { emissive: new THREE.Color('#ff3a2a'), emissiveIntensity: 1.4 }) };
  return g;
}

export function react(obj, s) {
  if (s.dayPhase !== undefined) obj.userData.night = s.dayPhase !== 'day';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.head.rotation.y = u.t * 0.9;
  u.light.material = u.night && Math.floor(u.t * 1.2) % 2 === 0 ? u.on : u.off;
}
