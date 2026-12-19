// Part: tea house (tea-house@1)
// 2×2 cells. A one-floor garden tea house: dark wooden posts and pale paper-screen walls, a wide gently curved tiled
// roof with upturned corners, a raised wooden deck all round, a stone lantern and a small stone basin by the path.
// Inspired by East Asian garden pavilions in general, not one real building. The screens and the lantern glow at
// dusk and night; snow lies on the roof in winter. roof 0 grey tile, 1 green tile.
export const meta = {
  name: 'tea-house',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2.2,
  budget: 900,
  sizeAs: 'building',
  floors: 1,
  params: {
    roof: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOF = ['#5a6068', '#4f7a5a'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const post = mat('#4a3426'), paper = mat('#f2ead6'), roofM = mat(ROOF[Math.round(p.roof)]), stone = mat('#a8a39a');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  const W = 1.3, D = 1.1, H = 1.0, z0 = -0.25, Y = 0.18;
  put(box(W + 0.3, Y, D + 0.3, mat('#8a6a4a')), 0, Y / 2, z0); // deck
  const screens = [];
  for (const sz of [-1, 1]) screens.push(put(box(W, H, 0.03, paper), 0, Y + H / 2, z0 + sz * D / 2));
  for (const sx of [-1, 1]) screens.push(put(box(0.03, H, D, paper), sx * W / 2, Y + H / 2, z0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.06, H + 0.05, 0.06, post), sx * W / 2, Y + (H + 0.05) / 2, z0 + sz * D / 2);
  for (let i = 1; i < 4; i++) put(box(0.02, H, 0.035, post), -W / 2 + i * W / 4, Y + H / 2, z0 + D / 2); // screen frames
  // Roof: a low hip with upturned corner tips
  const roof = put(new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.6, 4).rotateY(Math.PI / 4), roofM), 0, Y + H + 0.3, z0);
  roof.scale.z = 0.88;
  roof.castShadow = true;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tip = put(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 4), roofM), sx * 0.74, Y + H + 0.08, z0 + sz * 0.64);
    tip.rotation.set(sz * 0.9, 0, -sx * 0.9);
  }
  put(new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), roofM), 0, Y + H + 0.62, z0);
  // Stone lantern and basin by the path
  put(box(0.14, 0.3, 0.14, stone), 0.75, 0.15, 0.75);
  const lamp = put(box(0.16, 0.1, 0.16, mat('lampGlow')), 0.75, 0.35, 0.75);
  put(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 4).rotateY(Math.PI / 4), stone), 0.75, 0.45, 0.75);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 8), stone), -0.7, 0.06, 0.78).castShadow = true;
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.52, 4).rotateY(Math.PI / 4), mat('snow')), 0, Y + H + 0.36, z0);
  snow.scale.z = 0.9;
  snow.visible = false;
  g.userData = {
    screens, lamp, snow,
    paper, paperLit: mat('#fff2c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.6 }),
    off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1.2 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) {
    const on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
    for (const w of u.screens) w.material = on ? u.paperLit : u.paper;
    u.lamp.material = on ? u.on : u.off;
  }
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}
