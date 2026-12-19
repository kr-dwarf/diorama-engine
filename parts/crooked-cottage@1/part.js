// Part: crooked cottage (crooked-cottage@1)
// 2×2 cells. A one-floor storybook cottage that leans a little: thick wavy walls, a tall crooked roof of purple
// shingles with a drooping tip, a round green door, mismatched windows, a bent chimney with a curl of coloured
// smoke and a cauldron in the yard. The windows and the cauldron glow at dusk and night; snow lies on the roof in
// winter. roof 0 purple, 1 green, 2 blue.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'crooked-cottage',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2.6,
  budget: 900,
  sizeAs: 'building',
  floors: 1,
  params: {
    roof: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOF = ['#6a4a8a', '#4f7a5a', '#3f5f8f'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wall = mat('#e8dcc0'), roofM = mat(ROOF[Math.round(p.roof)]), beam = mat('#5a3b26');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  const house = put(new THREE.Group(), -0.1, 0, -0.15);
  house.rotation.z = 0.04;
  put(box(1.2, 1.15, 1.0, wall), 0, 0.575, 0, house);
  for (const x of [-0.6, 0.6]) put(box(0.06, 1.15, 1.02, beam), x, 0.575, 0, house);
  // A tall crooked roof: a four-sided cone, its tip bent over
  const roof = put(new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.1, 4).rotateY(Math.PI / 4), roofM), 0, 1.7, 0, house);
  roof.scale.set(1, 1, 0.85);
  roof.castShadow = true;
  const tip = put(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 4), roofM), 0.1, 2.3, 0, house);
  tip.rotation.z = -0.7;
  // Door and mismatched windows
  put(new THREE.Mesh(new THREE.CircleGeometry(0.2, 12, 0, Math.PI), mat('#4f8a5b')), 0.25, 0.4, 0.502, house);
  put(box(0.4, 0.4, 0.01, mat('#4f8a5b')), 0.25, 0.2, 0.502, house);
  const panes = [put(new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), mat('glass')), -0.3, 0.7, 0.502, house)];
  panes.push(put(box(0.18, 0.26, 0.01, mat('glass')), -0.25, 0.6, -0.502, house));
  panes.push(put(box(0.01, 0.2, 0.26, mat('glass')), 0.602, 0.65, 0.05, house));
  // Bent chimney with coloured smoke
  const ch = put(box(0.14, 0.6, 0.14, mat('rock')), -0.4, 1.7, -0.2, house);
  ch.rotation.z = 0.2;
  const puffs = [];
  for (let i = 0; i < 3; i++) puffs.push(put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), mat('#b8e0c8')), -0.47, 2.05 + i * 0.12, -0.2, house));
  // Cauldron in the yard
  put(new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6, 0, Math.PI * 2, Math.PI / 3, Math.PI * 2 / 3), mat('#2b2f33')), 0.6, 0.2, 0.75).castShadow = true;
  const brew = put(new THREE.Mesh(new THREE.CircleGeometry(0.13, 10).rotateX(-Math.PI / 2), mat('#5fd08a')), 0.6, 0.27, 0.75);
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.7, 4).rotateY(Math.PI / 4), mat('snow')), 0, 1.58, 0, house);
  snow.scale.set(1.02, 1, 0.88);
  snow.visible = false;
  g.userData = {
    panes, brew, puffs, snow, t: 0,
    glass: mat('glass'), glassLit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.5 }),
    brewDay: mat('#5fd08a'), brewNight: mat('#7ff0a8', { emissive: new THREE.Color('#40e080'), emissiveIntensity: 1.0 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) {
    const on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
    for (const w of u.panes) w.material = on ? u.glassLit : u.glass;
    u.brew.material = on ? u.brewNight : u.brewDay;
  }
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.puffs.forEach((p, i) => { const k = (u.t * 0.3 + i / 3) % 1; p.position.y = 2.05 + k * 0.4; p.scale.setScalar(0.6 + k); });
}
