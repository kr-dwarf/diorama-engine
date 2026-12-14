// Part: a small halt platform of today (halt-platform@1)
// 1×4 cells. A single concrete platform for the rail line on its +x side: a yellow safety strip along that edge,
// a low railing along the back, a small glass shelter with a bench in the middle, two lamps and a blank name board.
// Trains stop beside it (meta.railStop) with their middle at the platform's middle; people come to sit on the
// bench. The lamps light up after dark and in fog, and snow settles on the shelter roof in winter. No text.
export const meta = {
  name: 'halt-platform',
  version: 1,
  footprint: [1, 4],
  maxHeight: 1.0,
  budget: 1400,
  params: {
    roof: { type: 'number', min: 0, max: 2, default: 0 },
  },
  does: ['sit'],
  railStop: true,
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOFS = ['#3f6b4f', '#4b5d78', '#8f4436'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const iron = mat('#4a4d50');
  const D = 0.12;

  // Deck, its rail-side edge and safety strip, and a sloped end at the back so people can walk up
  const deck = put(box(1, D, 3.6, mat('#bdb8ad')), 0, D / 2, 0.2);
  deck.castShadow = true; deck.receiveShadow = true;
  const ramp = put(box(1, 0.03, 0.42, mat('#b3ada2')), 0, D / 2 - 0.005, -1.79);
  ramp.rotation.x = -0.27;
  put(box(0.08, 0.006, 3.5, mat('#e8c23a')), 0.4, D + 0.003, 0.2);
  put(box(0.04, D + 0.01, 3.6, mat('#d6d2c8')), 0.48, (D + 0.01) / 2, 0.2);

  // Low railing along the back
  for (const z of [-1.3, -0.55, 0.2, 0.95, 1.7]) put(box(0.04, 0.3, 0.04, iron), -0.45, D + 0.15, z);
  put(box(0.03, 0.03, 3.4, iron), -0.45, D + 0.3, 0.2);

  // Glass shelter with a bench
  const glass = mat('#8fb3bf');
  put(box(0.04, 0.46, 0.9, glass), -0.4, D + 0.23, 0);
  for (const z of [-0.45, 0.45]) put(box(0.3, 0.46, 0.04, glass), -0.27, D + 0.23, z);
  for (const z of [-0.45, 0.45]) put(box(0.04, 0.5, 0.04, iron), -0.12, D + 0.25, z);
  const roof = put(box(0.5, 0.04, 1.04, mat(ROOFS[Math.max(0, Math.min(2, Math.round(p.roof)))])), -0.24, D + 0.52, 0);
  roof.rotation.z = 0.12;
  roof.castShadow = true;
  const snow = put(box(0.48, 0.025, 1.0, mat('snow')), -0.24, D + 0.555, 0);
  snow.rotation.z = 0.12;
  snow.visible = false;
  put(box(0.18, 0.035, 0.72, mat('#8a6240')), -0.3, D + 0.17, 0);
  for (const z of [-0.3, 0.3]) put(box(0.14, 0.15, 0.03, iron), -0.3, D + 0.075, z);

  // Two lamps and a blank name board
  const lampMat = new THREE.MeshStandardMaterial({ color: '#f5f0dc', emissive: '#ffe9a8', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  for (const z of [-1.3, 1.5]) {
    put(box(0.04, 0.62, 0.04, iron), -0.35, D + 0.31, z);
    put(box(0.16, 0.03, 0.06, iron), -0.29, D + 0.62, z);
    put(box(0.08, 0.04, 0.06, lampMat), -0.24, D + 0.585, z);
  }
  for (const z of [0.8, 1.2]) put(box(0.03, 0.62, 0.03, iron), -0.3, D + 0.31, z);
  put(box(0.03, 0.16, 0.46, mat('#f1f1ee')), -0.3, D + 0.54, 1.0);

  g.userData.lamp = lampMat;
  g.userData.snow = snow;
  g.userData.phase = 'day'; g.userData.season = 'summer'; g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.lamp.emissiveIntensity = u.phase !== 'day' || u.weather === 'fog' ? 1.6 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
