// Part: railway water tower (water-tower@1)
// 2×2 cells. The tank steam engines filled up from: a round wooden tank bound with iron hoops on four braced
// timber legs, a cone roof, a ladder up one leg and a long spout that hangs folded at the side. It stands beside
// the track. Snow lies on the roof in winter, and a drip of water falls from the spout in rain.
// wood 0 weathered brown, 1 red-brown.
export const meta = {
  name: 'water-tower',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2.6,
  budget: 1400,
  params: {
    wood: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
};

const WOODS = ['#7d6450', '#7e3f2e'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const wood = mat(WOODS[Math.max(0, Math.min(1, Math.round(p.wood)))]);
  const timber = mat('#5d4a3a'), iron = mat('#3c3f42'), stone = mat('#8f8a80');
  const snowMat = new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 1, flatShading: true });
  const dropMat = new THREE.MeshStandardMaterial({ color: '#9cc3dc', transparent: true, opacity: 0, roughness: 0.2, depthWrite: false });
  const LEG = 1.2;
  // Footings and legs, leaning in a little, with cross braces
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(box(0.2, 0.08, 0.2, stone), sx * 0.55, 0.04, sz * 0.55);
    const leg = put(box(0.08, LEG, 0.08, timber), sx * 0.5, 0.08 + LEG / 2, sz * 0.5);
    leg.rotation.z = sx * 0.04; leg.rotation.x = -sz * 0.04;
    leg.castShadow = true;
  }
  for (const s of [-1, 1]) {
    for (const [y, a] of [[0.45, 0.62], [0.95, -0.62]]) {
      const bx = put(box(1.25, 0.04, 0.03, timber), 0, y, s * 0.5); bx.rotation.z = a;
      const bz = put(box(0.03, 0.04, 1.25, timber), s * 0.5, y, 0); bz.rotation.x = a;
    }
  }
  // Deck under the tank
  put(box(1.2, 0.06, 1.2, timber), 0, 0.08 + LEG + 0.03, 0);
  // Tank with hoops
  const T0 = 0.08 + LEG + 0.06, TH = 0.7;
  const tank = put(new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, TH, 16), wood), 0, T0 + TH / 2, 0);
  tank.castShadow = true;
  for (const hy of [0.12, 0.35, 0.58]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.6 - hy * 0.06 + 0.01, 0.6 - hy * 0.06 + 0.015, 0.03, 16), iron), 0, T0 + hy, 0);
  // Cone roof and a small vent
  const roof = put(new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.36, 16), mat('#4a4b4d')), 0, T0 + TH + 0.18, 0);
  roof.castShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 8), iron), 0, T0 + TH + 0.4, 0);
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.3, 16), snowMat), 0, T0 + TH + 0.22, 0);
  snow.visible = false;
  // Ladder up one leg to the tank's rim
  for (const lx of [-0.1, 0.1]) put(box(0.02, LEG + TH, 0.02, iron), 0.25 + lx, 0.08 + (LEG + TH) / 2, 0.62);
  for (let k = 0; k < 9; k++) put(box(0.2, 0.015, 0.015, iron), 0.25, 0.2 + k * 0.2, 0.62);
  // The spout: a pipe out of the tank's side, its long chute hanging down, folded up out of the way
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 8).rotateZ(Math.PI / 2), iron), -0.66, T0 + 0.15, 0);
  const chute = put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 8), iron), -0.78, T0 - 0.25, 0);
  chute.rotation.z = -0.25;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), iron), -0.72, T0 + 0.05, 0.08);
  const drop = put(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), dropMat), -0.88, T0 - 0.66, 0);
  g.userData.tower = { snow, drop, dropMat, wet: false, t: 0, y0: T0 - 0.66 };
  return g;
}

export function react(obj, state) {
  const u = obj.userData.tower;
  if (state.season) u.snow.visible = state.season === 'winter';
  if (state.weather) u.wet = state.weather === 'rain';
}

// A drop of water falls from the spout now and then while it rains
export function tick(obj, dt) {
  const u = obj.userData.tower;
  if (!u.wet) { u.dropMat.opacity = 0; return; }
  u.t = (u.t + dt * 0.8) % 1;
  u.drop.position.y = u.y0 - u.t * 0.8;
  u.dropMat.opacity = 0.8 * (1 - u.t);
}
