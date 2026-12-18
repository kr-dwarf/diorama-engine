// Part: airport terminal (airport-terminal@1)
// 4×2 cells. A long low passenger terminal: a glass front in a light frame under a gently curved roof that reaches out
// over the kerb, a row of seats inside, a covered entrance in the middle, and a boarding bridge reaching out from the
// back toward the apron. No sign, logo or lettering. Pilots work here (does 'work', jobs: pilot); travellers wait
// inside (does 'wait') and sit on the seats (does 'sit'). The glass glows after dark and in fog. Snow on the roof in winter.
// frame 0 light grey, 1 white, 2 warm sand.
export const meta = {
  name: 'airport-terminal',
  version: 1,
  footprint: [4, 2],
  maxHeight: 1.25,
  budget: 1400,
  params: {
    frame: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work', 'wait', 'sit'],
  jobs: ['pilot'],
};

const FRAMES = ['#c9ccd0', '#eef0f1', '#d8cbb0'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const frame = mat(FRAMES[Math.max(0, Math.min(2, Math.round(p.frame || 0)))]);
  const pave = mat('#bdb9b0'), dark = mat('#3a3d42'), roofMat = mat('#a9adb2'), seat = mat('#3f5f8a');
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const glass = new THREE.MeshStandardMaterial({ color: '#5d7684', emissive: '#ffe8b8', emissiveIntensity: 0, roughness: 0.2, flatShading: true, transparent: true, opacity: 0.7 });
  const W = 3.7, D = 1.2, H = 0.7, Z = -0.05;
  put(box(3.96, 0.03, 1.96, pave), 0, 0.015, 0).receiveShadow = true;
  // Floor slab, back wall and the two end walls
  put(box(W, 0.06, D, frame), 0, 0.06, Z).receiveShadow = true;
  put(box(W, H, 0.06, frame), 0, 0.09 + H / 2, Z - D / 2 + 0.03).castShadow = true;
  for (const sx of [-1, 1]) put(box(0.08, H, D, frame), sx * (W / 2 - 0.04), 0.09 + H / 2, Z).castShadow = true;
  // Glass front with thin mullions
  put(box(W - 0.16, H - 0.04, 0.03, glass), 0, 0.09 + H / 2, Z + D / 2 - 0.02);
  for (let i = 0; i <= 12; i++) put(box(0.025, H, 0.04, frame), -W / 2 + 0.08 + i * (W - 0.16) / 12, 0.09 + H / 2, Z + D / 2 - 0.01);
  put(box(W - 0.16, 0.025, 0.04, frame), 0, 0.09 + H * 0.55, Z + D / 2 - 0.01);
  // Seats inside, seen through the glass
  for (let i = 0; i < 6; i++) put(box(0.36, 0.1, 0.1, seat), -1.5 + i * 0.6, 0.15, Z + 0.1);
  // Curved roof: a shallow arch along the length, reaching out over the kerb
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, W + 0.16, 18, 1, true, -0.55, 1.1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), roofMat);
  roof.material.side = THREE.DoubleSide;
  put(roof, 0, 0.09 + H - 1.4 * Math.cos(0.55) + 0.02 - 0.02, Z + 0.1).castShadow = true;
  roof.scale.set(1, 0.55, 1);
  roof.position.y = 0.09 + H - 1.4 * 0.55 * Math.cos(0.55) - 0.005;
  // Roof edge posts along the kerb
  for (const x of [-1.6, -0.55, 0.55, 1.6]) put(box(0.04, H + 0.06, 0.04, frame), x, 0.03 + (H + 0.06) / 2, 0.8);
  // Covered entrance with a dark door opening
  put(box(0.6, 0.04, 0.4, frame), 0, 0.5, 0.65).castShadow = true;
  put(box(0.36, 0.38, 0.02, dark), 0, 0.28, Z + D / 2 + 0.006);
  // Boarding bridge from the back: a box tunnel on a leg, ending in a dark mouth
  put(box(0.24, 0.22, 0.28, frame), 1.2, 0.42, Z - D / 2 - 0.14).castShadow = true;
  put(box(0.04, 0.3, 0.04, dark), 1.2, 0.15, Z - D / 2 - 0.22);
  put(box(0.18, 0.16, 0.02, dark), 1.2, 0.42, Z - D / 2 - 0.285);
  // Snow on the roof
  const snow = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, W + 0.1, 18, 1, true, -0.45, 0.9).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), mat('#f4f6f8'));
  snow.scale.set(1, 0.55, 1);
  put(snow, 0, roof.position.y + 0.012, Z + 0.1);
  snow.visible = false;
  g.userData = { glass, snow, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.glass.emissiveIntensity = u.phase !== 'day' || u.weather === 'fog' ? 0.9 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
