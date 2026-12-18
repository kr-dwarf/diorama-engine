// Part: torch-statue (torch-statue@1)
// 2×2 cells. A tall statue in the manner of a famous harbour one: a robed figure in weathered green copper on a stone
// pedestal and stepped base, the right arm raising a torch high, the left holding a plain tablet against the body,
// a crown of rays on the head. No writing on the tablet or the pedestal. People come to see it (does 'visit') and
// tour guides work at its front corner (jobs: guide). The flame glows a little by day and brightly after dark, when
// the pedestal is lit too.
export const meta = {
  name: 'torch-statue',
  version: 1,
  footprint: [2, 2],
  maxHeight: 3.5,
  budget: 1600,
  params: {},
  listens: ['dayPhase', 'weather'],
  does: ['visit', 'work'],
  jobs: ['guide'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#b9b1a1', emissive: '#ffe6b0', emissiveIntensity: 0, roughness: 0.9, flatShading: true });
  const base = mat('#a39a89'), copper = mat('#7fae98'), copperDark = mat('#6a9884');
  const flame = new THREE.MeshStandardMaterial({ color: '#f2b04a', emissive: '#ffb347', emissiveIntensity: 0.4, roughness: 0.5, flatShading: true });
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cyl = (r0, r1, h, m, n = 8) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m);
  // Stepped base and pedestal
  put(box(1.9, 0.14, 1.9, base), 0, 0.07, 0).receiveShadow = true;
  put(box(1.5, 0.18, 1.5, base), 0, 0.23, 0);
  put(box(0.92, 0.1, 0.92, stone), 0, 0.37, 0);
  put(cyl(0.36, 0.42, 1.0, stone, 4), 0, 0.92, 0).rotation.y = Math.PI / 4;
  put(box(0.66, 0.08, 0.66, stone), 0, 1.46, 0);
  put(box(0.5, 0.1, 0.5, stone), 0, 1.55, 0);
  // The figure: a long robe falling in folds, a draped shoulder, the head and its crown of rays
  const Y = 1.6;
  put(cyl(0.12, 0.2, 0.78, copper, 10), 0, Y + 0.39, 0);
  for (let k = 0; k < 5; k++) put(box(0.03, 0.62, 0.03, copperDark), Math.cos(k * 1.26) * 0.165, Y + 0.33, Math.sin(k * 1.26) * 0.165 + 0.01).rotation.z = Math.cos(k * 1.26) * 0.12;
  put(cyl(0.11, 0.13, 0.32, copper, 8), 0, Y + 0.93, 0);
  put(box(0.3, 0.08, 0.2, copperDark), 0.02, Y + 1.06, 0).rotation.z = -0.25;
  put(cyl(0.035, 0.04, 0.06, copper, 6), 0, Y + 1.12, 0);
  put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), copper), 0, Y + 1.2, 0.01);
  put(cyl(0.075, 0.08, 0.035, copperDark, 8), 0, Y + 1.25, 0);
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI * 0.65 + k * Math.PI * 1.3 / 6;
    const ray = put(new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.11, 4), copper), Math.sin(a) * 0.09, Y + 1.3, Math.cos(a) * 0.09);
    ray.rotation.set(Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9);
  }
  // Right arm raised high with the torch; left arm bent, holding the tablet against the side
  const arm = new THREE.Group();
  arm.position.set(0.12, Y + 1.04, 0);
  arm.rotation.z = -0.18;
  g.add(arm);
  const up = cyl(0.035, 0.045, 0.42, copper, 6); up.position.y = 0.21; up.castShadow = true; arm.add(up);
  const hand = cyl(0.025, 0.03, 0.1, copperDark, 6); hand.position.y = 0.46; arm.add(hand);
  const cup = cyl(0.06, 0.035, 0.07, copperDark, 8); cup.position.y = 0.54; arm.add(cup);
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 6), flame); fire.position.y = 0.64; arm.add(fire);
  put(cyl(0.035, 0.04, 0.24, copper, 6), -0.13, Y + 0.9, 0.02).rotation.z = 0.25;
  const tab = put(box(0.06, 0.24, 0.16, copperDark), -0.19, Y + 0.82, 0.08);
  tab.rotation.set(0.15, 0, 0.12);
  g.userData = { stone, flame, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'fog';
  u.flame.emissiveIntensity = dark ? 1.6 : 0.4;
  u.stone.emissiveIntensity = u.phase === 'night' ? 0.28 : dark ? 0.12 : 0;
}
