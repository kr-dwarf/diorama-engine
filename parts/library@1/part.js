// Part: library (library@1)
// 2×2 cells. A small public library: warm brick walls, a row of tall windows with shelves of book spines behind the
// glass, a flat roof with a long skylight, a glass entrance under a deep canopy, a book return box and a bench in front.
// No sign or lettering. Clerks work here (does 'work', jobs: clerk); people sit on the bench (does 'sit').
// Windows glow after dark and in fog. Snow on the roof and canopy in winter.
export const meta = {
  name: 'library',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.3,
  budget: 1100,
  params: {
    brick: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work', 'sit'],
  jobs: ['clerk'],
};

const BRICKS = ['#a65a43', '#8a6a52', '#b88a62'];
const SPINES = ['#a04a3a', '#3f5f8a', '#4f7a4f', '#c9a24a', '#6a4a7a', '#d8d2c4'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const brick = mat(BRICKS[Math.max(0, Math.min(2, Math.round(p.brick || 0)))]);
  const trim = mat('#d9d2c2'), dark = mat('#3a3d42');
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const glow = new THREE.MeshStandardMaterial({ color: '#4f6470', emissive: '#ffe8b8', emissiveIntensity: 0, roughness: 0.25, flatShading: true, transparent: true, opacity: 0.75 });
  const W = 1.8, D = 1.2, H = 0.95, Z = -0.3;
  put(box(1.96, 0.03, 1.96, mat('#c4c0b6')), 0, 0.015, 0).receiveShadow = true;
  put(box(W, H, D, brick), 0, 0.03 + H / 2, Z).castShadow = true;
  put(box(W + 0.06, 0.07, D + 0.06, trim), 0, 0.03 + H + 0.035, Z).castShadow = true;
  // Skylight along the roof
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.2, 3).rotateZ(Math.PI / 2).rotateX(Math.PI).scale(1, 0.6, 1), glow), 0, 0.03 + H + 0.1, Z);
  const fz = Z + D / 2 + 0.006;
  // Tall windows, each with shelves of book spines behind
  const spines = [];
  for (const x of [-0.66, -0.4, 0.4, 0.66]) {
    put(box(0.2, 0.56, 0.012, glow), x, 0.5, fz + 0.004);
    put(box(0.22, 0.03, 0.03, trim), x, 0.205, fz + 0.012);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) spines.push([x - 0.08 + k * 0.04, 0.33 + r * 0.17, (r * 5 + k + Math.round(x * 10)) % SPINES.length]);
  }
  for (let c = 0; c < SPINES.length; c++) {
    const here = spines.filter(s => s[2] === c);
    if (!here.length) continue;
    const geos = here.map(([x, y]) => new THREE.BoxGeometry(0.03, 0.12, 0.03).translate(x, y, fz - 0.02));
    const m = new THREE.Mesh(merge(THREE, geos), mat(SPINES[c]));
    g.add(m);
  }
  // Glass entrance under a deep canopy
  put(box(0.42, 0.58, 0.012, glow), 0, 0.32, fz);
  put(box(0.012, 0.58, 0.016, dark), 0, 0.32, fz + 0.004);
  put(box(0.7, 0.04, 0.42, trim), 0, 0.66, fz + 0.2).castShadow = true;
  for (const x of [-0.32, 0.32]) put(box(0.03, 0.63, 0.03, dark), x, 0.33, fz + 0.38);
  // Book return box and a bench by the path
  put(box(0.14, 0.2, 0.12, mat('#4f6a8a')), 0.62, 0.13, 0.62).castShadow = true;
  put(box(0.16, 0.02, 0.14, mat('#3f556f')), 0.62, 0.24, 0.62);
  put(box(0.42, 0.04, 0.14, mat('#9a6a3e')), -0.55, 0.2, 0.66).castShadow = true;
  put(box(0.42, 0.12, 0.03, mat('#9a6a3e')), -0.55, 0.28, 0.6);
  for (const x of [-0.72, -0.38]) put(box(0.03, 0.18, 0.12, dark), x, 0.1, 0.66);
  const snow = new THREE.Group();
  snow.add(put(box(W + 0.06, 0.04, D + 0.06, mat('snow')), 0, 0.03 + H + 0.09, Z));
  snow.add(put(box(0.7, 0.03, 0.42, mat('snow')), 0, 0.695, fz + 0.2));
  g.add(snow);
  snow.visible = false;
  g.userData = { glow, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

// Several small boxes of one color in one geometry
function merge(THREE, geos) {
  const flat = geos.map(q => q.toNonIndexed());
  const n = flat.reduce((s, q) => s + q.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const q of flat) { pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); o += q.attributes.position.count; }
  geos.forEach(q => q.dispose());
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.glow.emissiveIntensity = u.phase !== 'day' || u.weather === 'fog' ? 1.0 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
