// Part: guard post (guard-post@1)
// 1×1 cell. A small sentry booth with windows all round and a flat roof, and beside it a short barrier arm painted in
// red and white bands that lifts now and then and comes down again. No sign, crest, number or lettering. Soldiers work
// here (does 'work', jobs: soldier): one stands guard in front. A lamp over the door and the windows glow after dark
// and in fog. Snow on the roof in winter.
export const meta = {
  name: 'guard-post',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.7,
  budget: 700,
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work'],
  jobs: ['soldier'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wall = mat('#d9d4c4'), roofM = mat('#4f5848'), dark = mat('#3a3d38'), slab = mat('#a7a39a'), red = mat('#b8332a'), white = mat('#efede6');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const glass = new THREE.MeshStandardMaterial({ color: '#4a5458', emissive: '#ffe2a8', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  const lamp = new THREE.MeshStandardMaterial({ color: '#d8d2c4', emissive: '#fff0c8', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  put(box(0.94, 0.03, 0.94, slab), 0, 0.015, 0).receiveShadow = true;
  // The booth: a low wall, a band of windows, a flat roof with an overhang
  const BX = -0.22, BZ = -0.1;
  put(box(0.42, 0.22, 0.42, wall), BX, 0.14, BZ).castShadow = true;
  for (const [x, z, w, d] of [[BX, BZ + 0.211, 0.34, 0.01], [BX, BZ - 0.211, 0.34, 0.01], [BX + 0.211, BZ, 0.01, 0.34], [BX - 0.211, BZ, 0.01, 0.34]]) put(box(w, 0.16, d, glass), x, 0.33, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.04, 0.17, 0.04, wall), BX + sx * 0.19, 0.335, BZ + sz * 0.19);
  put(box(0.5, 0.05, 0.5, roofM), BX, 0.44, BZ).castShadow = true;
  put(box(0.08, 0.04, 0.05, lamp), BX, 0.39, BZ + 0.24);
  put(box(0.12, 0.2, 0.01, dark), BX + 0.211 + 0.005, 0.15, BZ + 0.05).rotation.y = Math.PI / 2;
  const snow = put(box(0.48, 0.02, 0.48, mat('#f4f6f8')), BX, 0.475, BZ);
  snow.visible = false;
  // The barrier: a post with a counterweight and a banded arm hinged at the post, along the front of the cell
  put(box(0.08, 0.26, 0.08, dark), 0.04, 0.16, 0.34);
  const arm = put(new THREE.Group(), 0.04, 0.27, 0.34);
  for (let i = 0; i < 4; i++) put(box(0.095, 0.035, 0.035, i % 2 ? white : red), 0.06 + i * 0.095, 0, 0, arm);
  put(box(0.08, 0.06, 0.05, dark), -0.06, 0, 0, arm);
  put(box(0.04, 0.25, 0.04, dark), 0.44, 0.125, 0.34); // the rest it comes down on
  g.userData = { glass, lamp, snow, arm, t: 0, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const on = u.phase !== 'day' || u.weather === 'fog';
  u.glass.emissiveIntensity = on ? 0.8 : 0;
  u.lamp.emissiveIntensity = on ? 1.4 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}

// The arm lifts for a few seconds in every twenty, smoothly
export function tick(obj, dt) {
  const u = obj.userData;
  u.t = (u.t + dt) % 20;
  const t = u.t;
  const up = t < 14 ? 0 : t < 15 ? t - 14 : t < 18 ? 1 : t < 19 ? 19 - t : 0;
  u.arm.rotation.z = up * up * (3 - 2 * up) * 1.35;
}
