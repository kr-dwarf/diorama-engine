// Part: lifeguard tower (lifeguard-tower@1)
// 1×1 cells. A tall white wooden lookout on four legs at the top of the beach: a ladder up the front, a seat under a
// small roof, a red and white life ring hung on the rail, and a flag on a pole beside it that streams in the wind. The
// flag tells swimmers what the sea is like: green on clear days, yellow when cloudy, red in rain, fog or snow. Snow on
// the roof in winter. No text.
export const meta = {
  name: 'lifeguard-tower',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.8,
  budget: 800,
  params: {},
  listens: ['season', 'weather'],
};

const FLAGS = { clear: '#3faa5a', cloudy: '#f0c53a' };
const DECK = 0.78;

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  const white = mat('#f4f3ee'), blue = mat('#3f78c8'), red = mat('#d6453a');
  put(box(0.96, 0.03, 0.96, mat('sand')), 0, 0.015, 0).receiveShadow = true;
  // Four legs with cross braces
  for (const x of [-0.26, 0.26]) for (const z of [-0.26, 0.26]) put(box(0.05, DECK, 0.05, white), x, 0.03 + DECK / 2, z).castShadow = true;
  for (const z of [-0.26, 0.26]) put(box(0.52, 0.03, 0.03, white), 0, 0.35, z);
  for (const x of [-0.26, 0.26]) put(box(0.03, 0.03, 0.52, white), x, 0.35, 0);
  // Deck, rails and the seat
  put(box(0.62, 0.04, 0.62, blue), 0, DECK + 0.03, 0);
  for (const [x, z, w, d] of [[0, -0.29, 0.6, 0.03], [-0.29, 0, 0.03, 0.6], [0.29, 0, 0.03, 0.6], [-0.18, 0.29, 0.24, 0.03], [0.18, 0.29, 0.24, 0.03]]) {
    put(box(w, 0.03, d, white), x, DECK + 0.22, z);
  }
  for (const [x, z] of [[-0.29, -0.29], [0.29, -0.29], [-0.29, 0.29], [0.29, 0.29]]) put(box(0.03, 0.2, 0.03, white), x, DECK + 0.14, z);
  put(box(0.3, 0.12, 0.2, white), 0, DECK + 0.11, -0.12);
  put(box(0.3, 0.2, 0.03, white), 0, DECK + 0.27, -0.22);
  // Roof on two back posts and two front posts
  for (const [x, z] of [[-0.27, -0.27], [0.27, -0.27], [-0.27, 0.27], [0.27, 0.27]]) put(box(0.03, 0.5, 0.03, white), x, DECK + 0.3, z);
  const roof = put(box(0.68, 0.04, 0.68, red), 0, DECK + 0.57, 0);
  roof.castShadow = true;
  const snow = put(box(0.62, 0.03, 0.62, mat('snow')), 0, DECK + 0.6, 0);
  snow.visible = false;
  // Ladder up the front
  for (const x of [-0.09, 0.09]) {
    const rail = put(box(0.025, 0.86, 0.025, white), x, 0.43, 0.38);
    rail.rotation.x = -0.25;
  }
  for (let i = 0; i < 5; i++) {
    const y = 0.12 + i * 0.15;
    put(box(0.18, 0.02, 0.025, white), 0, y, 0.38 + (0.43 - y) * Math.tan(0.25));
  }
  // Life ring on the front rail
  const ring = put(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 4, 12), red), 0.2, DECK + 0.14, 0.31);
  for (let i = 0; i < 4; i++) {
    const b = put(box(0.025, 0.05, 0.05, white), 0.2 + Math.cos(i * Math.PI / 2) * 0.07, DECK + 0.14 + Math.sin(i * Math.PI / 2) * 0.07, 0.31);
    b.rotation.z = i * Math.PI / 2;
  }
  ring.castShadow = true;
  // Flag pole on the corner and the flag, hinged on the pole so it can stream
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 6), mat('metal')), -0.3, DECK + 0.62, -0.3);
  const flagMat = new THREE.MeshStandardMaterial({ color: FLAGS.clear, roughness: 0.7, flatShading: true, side: THREE.DoubleSide });
  const flag = put(new THREE.Group(), -0.3, DECK + 0.84, -0.3);
  put(box(0.2, 0.12, 0.008, flagMat), 0.1, 0, 0, flag);
  g.userData = { flag, flagMat, snow, t: 0, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.flagMat.color.set(FLAGS[u.weather] || '#d6453a');
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  // The flag swings about the pole, more in rough weather
  const k = u.weather === 'rain' || u.weather === 'snow' ? 0.45 : 0.25;
  u.flag.rotation.y = 0.6 + Math.sin(u.t * 2.6) * k;
}
