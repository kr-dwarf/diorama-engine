// Part: stilt house (stilt-house@1)
// 2×2 cells. A one-floor wooden house raised on tall posts, as in warm rainy lands: an open space underneath with a
// hammock, a steep thatched roof with deep eaves, woven bamboo walls, a veranda with a rail and steps up to it, and
// potted plants. Inspired by stilt houses in general, not one real place. The windows glow at dusk and night; the
// thatch turns white with snow in winter.
export const meta = {
  name: 'stilt-house',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2.6,
  budget: 1000,
  sizeAs: 'building',
  floors: 1,
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wood = mat('#7b5a3a'), weave = mat('#c8a874'), thatch = mat('#a8895a');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  const UP = 0.65, W = 1.3, D = 1.0, H = 0.7, z0 = -0.25;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.07, UP, 0.07, wood), sx * (W / 2 - 0.05), UP / 2, z0 + sz * (D / 2 - 0.05));
  put(box(W + 0.2, 0.06, D + 0.5, wood), 0, UP, z0 + 0.2); // floor with the veranda in front
  put(box(W, H, D, weave), 0, UP + H / 2, z0);
  // Steep thatch: a four-sided cone, wide and low over the eaves
  const roof = put(new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.0, 4).rotateY(Math.PI / 4), thatch), 0, UP + H + 0.42, z0);
  roof.scale.z = 0.8;
  roof.castShadow = true;
  const panes = [];
  for (const x of [-0.35, 0.35]) panes.push(put(box(0.24, 0.22, 0.02, mat('glass')), x, UP + 0.4, z0 + D / 2 + 0.01));
  put(box(0.24, 0.5, 0.02, mat('door')), 0, UP + 0.25, z0 + D / 2 + 0.012);
  // Veranda rail and steps
  put(box(W + 0.2, 0.03, 0.03, wood), 0, UP + 0.25, z0 + 0.2 + (D + 0.5) / 2 - 0.02);
  for (const x of [-0.7, -0.3, 0.3, 0.7]) put(box(0.03, 0.25, 0.03, wood), x, UP + 0.125, z0 + 0.2 + (D + 0.5) / 2 - 0.02);
  for (let i = 0; i < 4; i++) { const h = 0.14 + i * 0.15; put(box(0.3, h, 0.12, wood), 0.0, h / 2, 0.9 - i * 0.1); }
  // Hammock below, plants on the veranda
  const ham = put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.14, 8, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), mat('#d0577a')), 0, 0.35, z0 - 0.45);
  ham.rotation.x = Math.PI;
  for (const x of [-0.6, 0.6]) {
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 6), mat('#b5553c')), x, UP + 0.08, 0.6);
    put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), mat('leafA')), x, UP + 0.2, 0.6);
  }
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(1.08, 0.9, 4).rotateY(Math.PI / 4), mat('snow')), 0, UP + H + 0.48, z0);
  snow.scale.z = 0.82;
  snow.visible = false;
  g.userData = { panes, snow, glass: mat('glass'), lit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.5 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) for (const w of u.panes) w.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.lit : u.glass;
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}
