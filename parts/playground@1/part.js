// Part: neighborhood playground (playground@1)
// 2×2 cells. A sand lot inside a low concrete curb with a slide (a ladder up to a little platform and a sloping
// chute), a two-seat swing on an A-frame and a seesaw. The slide comes in three colors. Snow covers the sand in
// winter.
export const meta = {
  name: 'playground',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.1,
  budget: 1000,
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season', 'weather'],
};

const SLIDES = ['#d8453a', '#e0b23a', '#3f7fb8'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const steel = mat('#8a8f93'), concrete = mat('#a8a39a');
  const paint = mat(SLIDES[Math.max(0, Math.min(2, Math.round(p.paint)))]);
  put(box(1.84, 0.04, 1.84, mat('#d8c08a')), 0, 0.02, 0);
  for (const s of [-1, 1]) {
    put(box(1.94, 0.07, 0.05, concrete), 0, 0.035, s * 0.945);
    put(box(0.05, 0.07, 1.84, concrete), s * 0.945, 0.035, 0);
  }
  // Slide: four posts, a platform, a ladder behind and a chute down toward the front
  const SX = -0.45, SZ = -0.35, PY = 0.6;
  for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) put(box(0.03, PY - 0.04, 0.03, steel), SX + x, 0.04 + (PY - 0.04) / 2, SZ + z);
  put(box(0.3, 0.04, 0.3, paint), SX, PY, SZ);
  const lt = Math.atan2(0.3, PY);
  for (const x of [-0.1, 0.1]) {
    const r = put(box(0.025, 0.67, 0.025, steel), SX + x, 0.04 + (PY - 0.04) / 2, SZ - 0.15 - 0.15);
    r.rotation.x = lt;
  }
  for (let k = 1; k <= 4; k++) {
    const t = k / 5;
    put(box(0.22, 0.02, 0.02, steel), SX, 0.04 + t * (PY - 0.04), SZ - 0.45 + t * 0.3);
  }
  const ct = Math.atan2(0.54, 0.65), cl = Math.hypot(0.54, 0.65);
  const chute = put(box(0.22, 0.03, cl, paint), SX, (PY + 0.06) / 2, (SZ + 0.15 + 0.45) / 2);
  chute.rotation.x = ct;
  for (const x of [-0.11, 0.11]) {
    const side = put(box(0.02, 0.06, cl, paint), SX + x, (PY + 0.06) / 2 + 0.03, (SZ + 0.15 + 0.45) / 2);
    side.rotation.x = ct;
  }
  // Swing: an A-frame with a top bar, two chains each and two seats
  const WX0 = 0.08, WX1 = 0.88, WZ = -0.3, TY = 0.95;
  put(box(WX1 - WX0 + 0.04, 0.05, 0.05, steel), (WX0 + WX1) / 2, TY, WZ);
  const lg = Math.atan2(0.25, TY - 0.04), ll = Math.hypot(0.25, TY - 0.04);
  for (const x of [WX0, WX1]) for (const s of [-1, 1]) {
    const leg = put(box(0.035, ll, 0.035, steel), x, (TY + 0.04) / 2, WZ + s * 0.125);
    leg.rotation.x = -s * lg;
  }
  for (const x of [0.28, 0.68]) {
    for (const dx of [-0.07, 0.07]) put(box(0.012, 0.64, 0.012, steel), x + dx, 0.31 + 0.32, WZ);
    put(box(0.18, 0.025, 0.1, paint), x, 0.3, WZ);
  }
  // Seesaw on a small pivot
  put(box(0.08, 0.14, 0.08, steel), 0.25, 0.11, 0.55);
  const plank = put(box(0.9, 0.04, 0.12, paint), 0.25, 0.2, 0.55);
  plank.rotation.z = 0.15;
  const snow = put(box(1.82, 0.02, 1.82, mat('snow')), 0, 0.05, 0);
  snow.visible = false;
  g.userData = { snow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
