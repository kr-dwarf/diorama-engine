// Part: village gatehouse (gatehouse@1)
// 2×1 cells. Two square stone towers joined over a gateway by a wall walk with battlements, and an iron-shod wooden
// portcullis in the gateway. The portcullis rises in the morning and comes down slowly at dusk, and torches on the
// tower fronts burn after dark. Snow on the battlements in winter. No banners or emblems.
// stone 0 grey, 1 honey sandstone.
export const meta = {
  name: 'gatehouse',
  version: 1,
  footprint: [2, 1],
  maxHeight: 2.0,
  budget: 1200,
  params: {
    stone: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const STONES = ['#9a958c', '#c4a878'];
const GATE = 0.84, LIFT = 0.56;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  const stone = mat(STONES[Math.max(0, Math.min(1, Math.round(p.stone)))]), wood = mat('#5b4634'), iron = mat('#3c3d40');
  // Cobbles through the gateway
  put(box(GATE + 0.02, 0.02, 0.96, mat('path')), 0, 0.01, 0).receiveShadow = true;
  // Two towers
  const TW = 0.56, TH = 1.6, TX = GATE / 2 + TW / 2;
  for (const sx of [-1, 1]) {
    put(box(TW, TH, 0.9, stone), sx * TX, TH / 2, 0).castShadow = true;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(box(0.12, 0.16, 0.12, stone), sx * TX + dx * 0.22, TH + 0.08, dz * 0.39);
    put(box(0.04, 0.2, 0.012, mat('#2a2a2a')), sx * TX, 1.05, 0.456);
  }
  // Arch and wall walk over the gate, with battlements
  const AY = 0.82;
  put(box(GATE + 0.02, 0.6, 0.8, stone), 0, AY + 0.3, 0).castShadow = true;
  for (const x of [-0.3, 0, 0.3]) for (const z of [-0.34, 0.34]) put(box(0.12, 0.14, 0.1, stone), x, AY + 0.67, z);
  // Snow on the tower tops and the walk
  const snows = [];
  for (const [x, w] of [[-TX, TW - 0.02], [0, GATE], [TX, TW - 0.02]]) {
    const s = put(box(w, 0.03, 0.76, mat('snow')), x, x === 0 ? AY + 0.615 : TH + 0.015, 0);
    s.visible = false;
    snows.push(s);
  }
  // Portcullis: a lattice of timber and iron that slides up into the arch
  const gate = put(new THREE.Group(), 0, 0, 0.3);
  for (let i = 0; i < 6; i++) put(box(0.04, 0.82, 0.04, wood), -0.35 + i * 0.14, 0.41, 0, gate);
  for (const y of [0.2, 0.45, 0.7]) put(box(GATE + 0.04, 0.04, 0.04, iron), 0, y, 0, gate);
  for (let i = 0; i < 6; i++) put(new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 4), iron), -0.35 + i * 0.14, -0.02 + 0.03, 0, gate);
  // Torches on the tower fronts
  const flame = new THREE.MeshStandardMaterial({ color: '#8a3a12', emissive: '#ffa64a', emissiveIntensity: 0, roughness: 0.8, flatShading: true });
  for (const sx of [-1, 1]) {
    put(box(0.03, 0.16, 0.03, wood), sx * (GATE / 2 + 0.08), 0.78, 0.47);
    put(box(0.05, 0.07, 0.05, flame), sx * (GATE / 2 + 0.08), 0.89, 0.47);
  }
  g.userData = { gate, flame, snows, lift: LIFT, target: LIFT, phase: 'day', season: 'summer', weather: 'clear' };
  gate.position.y = LIFT;
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const open = u.phase === 'day' || u.phase === 'dawn';
  u.target = open ? LIFT : 0;
  u.flame.emissiveIntensity = open ? 0 : 1.4;
  for (const s of u.snows) s.visible = u.season === 'winter' || u.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  const d = u.target - u.lift;
  if (Math.abs(d) < 1e-4) return;
  u.lift += Math.sign(d) * Math.min(Math.abs(d), dt * 0.25);
  u.gate.position.y = u.lift;
}
