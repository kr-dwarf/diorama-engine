// Part: seafood restaurant (seafood-restaurant@1)
// 2×1 cells. A low harbor-side raw fish restaurant: a white block with a corrugated roof, wide windows, a blank sign
// band with a stripe, and a row of glass fish tanks on a stand out front, lit blue from inside, with a few fish in
// them. Red rubber tubs and a stack of white foam boxes by the door. Windows and tanks glow after dark and in rain or
// fog. Snow on the roof in winter. No signs, prices or text. roof 0 blue, 1 green, 2 rust.
export const meta = {
  name: 'seafood-restaurant',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.1,
  budget: 1200,
  params: {
    roof: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOFS = ['#3f78b8', '#3f9a72', '#a5583a'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const white = mat('#efede6'), grey = mat('#8d9195');
  const roofM = mat(ROOFS[Math.max(0, Math.min(2, Math.round(p.roof)))]);
  const glow = new THREE.MeshStandardMaterial({ color: '#e8e2cf', emissive: '#ffe8bf', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const tank = new THREE.MeshStandardMaterial({ color: '#8fd0e6', emissive: '#4fb8e8', emissiveIntensity: 0, transparent: true, opacity: 0.8, roughness: 0.2, flatShading: true });
  // Concrete apron
  put(box(1.96, 0.02, 0.96, mat('#c4c1b8')), 0, 0.01, 0).receiveShadow = true;
  // Building, windows, door and the sign band
  const Z0 = -0.46, Z1 = -0.02, BH = 0.72;
  put(box(1.84, BH, Z1 - Z0, white), 0, 0.02 + BH / 2, (Z0 + Z1) / 2).castShadow = true;
  for (const x of [-0.5, 0.42]) put(box(0.62, 0.3, 0.012, glow), x, 0.4, Z1 + 0.006);
  put(box(0.24, 0.46, 0.012, mat('door')), -0.02, 0.25, Z1 + 0.006);
  put(box(1.84, 0.14, 0.02, white), 0, 0.66, Z1 + 0.012);
  put(box(1.84, 0.03, 0.022, mat('#d6453a')), 0, 0.62, Z1 + 0.014);
  // Corrugated roof, a little pitched, with its ridges
  const roof = put(box(1.94, 0.04, 0.5, roofM), 0, 0.8, (Z0 + Z1) / 2 + 0.01);
  roof.rotation.x = 0.12;
  roof.castShadow = true;
  for (let i = 0; i < 7; i++) {
    const r = put(box(0.025, 0.02, 0.5, roofM), -0.84 + i * 0.28, 0.83, (Z0 + Z1) / 2 + 0.01);
    r.rotation.x = 0.12;
  }
  const snow = put(box(1.86, 0.03, 0.44, mat('snow')), 0, 0.85, (Z0 + Z1) / 2 + 0.01);
  snow.rotation.x = 0.12;
  snow.visible = false;
  // Fish tanks on a steel stand
  put(box(1.0, 0.22, 0.3, grey), -0.38, 0.13, 0.26);
  for (const x of [-0.7, -0.38, -0.06]) {
    put(box(0.3, 0.26, 0.28, tank), x, 0.37, 0.26);
    put(box(0.3, 0.02, 0.28, grey), x, 0.51, 0.26);
    for (const [dx, dy, c] of [[-0.06, -0.04, '#d8823c'], [0.07, 0.05, '#7c8aa0']]) {
      const f = put(box(0.08, 0.03, 0.02, mat(c)), x + dx, 0.37 + dy, 0.26);
      f.rotation.y = 0.4;
    }
  }
  // Rubber tubs and foam boxes by the door
  const tubs = mat('#c8382e');
  for (const [x, z] of [[0.36, 0.22], [0.58, 0.32]]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.1, 10), tubs), x, 0.07, z);
  for (let i = 0; i < 3; i++) put(box(0.18, 0.09, 0.13, mat('#f4f4f1')), 0.8, 0.065 + i * 0.09, 0.22);
  g.userData = { glow, tank, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = dark ? 1.0 : 0;
  u.tank.emissiveIntensity = dark ? 1.1 : 0.3;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
