// Part: semaphore signal (semaphore@1)
// 1×1 cell. A tall wooden signal post on a stone footing with a ladder, a finial on top and one painted arm with a
// lamp glass beside it. The arm stands level (stop) or tilted up (clear); after dark and in fog its lamp shows red
// for stop and green for clear. A little snow lies on the finial and arm in winter. No text, no numbers.
// clear 0 stop (arm level), 1 clear (arm raised).
export const meta = {
  name: 'semaphore',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.7,
  budget: 500,
  params: {
    clear: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  const wood = mat('#e8e2d2'), dark = mat('#2f2f30'), stone = mat('#9a948a');
  const clear = Math.round(p.clear) === 1;
  const lamp = new THREE.MeshStandardMaterial({ color: '#3a2a2a', emissive: '#000000', emissiveIntensity: 0, roughness: 0.4, flatShading: true });

  put(box(0.3, 0.1, 0.3, stone), 0, 0.05, 0).receiveShadow = true;
  const H = 1.38;
  const post = put(box(0.08, H, 0.08, wood), 0, 0.1 + H / 2, 0);
  post.castShadow = true;
  put(box(0.12, 0.04, 0.12, dark), 0, 0.1 + H + 0.02, 0);
  put(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 6), dark), 0, 0.1 + H + 0.08, 0);
  const cap = put(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.04, 6), mat('snow')), 0, 0.1 + H + 0.1, 0);
  // Ladder on the back of the post
  for (const s of [-1, 1]) put(box(0.015, H - 0.2, 0.015, dark), s * 0.04, 0.1 + (H - 0.2) / 2, 0.08);
  for (let k = 0; k < 9; k++) put(box(0.09, 0.012, 0.012, dark), 0, 0.22 + k * 0.13, 0.08);
  // The arm on a pivot near the top, reaching out to +x
  const AY = 0.1 + H - 0.16;
  const pivot = put(new THREE.Group(), 0.04, AY, -0.05);
  pivot.rotation.z = clear ? 0.7 : 0;
  put(box(0.38, 0.07, 0.02, mat('#b8322b')), 0.19, 0, 0, pivot);
  put(box(0.05, 0.072, 0.022, mat('#f0ede4')), 0.3, 0, 0, pivot);
  const snow = put(box(0.38, 0.015, 0.025, mat('snow')), 0.19, 0.042, 0, pivot);
  // Spectacle: the lamp glass the arm swings past
  put(box(0.08, 0.08, 0.04, dark), -0.07, AY - 0.02, -0.05);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 10).rotateX(Math.PI / 2), lamp), -0.07, AY - 0.02, -0.075);
  cap.visible = false; snow.visible = false;
  g.userData.lamp = lamp;
  g.userData.clear = clear;
  g.userData.snows = [cap, snow];
  g.userData.phase = 'day'; g.userData.season = 'summer'; g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const lit = u.phase !== 'day' || u.weather === 'fog';
  const c = u.clear ? '#3fd16a' : '#ff4a3a';
  u.lamp.color.set(lit ? c : '#3a2a2a');
  u.lamp.emissive.set(lit ? c : '#000000');
  u.lamp.emissiveIntensity = lit ? 1.6 : 0;
  const snow = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = snow;
}
