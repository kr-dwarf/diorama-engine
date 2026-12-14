// Part: a round stack of rice straw kept after the harvest, a jipgari (straw-stack@1)
// 1×1 cell. A round stack with a pointed straw cap, tied round with two ropes, on a few flat stones.
// Fresh and golden in autumn, gray-brown the rest of the year, with snow on the cap in winter.
export const meta = {
  name: 'straw-stack',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.5,
  budget: 800,
  params: {
    size: { type: 'number', min: 0.8, max: 1.2, default: 1 },
  },
  listens: ['season', 'weather'],
};

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const s = params.size;
  const H = 0.62 * s, R = 0.34 + 0.06 * (s - 1);
  // Its own straw material, so the color can follow the seasons without touching shared ones
  const straw = new THREE.MeshStandardMaterial({ color: '#d9b45a', roughness: 1, flatShading: true });

  const stones = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.06, 0.06, 8), mat('#a49e93'));
  stones.position.y = 0.03;
  g.add(stones);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.92, H, 9), straw);
  body.position.y = 0.06 + H / 2;
  body.rotation.y = rng() * Math.PI;
  body.castShadow = true;
  g.add(body);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(R + 0.06, 0.42 * s, 9), straw);
  cap.position.y = 0.06 + H + 0.21 * s - 0.02;
  cap.castShadow = true;
  g.add(cap);
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 5), mat('#a88d52'));
  tuft.position.y = 0.06 + H + 0.42 * s + 0.02;
  g.add(tuft);
  const rope = mat('#8a7346');
  for (const k of [0.3, 0.72]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * (1 - 0.08 * k) + 0.005, 0.018, 3, 12), rope);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06 + H * k;
    g.add(ring);
  }
  const snow = new THREE.Mesh(new THREE.ConeGeometry(R + 0.03, 0.3 * s, 9), mat('snow'));
  snow.position.y = cap.position.y + 0.08 * s;
  snow.visible = false;
  g.add(snow);

  const u = g.userData;
  u.straw = straw;
  u.snow = snow;
  u.season = 'summer'; u.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.straw.color.set(u.season === 'autumn' ? '#d9b45a' : '#b5a074');
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
