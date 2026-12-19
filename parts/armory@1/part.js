// Part: armoury (armory@1)
// 2×2 cells. A squat one-floor concrete store with thick walls, a flat roof with a parapet, a heavy steel roll-up
// door at the front with yellow and black stripes either side, barred high windows, a lamp over the door and a
// camera box on the corner. No badge, number or lettering, and nothing shown inside. The lamp and the small windows
// glow after dark; snow lies on the roof in winter.
export const meta = {
  name: 'armory',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.5,
  budget: 800,
  sizeAs: 'building',
  floors: 1,
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const concrete = mat('#a9a69c'), dark = mat('metal'), steel = mat('#6e7378');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  const W = 1.7, D = 1.5, H = 1.15, z0 = -0.15;
  put(box(W, H, D, concrete), 0, H / 2, z0);
  put(box(W + 0.04, 0.12, D + 0.04, mat('#8f8c84')), 0, H + 0.06, z0);
  // Roll-up door with ribs and hazard stripes either side
  put(box(0.8, 0.8, 0.03, steel), 0, 0.4, z0 + D / 2 + 0.015);
  for (let i = 0; i < 6; i++) put(box(0.8, 0.015, 0.04, dark), 0, 0.1 + i * 0.13, z0 + D / 2 + 0.02);
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) put(box(0.08, 0.2, 0.02, mat(i % 2 ? '#2b2f33' : '#e2b23c')), sx * 0.48, 0.1 + i * 0.2, z0 + D / 2 + 0.01);
  // High barred windows on the sides
  const panes = [];
  for (const sx of [-1, 1]) for (const z of [-0.4, 0.25]) {
    panes.push(put(box(0.02, 0.14, 0.3, mat('glass')), sx * (W / 2 + 0.01), 0.92, z0 + z));
    for (let k = 0; k < 3; k++) put(box(0.025, 0.16, 0.015, dark), sx * (W / 2 + 0.02), 0.92, z0 + z - 0.1 + k * 0.1);
  }
  const lamp = put(box(0.14, 0.05, 0.08, mat('lampGlow')), 0, 0.92, z0 + D / 2 + 0.05);
  put(box(0.1, 0.07, 0.14, dark), W / 2 - 0.05, H - 0.1, z0 + D / 2 + 0.06); // camera box
  const snow = put(box(W - 0.06, 0.03, D - 0.06, mat('snow')), 0, H + 0.015, z0);
  snow.castShadow = false;
  snow.visible = false;
  g.userData = {
    panes, lamp, snow,
    glass: mat('glass'), glassLit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.4 }),
    off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffe2a3'), emissiveIntensity: 1.2 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) {
    const on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
    for (const w of u.panes) w.material = on ? u.glassLit : u.glass;
    u.lamp.material = on ? u.on : u.off;
  }
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}
