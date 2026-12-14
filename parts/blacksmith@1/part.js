// Part: blacksmith's forge (blacksmith@1)
// 2×1 cells. An open-fronted forge: a back wall and two side walls of rough stone under a lean-to roof on two timber
// posts, a stone chimney, a hearth of glowing coals with leather bellows beside it, an anvil on a stump, a water
// trough and a rack of tongs and hammers on the wall. The coals flicker all day and glow brighter after dark. Snow on
// the roof in winter. roof 0 slate, 1 red tiles.
export const meta = {
  name: 'blacksmith',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.4,
  budget: 1100,
  params: {
    roof: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOFS = ['#5d6168', '#a5503a'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const stone = mat('#8f8a80'), dark = mat('#4a3426'), iron = mat('#3c3d40');
  const roofM = mat(ROOFS[Math.max(0, Math.min(1, Math.round(p.roof)))]);
  // Beaten earth floor
  put(box(1.96, 0.02, 0.96, mat('soil')), 0, 0.01, 0).receiveShadow = true;
  // Back and side walls
  put(box(1.9, 0.82, 0.12, stone), 0, 0.43, -0.41).castShadow = true;
  for (const x of [-0.89, 0.89]) put(box(0.12, 0.82, 0.5, stone), x, 0.43, -0.2);
  // Posts and the lean-to roof
  for (const x of [-0.84, 0.84]) put(box(0.07, 0.72, 0.07, dark), x, 0.38, 0.38);
  put(box(1.84, 0.06, 0.06, dark), 0, 0.76, 0.38);
  const roof = put(box(1.96, 0.05, 0.96, roofM), 0, 0.84, -0.02);
  roof.rotation.x = 0.12;
  roof.castShadow = true;
  const snow = put(box(1.88, 0.03, 0.88, mat('snow')), 0, 0.88, -0.02);
  snow.rotation.x = 0.12;
  snow.visible = false;
  // Chimney above the hearth
  put(box(0.3, 0.6, 0.22, stone), -0.55, 1.08, -0.36);
  // Hearth with its coals, and the bellows
  put(box(0.5, 0.3, 0.36, stone), -0.55, 0.17, -0.18);
  const glow = new THREE.MeshStandardMaterial({ color: '#7a2a12', emissive: '#ff6a1a', emissiveIntensity: 0.6, roughness: 0.8, flatShading: true });
  put(box(0.36, 0.04, 0.24, glow), -0.55, 0.34, -0.18);
  const bellows = put(box(0.22, 0.1, 0.3, mat('#6b4a2e')), -0.16, 0.22, -0.2);
  bellows.rotation.z = 0.25;
  put(box(0.04, 0.2, 0.04, dark), -0.1, 0.1, -0.2);
  // Anvil on a stump
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.2, 8), mat('#7a5a3e')), 0.15, 0.12, 0.12);
  put(box(0.2, 0.06, 0.08, iron), 0.15, 0.25, 0.12);
  put(box(0.08, 0.04, 0.06, iron), 0.15, 0.3, 0.12);
  // Water trough and a tool rack on the back wall
  put(box(0.42, 0.14, 0.2, mat('#7a5a3e')), 0.55, 0.09, -0.18);
  put(box(0.38, 0.02, 0.16, mat('water')), 0.55, 0.16, -0.18);
  put(box(0.5, 0.04, 0.04, dark), 0.45, 0.6, -0.33);
  for (const x of [0.28, 0.4, 0.52, 0.64]) put(box(0.02, 0.2, 0.02, iron), x, 0.49, -0.32);
  g.userData = { glow, snow, t: 0, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.base = u.phase === 'day' ? 0.6 : 1.5;
  u.glow.emissiveIntensity = u.base;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  const base = u.base || 0.6;
  u.glow.emissiveIntensity = base * (0.85 + 0.15 * Math.sin(u.t * 7) * Math.sin(u.t * 2.3));
}
