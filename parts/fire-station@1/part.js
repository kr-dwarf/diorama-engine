// Part: fire station (fire-station@1)
// 2×2 cells. A two-storey town fire station in red and white: two tall garage doors on the ground floor, a band of
// windows above, a square hose-drying tower at one side and a small red fire engine parked on the apron. The
// windows and the door lamps glow after dark and in rain or fog. Snow on the roofs in winter. No crest, no text.
export const meta = {
  name: 'fire-station',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2.5,
  budget: 1400,
  params: {},
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const red = mat('#c8382f');
  const white = mat('#f2f1ec');
  const glow = new THREE.MeshStandardMaterial({ color: '#3b4a5c', emissive: '#ffd27a', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  const snows = [];
  // Concrete apron
  put(box(1.96, 0.02, 1.96, mat('#bdbab2')), 0, 0.01, 0).receiveShadow = true;
  // Main block: ground floor in red, upper floor in white
  const X0 = -0.95, X1 = 0.45, Z0 = -0.95, Z1 = 0.0;
  const W = X1 - X0, D = Z1 - Z0, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
  put(box(W, 0.8, D, red), cx, 0.42, cz).castShadow = true;
  put(box(W, 0.6, D, white), cx, 1.12, cz).castShadow = true;
  put(box(W + 0.06, 0.05, D + 0.06, mat('#9aa0a4')), cx, 1.445, cz);
  snows.push(put(box(W, 0.04, D, mat('snow')), cx, 1.49, cz));
  // Two garage doors with ribs, and a lamp over each
  const fz = Z1 + 0.006;
  for (const x of [cx - 0.34, cx + 0.34]) {
    put(box(0.56, 0.64, 0.012, mat('#d9dcd8')), x, 0.34, fz);
    for (let i = 0; i < 5; i++) put(box(0.56, 0.015, 0.016, mat('#aab0b4')), x, 0.1 + i * 0.12, fz + 0.004);
    put(box(0.08, 0.05, 0.04, glow), x, 0.72, fz + 0.02);
  }
  // Window band upstairs
  for (const x of [cx - 0.5, cx - 0.17, cx + 0.17, cx + 0.5]) put(box(0.24, 0.26, 0.012, glow), x, 1.14, fz);
  // Hose tower at the side
  const TX = 0.7, TZ = -0.6;
  put(box(0.4, 2.2, 0.4, red), TX, 1.12, TZ).castShadow = true;
  for (const y of [0.9, 1.5, 1.95]) put(box(0.14, 0.2, 0.012, glow), TX, y, TZ + 0.206);
  put(box(0.48, 0.06, 0.48, white), TX, 2.25, TZ);
  put(box(0.3, 0.12, 0.3, white), TX, 2.34, TZ);
  snows.push(put(box(0.44, 0.04, 0.44, mat('snow')), TX, 2.3, TZ));
  // A fire engine parked on the apron in front of the left door
  const EX = cx - 0.34, EZ = 0.5;
  put(box(0.36, 0.22, 0.8, red), EX, 0.17, EZ).castShadow = true;
  put(box(0.34, 0.16, 0.24, red), EX, 0.36, EZ + 0.26);
  put(box(0.3, 0.1, 0.012, mat('glass')), EX, 0.38, EZ + 0.386);
  put(box(0.3, 0.04, 0.5, mat('#c9ccc8')), EX, 0.3, EZ - 0.1);
  put(box(0.14, 0.04, 0.06, mat('#3f7fd0')), EX, 0.46, EZ + 0.26);
  for (const z of [EZ - 0.26, EZ + 0.24]) for (const x of [EX - 0.19, EX + 0.19]) {
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10).rotateZ(Math.PI / 2), mat('#2b2f33')), x, 0.07, z);
  }
  g.userData = { glow, snows, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = dark ? 1.2 : 0;
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = snowy;
}
