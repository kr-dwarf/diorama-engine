// Part: neighborhood bathhouse of the 1980s (bathhouse@1)
// 2×2 cells. A two-storey red-brick public bath with light mortar bands, a flat roof with a low parapet, a blank
// sign board on the roof edge (no name or symbol), a round blue water tank and a tall round brick chimney at the
// back. Open from 5:00 to 21:00: its windows glow after dark and in rain or fog while it is open. Snow on the roof
// in winter.
export const meta = {
  name: 'bathhouse',
  version: 1,
  footprint: [2, 2],
  maxHeight: 3.0,
  budget: 1200,
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'time', 'season', 'weather'],
};

const BRICKS = ['#9c4a38', '#8a5a44', '#b0684e'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const brick = mat(BRICKS[Math.max(0, Math.min(2, Math.round(p.paint)))]);
  const mortar = mat('#d8cfc0'), concrete = mat('#9b968c'), dark = mat('#4a4a4c');
  const glow = new THREE.MeshStandardMaterial({ color: '#a9c2cc', emissive: '#ffd58a', emissiveIntensity: 0, roughness: 0.25, flatShading: true });
  const W = 1.7, D = 1.3, CZ = -0.15, H = 1.5, B = 0.06;
  const F = CZ + D / 2, R = B + H;
  put(box(W + 0.06, B, D + 0.06, concrete), 0, B / 2, CZ);
  const body = put(box(W, H, D, brick), 0, B + H / 2, CZ);
  body.castShadow = true;
  body.receiveShadow = true;
  for (const y of [B + 0.73, R - 0.04]) put(box(W + 0.02, 0.05, D + 0.02, mortar), 0, y, CZ);
  put(box(W + 0.04, 0.06, D + 0.04, concrete), 0, R + 0.03, CZ);
  for (const s of [-1, 1]) put(box(0.05, 0.12, D, concrete), s * (W / 2 - 0.025), R + 0.12, CZ);
  put(box(W, 0.12, 0.05, concrete), 0, R + 0.12, CZ - D / 2 + 0.025);
  // Blank sign board standing on the front edge of the roof
  put(box(1.0, 0.3, 0.05, mat('#f4f2ec')), -0.2, R + 0.21, F - 0.04);
  put(box(1.06, 0.05, 0.06, mat('#3f7fb8')), -0.2, R + 0.085, F - 0.04);
  // Windows: four upstairs, two downstairs beside the door, and three on the right end
  for (const x of [-0.6, -0.2, 0.2, 0.6]) put(box(0.26, 0.32, 0.03, glow), x, B + 1.12, F + 0.01);
  for (const x of [-0.6, 0.6]) put(box(0.3, 0.3, 0.03, glow), x, B + 0.42, F + 0.01);
  for (const z of [-0.55, -0.15, 0.25]) put(box(0.03, 0.32, 0.24, glow), W / 2 + 0.01, B + 1.12, z);
  // Glass door under a small canopy, with a step
  put(box(0.5, 0.6, 0.03, glow), 0, B + 0.3, F + 0.01);
  put(box(0.04, 0.62, 0.04, mat('#9aa3a8')), 0, B + 0.31, F + 0.02);
  put(box(0.7, 0.04, 0.22, concrete), 0, B + 0.66, F + 0.11);
  put(box(0.6, 0.05, 0.14, concrete), 0, 0.025, F + 0.07);
  // Water tank on the roof and a tall round brick chimney at the back corner
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.26, 10), mat('#3f6fa8')), -0.5, R + 0.06 + 0.13, CZ - 0.25);
  const chimney = put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 2.75, 10), brick), 0.6, 2.75 / 2, -0.6);
  chimney.castShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.1, 10), dark), 0.6, 2.7, -0.6);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.06, 10), mortar), 0.6, 2.2, -0.6);
  const snow = put(box(W - 0.12, 0.04, D - 0.12, mat('snow')), 0, R + 0.08, CZ);
  snow.visible = false;
  g.userData = { glow, snow, time: 12, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (Number.isFinite(s.time)) u.time = s.time;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const open = u.time >= 5 && u.time < 21;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = open && dark ? 0.9 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
