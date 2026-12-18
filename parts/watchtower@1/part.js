// Part: watchtower (watchtower@1)
// 1×1 cell. A tall lookout tower: four braced steel legs on concrete feet, a ladder up one side, and a small cabin
// with a railing and a pitched roof on top. A searchlight on the cabin's rail sweeps slowly from side to side after
// dark and in fog, its lens glowing pale. No sign, flag, number or lettering. A soldier keeps watch up here (does 'work',
// jobs: soldier). Snow on the roof in winter.
export const meta = {
  name: 'watchtower',
  version: 1,
  footprint: [1, 1],
  maxHeight: 2.3,
  budget: 900,
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work'],
  jobs: ['soldier'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const steel = mat('#5d6458'), concrete = mat('#a7a39a'), cabin = mat('#7c8670'), roofM = mat('#454b40'), dark = mat('#2f322d');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const glass = new THREE.MeshStandardMaterial({ color: '#4a5458', emissive: '#ffe2a8', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  const lampM = new THREE.MeshStandardMaterial({ color: '#d8d6cc', emissive: '#fff6dc', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  const beamM = new THREE.MeshBasicMaterial({ color: '#fff4d0', transparent: true, opacity: 0.22, depthWrite: false });
  const TOP = 1.55, S = 0.3;
  // Legs leaning in a little, on feet, with cross braces
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(box(0.12, 0.06, 0.12, concrete), sx * 0.36, 0.03, sz * 0.36);
    const leg = put(box(0.04, TOP, 0.04, steel), sx * 0.33, TOP / 2 + 0.05, sz * 0.33);
    leg.rotation.set(sz * 0.04, 0, -sx * 0.04);
    leg.castShadow = true;
  }
  for (const y of [0.5, 1.05]) for (const [x, z, ry] of [[0, -0.31, 0], [0, 0.31, 0], [-0.31, 0, Math.PI / 2], [0.31, 0, Math.PI / 2]]) {
    const b = put(box(0.62, 0.025, 0.025, steel), x, y, z);
    b.rotation.y = ry;
  }
  // Ladder up the front
  for (const sx of [-1, 1]) put(box(0.02, TOP - 0.05, 0.02, dark), sx * 0.08, TOP / 2 + 0.02, 0.4);
  for (let i = 0; i < 9; i++) put(box(0.16, 0.015, 0.015, dark), 0, 0.15 + i * 0.16, 0.4);
  // The cabin: floor, low walls, windows, a railing round it, a pitched roof
  put(box(0.8, 0.05, 0.8, steel), 0, TOP + 0.05, 0).castShadow = true;
  put(box(0.56, 0.22, 0.56, cabin), 0, TOP + 0.18, 0).castShadow = true;
  for (const [x, z, w, d] of [[0, 0.281, 0.46, 0.01], [0, -0.281, 0.46, 0.01], [0.281, 0, 0.01, 0.46], [-0.281, 0, 0.01, 0.46]]) put(box(w, 0.14, d, glass), x, TOP + 0.36, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.04, 0.16, 0.04, cabin), sx * S * 0.9, TOP + 0.37, sz * S * 0.9);
  for (const [x, z, w, d] of [[0, 0.38, 0.78, 0.02], [0, -0.38, 0.78, 0.02], [0.38, 0, 0.02, 0.78], [-0.38, 0, 0.02, 0.78]]) put(box(w, 0.02, d, steel), x, TOP + 0.2, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.02, 0.13, 0.02, steel), sx * 0.38, TOP + 0.135, sz * 0.38);
  const roof = put(new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.24, 4), roofM), 0, TOP + 0.57, 0);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.2, 4), mat('#f4f6f8')), 0, TOP + 0.6, 0);
  snow.rotation.y = Math.PI / 4;
  snow.visible = false;
  // Searchlight on the front rail, with its beam
  const light = put(new THREE.Group(), 0.24, TOP + 0.24, 0.38);
  put(box(0.08, 0.08, 0.1, dark), 0, 0, 0, light);
  put(box(0.07, 0.07, 0.01, lampM), 0, 0, 0.055, light);
  const beam = put(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.04, 8, 1, true), beamM), 0, 0, 0.08, light);
  beam.rotation.x = Math.PI / 2;
  beam.visible = false;
  g.userData = { glass, lampM, beam, light, snow, t: 0, on: false, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.on = u.phase !== 'day' || u.weather === 'fog';
  u.glass.emissiveIntensity = u.on ? 0.7 : 0;
  u.lampM.emissiveIntensity = u.on ? 2 : 0;
  u.beam.visible = u.on;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}

// The searchlight sweeps from side to side and dips a little, all the time
export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.light.rotation.y = Math.sin(u.t * 0.4) * 0.9;
  u.light.rotation.x = 0.35 + Math.sin(u.t * 0.23) * 0.1;
}
