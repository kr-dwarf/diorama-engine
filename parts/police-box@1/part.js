// Part: police box (police-box@1)
// 1×1 cells. A small white police box set at the back of its cell: a navy band and roof, windows on the front and the
// side, a door with a lamp over it and a short light bar on the roof that glows softly after dark. No crest, no text.
// Police officers work here (does 'work', jobs: police): one stands guard in front, the others are inside.
// Windows, lamp and light bar come on in the evening, at night and in fog. Snow on the roof in winter.
export const meta = {
  name: 'police-box',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.15,
  budget: 500,
  params: {},
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work'],
  jobs: ['police'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const white = mat('#eef0ef'), navy = mat('#25324d');
  const glow = new THREE.MeshStandardMaterial({ color: '#3b4a5c', emissive: '#ffe2a8', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  const bar = new THREE.MeshStandardMaterial({ color: '#8fa6c8', emissive: '#5f8dff', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const W = 0.7, D = 0.5, H = 0.78, Z = -0.2;
  put(box(0.9, 0.04, 0.9, mat('#bdbab2')), 0, 0.02, 0).receiveShadow = true; // paving
  put(box(W, H, D, white), 0, 0.04 + H / 2, Z).castShadow = true;
  put(box(W + 0.01, 0.1, D + 0.01, navy), 0, 0.04 + H - 0.05, Z); // band under the roof
  put(box(W + 0.08, 0.05, D + 0.08, navy), 0, 0.04 + H + 0.025, Z).castShadow = true; // roof
  // Front: a door on the left, a wide window on the right; a window on each side
  const fz = Z + D / 2 + 0.006;
  put(box(0.18, 0.5, 0.012, mat('#5b6f8a')), -0.2, 0.04 + 0.25, fz);
  put(box(0.03, 0.03, 0.02, mat('#c9ccc8')), -0.14, 0.32, fz + 0.006);
  put(box(0.32, 0.26, 0.012, glow), 0.12, 0.46, fz);
  for (const sx of [-1, 1]) put(box(0.012, 0.22, 0.26, glow), sx * (W / 2 + 0.006), 0.46, Z);
  put(box(0.08, 0.04, 0.05, glow), -0.2, 0.62, fz + 0.02); // lamp over the door
  // Light bar on the roof: blue and red halves
  put(box(0.12, 0.05, 0.08, bar), -0.06, 0.04 + H + 0.075, Z);
  const red = new THREE.MeshStandardMaterial({ color: '#c98a8a', emissive: '#ff4a4a', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  put(box(0.12, 0.05, 0.08, red), 0.06, 0.04 + H + 0.075, Z);
  const snow = put(box(W + 0.06, 0.04, D + 0.06, mat('snow')), 0, 0.04 + H + 0.07, Z);
  snow.visible = false;
  g.userData = { glow, bar, red, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const on = u.phase !== 'day' || u.weather === 'fog';
  u.glow.emissiveIntensity = on ? 1.2 : 0;
  u.bar.emissiveIntensity = on ? 0.8 : 0;
  u.red.emissiveIntensity = on ? 0.8 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
