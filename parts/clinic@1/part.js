// Part: clinic (clinic@1)
// 2×1 cells. A small one-storey neighborhood clinic: cream walls with a pale teal band, wide front windows, a glass
// double door under a little canopy with a ramp up to it, and two potted plants. No sign, cross or other emblem.
// Doctors and nurses work here (does 'work', jobs: doctor, nurse). Windows and the door glow after dark and in fog.
// Snow on the roof in winter.
export const meta = {
  name: 'clinic',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.1,
  budget: 700,
  params: {},
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work'],
  jobs: ['doctor', 'nurse'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const cream = mat('#efe9dc'), teal = mat('#7fbdb6');
  const glow = new THREE.MeshStandardMaterial({ color: '#45606a', emissive: '#fff1c9', emissiveIntensity: 0, roughness: 0.25, flatShading: true });
  const W = 1.86, D = 0.66, H = 0.82, Z = -0.13;
  put(box(1.96, 0.03, 0.96, mat('#c4c0b6')), 0, 0.015, 0).receiveShadow = true;
  put(box(W, H, D, cream), 0, 0.03 + H / 2, Z).castShadow = true;
  put(box(W + 0.01, 0.1, D + 0.01, teal), 0, 0.03 + H - 0.12, Z); // band
  put(box(W + 0.04, 0.08, D + 0.04, mat('#d9d2c2')), 0, 0.03 + H + 0.04, Z).castShadow = true; // parapet roof
  const fz = Z + D / 2 + 0.006;
  // Wide windows either side of the door
  for (const x of [-0.6, 0.6]) {
    put(box(0.5, 0.36, 0.012, glow), x, 0.4, fz);
    put(box(0.52, 0.03, 0.03, mat('#cfc8b6')), x, 0.21, fz + 0.01); // sill
  }
  // Glass double door, canopy and ramp
  put(box(0.34, 0.5, 0.012, glow), 0, 0.03 + 0.25, fz);
  put(box(0.012, 0.5, 0.016, mat('#8f969b')), 0, 0.03 + 0.25, fz + 0.004);
  put(box(0.5, 0.03, 0.22, teal), 0, 0.62, fz + 0.1).castShadow = true;
  put(box(0.42, 0.03, 0.26, mat('#b9b4a8')), 0, 0.045, fz + 0.13);
  // Two potted plants by the door
  for (const x of [-0.3, 0.3]) {
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 8), mat('#9a6a4a')), x, 0.07, fz + 0.1);
    put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), mat('#4f8a5b')), x, 0.17, fz + 0.1);
  }
  const snow = put(box(W + 0.02, 0.04, D + 0.02, mat('snow')), 0, 0.03 + H + 0.1, Z);
  snow.visible = false;
  g.userData = { glow, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const on = u.phase !== 'day' || u.weather === 'fog';
  u.glow.emissiveIntensity = on ? 1.1 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
