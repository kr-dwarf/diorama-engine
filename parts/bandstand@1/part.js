// Part: bandstand (bandstand@1)
// 2×2 cells. An open eight-sided bandstand for park concerts: a raised round floor with three steps, slim white
// columns with a low railing between them, and a pointed eight-sided roof with a small finial. String lights under
// the eaves glow after dark. Snow lies on the roof in winter. roof 0 green, 1 red, 2 blue.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'bandstand',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2.0,
  budget: 900,
  sizeAs: 'free',
  params: {
    roof: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOF = ['#4f7a5a', '#b5553c', '#4f6f8f'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const white = mat('#f4f2ec'), base = mat('#c9c4ba'), roof = mat(ROOF[Math.round(p.roof)]);
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const R = 0.8;
  put(new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.04, 0.3, 8), base), 0, 0.15, 0).castShadow = true;
  for (let i = 0; i < 3; i++) put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.1), base), 0, 0.05 + i * 0.1, R + 0.1 - i * 0.08);
  const posts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * Math.PI * 2, x = Math.sin(a) * (R - 0.08), z = Math.cos(a) * (R - 0.08);
    const c = put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 6), white), x, 0.3 + 0.475, z);
    c.castShadow = true;
    posts.push([x, z]);
  }
  // Low railing between posts, left open at the front for the steps
  for (let i = 0; i < 8; i++) {
    if (i === 7) continue;
    const [x0, z0] = posts[i], [x1, z1] = posts[(i + 1) % 8];
    const rail = put(new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(x1 - x0, z1 - z0), 0.03, 0.03), white), (x0 + x1) / 2, 0.55, (z0 + z1) / 2);
    rail.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  }
  // Eight-sided roof and finial
  put(new THREE.Mesh(new THREE.CylinderGeometry(R + 0.02, R + 0.02, 0.06, 8), white), 0, 1.28, 0).castShadow = true;
  put(new THREE.Mesh(new THREE.ConeGeometry(R + 0.1, 0.55, 8), roof), 0, 1.585, 0).castShadow = true;
  put(new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), mat('#c9a24a')), 0, 1.88, 0);
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(R, 0.48, 8), mat('snow')), 0, 1.62, 0);
  snow.visible = false;
  const bulbs = [];
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    bulbs.push(put(new THREE.Mesh(new THREE.SphereGeometry(0.02, 4, 3), mat('lampGlow')), Math.sin(a) * (R - 0.02), 1.235, Math.cos(a) * (R - 0.02)));
  }
  g.userData = { bulbs, snow, off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1.2 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) for (const b of u.bulbs) b.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.on : u.off;
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}
