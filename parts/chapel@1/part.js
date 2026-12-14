// Part: village chapel (chapel@1)
// 2×2 cells. A small stone chapel: a nave with a steep slate roof and narrow windows, and a square bell tower at the
// front with an open belfry, a pointed roof and a round-arched door. The bell swings and rings at six in the morning,
// at noon and at six in the evening. Candlelight in the windows after dark and on dark rainy or foggy days. Snow on
// the roofs in winter. No crosses, emblems or writing. stone 0 grey, 1 honey sandstone.
export const meta = {
  name: 'chapel',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2.4,
  budget: 1300,
  params: {
    stone: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['time', 'dayPhase', 'season', 'weather'],
};

const STONES = ['#9a958c', '#c4a878'];
const RINGS = [6, 12, 18];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  const stone = mat(STONES[Math.max(0, Math.min(1, Math.round(p.stone)))]), slate = mat('#55595f'), dark = mat('#4a3426');
  const glow = new THREE.MeshStandardMaterial({ color: '#5a4630', emissive: '#ffcf7a', emissiveIntensity: 0, roughness: 0.8, flatShading: true });
  // Paved yard
  put(box(1.96, 0.02, 1.96, mat('path')), 0, 0.01, 0).receiveShadow = true;
  // Nave and its steep roof (two slopes meeting at the ridge)
  const NZ0 = -0.88, NZ1 = 0.4, NW = 0.9, NH = 0.8;
  put(box(NW, NH, NZ1 - NZ0, stone), 0, 0.02 + NH / 2, (NZ0 + NZ1) / 2).castShadow = true;
  const snows = [];
  for (const sx of [-1, 1]) {
    const r = put(box(0.62, 0.05, NZ1 - NZ0 + 0.08, slate), sx * 0.24, NH + 0.24, (NZ0 + NZ1) / 2);
    r.rotation.z = -sx * 0.85;
    r.castShadow = true;
    const s = put(box(0.56, 0.03, NZ1 - NZ0, mat('snow')), sx * 0.24, NH + 0.27, (NZ0 + NZ1) / 2);
    s.rotation.z = -sx * 0.85;
    s.visible = false;
    snows.push(s);
  }
  put(box(0.66, 0.4, 0.04, stone), 0, NH + 0.2, NZ0 + 0.02);
  // Narrow windows down both sides and at the back
  for (const sx of [-1, 1]) for (const z of [-0.6, -0.25, 0.1]) put(box(0.012, 0.3, 0.1, glow), sx * (NW / 2 + 0.006), 0.42, z);
  put(box(0.12, 0.3, 0.012, glow), 0, 0.5, NZ0 - 0.006);
  // Bell tower at the front
  const TW = 0.56, TZ = 0.66, TH = 1.35;
  put(box(TW, TH, TW, stone), 0, 0.02 + TH / 2, TZ).castShadow = true;
  put(box(0.22, 0.38, 0.012, dark), 0, 0.21, TZ + TW / 2 + 0.006);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 10, 1, false, 0, Math.PI), dark), 0, 0.4, TZ + TW / 2 + 0.006).rotation.x = Math.PI / 2;
  put(box(0.1, 0.18, 0.012, glow), 0, 0.85, TZ + TW / 2 + 0.006);
  // Open belfry: four corner piers, a cap and the pointed roof
  const BY = 0.02 + TH;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.09, 0.36, 0.09, stone), sx * (TW / 2 - 0.045), BY + 0.18, TZ + sz * (TW / 2 - 0.045));
  put(box(TW + 0.04, 0.06, TW + 0.04, stone), 0, BY + 0.39, TZ);
  const spire = put(new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.6, 4), slate), 0, BY + 0.72, TZ);
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  const spireSnow = put(new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.3, 4), mat('snow')), 0, BY + 0.6, TZ);
  spireSnow.rotation.y = Math.PI / 4;
  spireSnow.visible = false;
  snows.push(spireSnow);
  // The bell on its beam
  put(box(TW - 0.04, 0.04, 0.04, dark), 0, BY + 0.32, TZ);
  const bell = put(new THREE.Group(), 0, BY + 0.31, TZ);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.16, 10), mat('#a67c3a')), 0, -0.09, 0, bell);
  g.userData = { glow, snows, bell, t: 0, time: 12, ringing: false, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (Number.isFinite(s.time)) u.time = s.time;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.ringing = RINGS.includes(Math.floor(u.time));
  if (!u.ringing) u.bell.rotation.x = 0;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = dark ? 1.0 : 0;
  for (const s of u.snows) s.visible = u.season === 'winter' || u.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  if (!u.ringing) return;
  u.t += dt;
  u.bell.rotation.x = Math.sin(u.t * 3.2) * 0.6;
}
