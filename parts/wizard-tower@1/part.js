// Part: wizard-tower (wizard-tower@1)
// 2×2 cells. A tall round tower of grey fieldstone for a wizard: a wider stepped foot, an arched wooden door with
// iron straps, small deep windows climbing the wall, a little wooden balcony near the top, and a steep pointed
// slate roof with a thin spire. A glowing orb floats above the spire and bobs slowly. Wizards work here (does
// 'work', jobs: wizard): one out in front, the others inside. The windows and the orb glow after dark.
// roof: 0 deep blue, 1 plum, 2 moss green.
export const meta = {
  name: 'wizard-tower',
  version: 1,
  footprint: [2, 2],
  maxHeight: 4.6,
  budget: 1800,
  params: {
    roof: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
  does: ['work'],
  jobs: ['wizard'],
};

const ROOFS = [['#3a4f86', '#2e3f6c'], ['#6b3d74', '#55305d'], ['#4d6b47', '#3e5739']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const R = ROOFS[Math.max(0, Math.min(2, Math.round((p && p.roof) || 0)))];
  const g = new THREE.Group();
  const stone = mat('#9a948a'), stoneDark = mat('#7f796f'), wood = mat('#6b4a2e'), iron = mat('#3b3a38');
  const roof = mat(R[0]), roofDark = mat(R[1]);
  const win = new THREE.MeshStandardMaterial({ color: '#3b3226', emissive: '#ffc766', emissiveIntensity: 0, roughness: 0.6, flatShading: true });
  const orb = new THREE.MeshStandardMaterial({ color: '#bfe8ff', emissive: '#6cc8ff', emissiveIntensity: 0.5, roughness: 0.3, flatShading: true });
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cyl = (r0, r1, h, m, n = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m);
  // Foot and body
  put(cyl(0.86, 0.92, 0.22, stoneDark, 12), 0, 0.11, 0).receiveShadow = true;
  put(cyl(0.7, 0.78, 0.5, stone, 12), 0, 0.47, 0);
  put(cyl(0.62, 0.7, 2.1, stone, 12), 0, 1.77, 0);
  put(cyl(0.72, 0.66, 0.14, stoneDark, 12), 0, 2.86, 0);
  // Stone courses: a few darker bands
  for (const y of [1.1, 1.75, 2.4]) put(cyl(0.68 - (y - 0.7) * 0.03, 0.69 - (y - 0.7) * 0.03, 0.05, stoneDark, 12), 0, y, 0);
  // The door: arched, with iron straps and a step
  put(box(0.38, 0.6, 0.06, wood), 0, 0.5, 0.76);
  put(cyl(0.19, 0.19, 0.06, wood, 8), 0, 0.8, 0.76).rotation.x = Math.PI / 2;
  for (const y of [0.35, 0.6]) put(box(0.4, 0.035, 0.07, iron), 0, y, 0.77);
  put(box(0.5, 0.06, 0.2, stoneDark), 0, 0.25, 0.84);
  // Windows climbing round the wall
  const wins = [[0.3, 1.3], [-0.9, 1.75], [1.9, 2.15], [0.9, 2.55], [-2.2, 1.05]];
  for (const [a, y] of wins) {
    const w = put(box(0.12, 0.2, 0.06, win), Math.sin(a) * 0.66, y, Math.cos(a) * 0.66);
    w.rotation.y = a;
  }
  // Balcony: a plank deck on brackets and a low rail
  const bal = new THREE.Group();
  bal.position.set(0, 2.7, 0);
  bal.rotation.y = 0.7;
  g.add(bal);
  put(box(0.5, 0.05, 0.3, wood), 0, 0, 0.8, bal);
  put(box(0.5, 0.18, 0.03, wood), 0, 0.1, 0.94, bal);
  for (const sx of [-0.2, 0.2]) put(box(0.04, 0.2, 0.04, wood), sx, -0.12, 0.72, bal);
  // Roof: a steep cone with a flared lower ring, the spire and the floating orb
  put(cyl(0.82, 0.82, 0.08, roofDark, 12), 0, 2.97, 0);
  put(new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.25, 12), roof), 0, 3.62, 0);
  put(cyl(0.02, 0.03, 0.4, iron, 5), 0, 4.35, 0);
  const ball = put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 1), orb), 0, 4.48, 0);
  g.userData = { win, orb, ball, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'fog' || u.weather === 'rain';
  u.win.emissiveIntensity = u.phase === 'night' ? 1.5 : dark ? 0.8 : 0;
  u.orb.emissiveIntensity = u.phase === 'night' ? 2.2 : dark ? 1.4 : 0.5;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u || !u.ball) return;
  u.ball.position.y = 4.48 + Math.sin(t * 1.4) * 0.03;
  u.ball.rotation.y = t * 0.8;
}
