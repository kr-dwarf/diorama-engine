// Part: street tent bar (pojangmacha@1)
// 1×1 cell. A small orange tarp tent on a pole frame, open at the front, with a counter and a pot inside, a bare
// bulb under the roof and three round stools out front. It opens in the evening (17:00 to 3:00): then the bulb
// glows and the tarp shines warm from inside. Snow on the roof in winter. No signs or text.
export const meta = {
  name: 'pojangmacha',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.0,
  budget: 500,
  params: {},
  listens: ['dayPhase', 'time', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const tarp = new THREE.MeshStandardMaterial({ color: '#e0782f', emissive: '#ff9a3c', emissiveIntensity: 0, roughness: 0.8, flatShading: true });
  const bulb = new THREE.MeshStandardMaterial({ color: '#d8d2bf', emissive: '#ffd27a', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const pole = mat('#8a8f93');
  const X = 0.38, Z0 = -0.36, Z1 = 0.22, TOP = 0.72;
  for (const x of [-X, X]) for (const z of [Z0, Z1]) put(box(0.03, TOP, 0.03, pole), x, TOP / 2, z);
  // Tarp walls on the back and both sides, the front flap rolled up under the roof
  put(box(2 * X + 0.03, TOP - 0.1, 0.02, tarp), 0, 0.1 + (TOP - 0.1) / 2, Z0);
  for (const x of [-X, X]) put(box(0.02, TOP - 0.1, Z1 - Z0, tarp), x, 0.1 + (TOP - 0.1) / 2, (Z0 + Z1) / 2);
  put(box(2 * X + 0.03, 0.06, 0.06, tarp), 0, TOP - 0.05, Z1);
  // A low ridged roof
  const roof = put(box(2 * X + 0.1, 0.04, Z1 - Z0 + 0.1, tarp), 0, TOP + 0.02, (Z0 + Z1) / 2);
  roof.castShadow = true;
  put(box(2 * X + 0.1, 0.06, 0.08, tarp), 0, TOP + 0.07, (Z0 + Z1) / 2);
  const snow = put(box(2 * X + 0.06, 0.03, Z1 - Z0 + 0.06, mat('snow')), 0, TOP + 0.055, (Z0 + Z1) / 2);
  snow.visible = false;
  // Counter with a pot, and a bulb hanging from the roof
  put(box(0.6, 0.32, 0.22, mat('#b8b2a6')), 0, 0.16, Z0 + 0.13);
  put(box(0.64, 0.03, 0.26, mat('#7a5a3c')), 0, 0.335, Z0 + 0.13);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.08, 8), mat('#9aa0a4')), -0.15, 0.39, Z0 + 0.13);
  put(box(0.01, 0.1, 0.01, mat('#2c2c2e')), 0.05, TOP - 0.05, -0.04);
  put(box(0.05, 0.06, 0.05, bulb), 0.05, TOP - 0.13, -0.04);
  // Round stools out front
  for (const x of [-0.26, 0, 0.26]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.18, 8), mat('#3f7fb8')), x, 0.09, 0.36);
  g.userData = { tarp, bulb, snow, time: 12, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (Number.isFinite(s.time)) u.time = s.time;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const open = u.time >= 17 || u.time < 3;
  u.bulb.emissiveIntensity = open ? 1.5 : 0;
  u.tarp.emissiveIntensity = open && u.phase !== 'day' ? 0.35 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
