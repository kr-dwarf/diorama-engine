// Part: mess hall (mess-hall@1)
// 3×2 cells. A long one-floor army mess hall: a low olive-painted building with a curved metal roof like a half
// barrel, a row of windows down each side, double doors at the front under a little porch, a chimney pipe and
// rubbish bins by the back door. No number, badge or lettering. The windows glow warm at dusk and night, the
// chimney smokes at meal times, and snow lies on the roof in winter.
export const meta = {
  name: 'mess-hall',
  version: 1,
  footprint: [3, 2],
  maxHeight: 2.2,
  budget: 1000,
  sizeAs: 'building',
  floors: 1,
  listens: ['dayPhase', 'time', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const olive = mat('#7a8460'), roofM = mat('#9aa0a0'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  const W = 2.4, D = 1.4, H = 0.9, z0 = -0.15;
  put(box(W, H, D, olive), 0, H / 2, z0);
  // Half-barrel roof along x
  const roof = put(new THREE.Mesh(new THREE.CylinderGeometry(D / 2 + 0.05, D / 2 + 0.05, W + 0.1, 12, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), roofM), 0, H, z0);
  roof.scale.y = 0.75;
  roof.castShadow = true;
  const panes = [];
  for (const sz of [-1, 1]) for (let i = 0; i < 6; i++) panes.push(put(box(0.22, 0.3, 0.02, mat('glass')), -0.95 + i * 0.38, 0.55, z0 + sz * (D / 2 + 0.01)));
  // Front porch and double doors on the +x end
  put(box(0.02, 0.6, 0.44, mat('door')), W / 2 + 0.01, 0.3, z0);
  put(box(0.3, 0.04, 0.6, dark), W / 2 + 0.13, 0.72, z0);
  for (const sz of [-1, 1]) put(box(0.04, 0.7, 0.04, dark), W / 2 + 0.26, 0.35, z0 + sz * 0.26);
  // Chimney pipe and smoke
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), dark), -0.8, H + 0.5, z0 - 0.2).castShadow = true;
  const puffs = [];
  for (let i = 0; i < 3; i++) puffs.push(put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), mat('#d8d8d4')), -0.8, H + 0.8 + i * 0.12, z0 - 0.2));
  // Bins by the back
  for (const x of [-1.15, -0.95]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8), mat('#4f5a3e')), x, 0.1, 0.78).castShadow = true;
  const snow = put(new THREE.Mesh(new THREE.CylinderGeometry(D / 2 + 0.07, D / 2 + 0.07, W, 10, 1, false, -Math.PI / 3, Math.PI * 2 / 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), mat('snow')), 0, H, z0);
  snow.scale.y = 0.76;
  snow.visible = false;
  for (const p of puffs) p.visible = false;
  g.userData = { panes, puffs, snow, t: 0, glass: mat('glass'), lit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.5 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) for (const w of u.panes) w.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.lit : u.glass;
  if (s.time !== undefined) {
    const h = s.time;
    const meal = (h >= 6.5 && h < 8.5) || (h >= 11.5 && h < 13.5) || (h >= 17.5 && h < 19.5);
    for (const p of u.puffs) p.visible = meal;
  }
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.puffs.forEach((p, i) => { const k = (u.t * 0.3 + i / 3) % 1; p.position.y = 1.7 + k * 0.3; p.scale.setScalar(0.6 + k); });
}
