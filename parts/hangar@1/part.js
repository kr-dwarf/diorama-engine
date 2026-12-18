// Part: hangar (hangar@1)
// 3×3 cells. A big aircraft hangar: a rounded roof of ribbed metal over low side walls, a wide front opening with its
// sliding doors pushed half aside, a dark inside with work lights, and a small side door. No sign, number or lettering.
// Ground crew work here (does 'work', jobs: ground). The work lights glow after dark and in fog. Snow on the roof in winter.
// tone 0 silver grey, 1 sand, 2 pale green.
export const meta = {
  name: 'hangar',
  version: 1,
  footprint: [3, 3],
  maxHeight: 1.7,
  budget: 1200,
  params: {
    tone: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work'],
  jobs: ['ground'],
};

const TONES = ['#a9adb2', '#c8b994', '#9fb4a2'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const skin = mat(TONES[Math.max(0, Math.min(2, Math.round(p.tone || 0)))]);
  const dark = mat('#2b2d31'), slab = mat('#b4b0a8'), door = mat('#8c9196'), rib = mat('#7f8489');
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const lights = new THREE.MeshStandardMaterial({ color: '#d8d2c4', emissive: '#fff2d0', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const W = 2.8, D = 2.6, R = 1.4, WALL = 0.3;
  put(box(2.96, 0.03, 2.96, slab), 0, 0.015, 0).receiveShadow = true;
  // Low side walls and the half-round roof along z
  for (const sx of [-1, 1]) put(box(0.06, WALL, D, skin), sx * (W / 2 - 0.03), 0.03 + WALL / 2, -0.1).castShadow = true;
  const roofGeo = new THREE.CylinderGeometry(R, R, D, 20, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
  const roofMat = skin.clone(); roofMat.side = THREE.DoubleSide;
  const roof = put(new THREE.Mesh(roofGeo, roofMat), 0, 0.03 + WALL, -0.1);
  roof.scale.set(1, 0.95, 1);
  roof.castShadow = true;
  for (let i = 0; i < 5; i++) {
    const ribGeo = new THREE.TorusGeometry(R + 0.01, 0.015, 3, 20, Math.PI);
    put(new THREE.Mesh(ribGeo, rib), 0, 0.03 + WALL, -0.1 - D / 2 + 0.05 + i * (D - 0.1) / 4).scale.set(1, 0.95, 1);
  }
  // Back wall: a half disc closing the roof, and the dark inside seen through the front
  const back = put(new THREE.Mesh(new THREE.CircleGeometry(R, 20, 0, Math.PI), skin), 0, 0.03 + WALL, -0.1 - D / 2 + 0.01);
  back.scale.set(1, 0.95, 1);
  put(box(W - 0.14, WALL, 0.03, skin), 0, 0.03 + WALL / 2, -0.1 - D / 2 + 0.02);
  const inside = put(new THREE.Mesh(new THREE.CircleGeometry(R - 0.04, 20, 0, Math.PI), dark), 0, 0.03 + WALL, -0.1 - D / 2 + 0.04);
  inside.scale.set(1, 0.95, 1);
  // Front: two door leaves slid aside, a lintel, and work lights hanging inside
  for (const sx of [-1, 1]) put(box(0.6, WALL + 0.85, 0.06, door), sx * 0.92, 0.03 + (WALL + 0.85) / 2, -0.1 + D / 2 - 0.03).castShadow = true;
  for (const x of [-0.6, 0, 0.6]) put(box(0.14, 0.03, 0.14, lights), x, 1.2, -0.4);
  // A small side door
  put(box(0.02, 0.22, 0.14, dark), W / 2 + 0.005, 0.14, 0.4);
  // Snow on the roof
  const snowGeo = new THREE.CylinderGeometry(R + 0.02, R + 0.02, D, 20, 1, true, -Math.PI / 3, Math.PI * 2 / 3).rotateX(-Math.PI / 2);
  const snow = put(new THREE.Mesh(snowGeo, mat('#f4f6f8')), 0, 0.03 + WALL, -0.1);
  snow.scale.set(1, 0.95, 1);
  snow.visible = false;
  g.userData = { lights, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.lights.emissiveIntensity = u.phase !== 'day' || u.weather === 'fog' ? 1.3 : 0.2;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
