// Part: yurt (yurt@1)
// 2×2 cells. A round felt tent on a wooden lattice: a low white drum wall wrapped with patterned bands, a gently
// sloping round roof with a crown ring at the top and a chimney pipe through it, a painted wooden door and a
// woodpile beside it. The door glows warm and the chimney smokes after dark; snow lies on the roof in winter.
// band 0 red, 1 blue, 2 green.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'yurt',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.7,
  budget: 800,
  sizeAs: 'building',
  floors: 1,
  params: {
    band: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const BAND = ['#b8352c', '#3f6ea8', '#4f8a5b'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const felt = mat('#f1ece0'), band = mat(BAND[Math.round(p.band)]), wood = mat('#8a5a3a');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  const R = 0.78;
  put(new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.75, 16), felt), 0, 0.375, -0.05).castShadow = true;
  for (const y of [0.2, 0.6]) put(new THREE.Mesh(new THREE.CylinderGeometry(R + 0.01, R + 0.01, 0.06, 16), band), 0, y, -0.05);
  put(new THREE.Mesh(new THREE.ConeGeometry(R + 0.06, 0.5, 16), felt), 0, 1.0, -0.05).castShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 10), wood), 0, 1.2, -0.05);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), mat('metal')), 0.25, 1.2, -0.25).castShadow = true;
  const door = put(box(0.3, 0.5, 0.04, mat('#d39a2f')), 0, 0.25, -0.05 + R - 0.01);
  put(box(0.34, 0.04, 0.05, band), 0, 0.52, -0.05 + R);
  // Woodpile
  for (let i = 0; i < 6; i++) put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 6).rotateZ(Math.PI / 2), wood), -0.7 + (i % 3) * 0.02, 0.04 + Math.floor(i / 3) * 0.07, 0.6 + (i % 3) * 0.08 - 0.08);
  const puffs = [];
  for (let i = 0; i < 3; i++) { const pf = put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), mat('#d8d8d4')), 0.25, 1.43 + i * 0.1, -0.25); pf.visible = false; puffs.push(pf); }
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(R + 0.04, 0.42, 16), mat('snow')), 0, 1.06, -0.05);
  snow.visible = false;
  g.userData = { door, puffs, snow, t: 0, wood: mat('#d39a2f'), lit: mat('glassLit', { emissive: new THREE.Color('#ffc060'), emissiveIntensity: 0.6 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) {
    const on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
    u.door.material = on ? u.lit : u.wood;
    for (const pf of u.puffs) pf.visible = on;
  }
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.puffs.forEach((p, i) => { const k = (u.t * 0.3 + i / 3) % 1; p.position.y = 1.43 + k * 0.22; p.scale.setScalar(0.6 + k * 0.8); });
}
