// Part: oil lamp on a post (oil-lamp@1)
// 1×1 cell. An old platform lamp: a wooden post on a small footing, an iron bracket and a square glass lantern
// with a little roof. It is lit from dusk to dawn and in fog, and snow settles on the lantern roof in winter.
export const meta = {
  name: 'oil-lamp',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.2,
  budget: 300,
  params: {},
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const wood = mat('#5c4632'), dark = mat('#2c2c2e');
  const glow = new THREE.MeshStandardMaterial({ color: '#d8d2bf', emissive: '#ffcf7a', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  put(box(0.18, 0.06, 0.18, mat('#9a948a')), 0, 0.03, 0);
  const post = put(box(0.07, 0.95, 0.07, wood), 0, 0.06 + 0.475, 0);
  post.castShadow = true;
  put(box(0.03, 0.03, 0.22, dark), 0, 0.95, 0.1);
  put(box(0.02, 0.12, 0.02, dark), 0, 0.89, 0.2);
  put(box(0.12, 0.14, 0.12, glow), 0, 0.88, 0.2);
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) put(box(0.014, 0.15, 0.014, dark), x * 0.06, 0.88, 0.2 + z * 0.06);
  put(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.07, 4).rotateY(Math.PI / 4), dark), 0, 0.985, 0.2);
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.04, 4).rotateY(Math.PI / 4), mat('snow')), 0, 1.02, 0.2);
  snow.visible = false;
  g.userData.glow = glow;
  g.userData.snow = snow;
  g.userData.phase = 'day'; g.userData.season = 'summer'; g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.glow.emissiveIntensity = u.phase !== 'day' || u.weather === 'fog' ? 1.5 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
