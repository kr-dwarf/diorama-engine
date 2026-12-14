// Part: tetrapod breakwater (tetrapods@1)
// 2×2 cells, a shore part: the back row stands on land and the front row over the water. A concrete sea wall with a
// walkway on top along the back row, and a heap of four-legged concrete tetrapods tumbled into the water in front of
// it, three layers deep, the top ones showing above the water. In rain the waves throw white spray up between them. Snow on the walkway in winter.
// rail 0 no railing, 1 a low railing along the walkway. tone 0 pale concrete, 1 older darker concrete.
export const meta = {
  name: 'tetrapods',
  version: 1,
  footprint: [2, 2],
  maxHeight: 0.8,
  budget: 1500,
  shore: true,
  params: {
    rail: { type: 'number', min: 0, max: 1, default: 1 },
    tone: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
};

const TONES = [['#c9c7c0', '#b4b2aa'], ['#a5a39c', '#8f8d86']];
// The four legs point to the corners of a tetrahedron
const LEGS = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(([x, y, z]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; });
// Where the tetrapods sit: [x, y, z] of the centre, front row only (z > 0)
const SPOTS = [
  [-0.68, -0.4, 0.3], [-0.23, -0.4, 0.3], [0.23, -0.4, 0.3], [0.68, -0.4, 0.3],
  [-0.68, -0.4, 0.7], [-0.23, -0.4, 0.7], [0.23, -0.4, 0.7], [0.68, -0.4, 0.7],
  [-0.46, -0.14, 0.48], [0, -0.14, 0.52], [0.46, -0.14, 0.48],
  [-0.23, 0.1, 0.32], [0.23, 0.1, 0.32],
];

export function build(ctx, p) {
  const { THREE, mat, rng } = ctx;
  const tone = TONES[Math.max(0, Math.min(1, Math.round(p.tone)))];
  const conc = mat(tone[0]), dark = mat(tone[1]);
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  // Sea wall: a footing that steps down into the water, the wall and a walkway on top
  put(box(1.98, 0.7, 0.3, dark), 0, -0.4, -0.05);
  const wall = put(box(1.98, 0.3, 0.96, conc), 0, 0.15, -0.5);
  wall.castShadow = true;
  wall.receiveShadow = true;
  put(box(1.98, 0.08, 0.12, dark), 0, 0.34, -0.06);
  const snow = put(box(1.9, 0.03, 0.8, mat('snow')), 0, 0.315, -0.52);
  snow.visible = false;
  if (Math.round(p.rail) >= 1) {
    for (const x of [-0.9, -0.3, 0.3, 0.9]) put(box(0.03, 0.22, 0.03, mat('metal')), x, 0.41, -0.18);
    put(box(1.84, 0.03, 0.03, mat('metal')), 0, 0.5, -0.18);
  }
  // The tetrapods, each a little turned
  const leg = new THREE.CylinderGeometry(0.045, 0.1, 0.24, 6);
  leg.translate(0, 0.12, 0);
  const up = new THREE.Vector3(0, 1, 0);
  for (const [x, y, z] of SPOTS) {
    const t = new THREE.Group();
    t.position.set(x, y, z);
    t.rotation.set((rng() - 0.5) * 0.6, rng() * Math.PI * 2, (rng() - 0.5) * 0.6);
    for (const [lx, ly, lz] of LEGS) {
      const m = new THREE.Mesh(leg, (x + z) % 0.5 > 0.2 ? conc : dark);
      m.quaternion.setFromUnitVectors(up, new THREE.Vector3(lx, ly, lz));
      m.castShadow = true;
      t.add(m);
    }
    g.add(t);
  }
  // Spray thrown up between them in rough weather
  const sprayMat = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, roughness: 0.6, flatShading: true });
  const spray = [[-0.48, 0.66], [0.05, 0.78], [0.55, 0.62]].map(([x, z], i) => {
    const s = put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), sprayMat), x, 0.12, z);
    s.userData.phase = i * 2.1;
    s.visible = false;
    return s;
  });
  g.userData = { snow, spray, t: 0, rough: false, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
  u.rough = u.weather === 'rain';
  for (const s of u.spray) s.visible = u.rough;
}

export function tick(obj, dt) {
  const u = obj.userData;
  if (!u.rough) return;
  u.t += dt;
  for (const s of u.spray) {
    const k = (Math.sin(u.t * 2.2 + s.userData.phase) + 1) / 2;
    s.scale.setScalar(0.5 + k);
    s.position.y = 0.06 + k * 0.2;
  }
}
