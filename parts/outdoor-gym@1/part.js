// Part: outdoor exercise corner (outdoor-gym@1)
// 2×1 cells. The kind of free exercise machines found in town parks: an air walker whose two pedals swing back and
// forth, a waist-twister disk, a pull-up bar and a sit-up bench, on a soft rubber mat. Snow on the mat and the
// bench in winter; nobody exercises in rain or snow, so the pedals hang still. No signs or text.
// paint 0 yellow and green, 1 blue and white, 2 orange and gray.
export const meta = {
  name: 'outdoor-gym',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.2,
  budget: 900,
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season', 'weather'],
};

const PAINTS = [['#e8c23a', '#3fa564'], ['#3f7fd0', '#eef0ee'], ['#ef8a3a', '#8a9096']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  const [ca, cb] = PAINTS[Math.max(0, Math.min(2, Math.round(p.paint)))];
  const A = mat(ca), B = mat(cb);
  const snows = [];
  // Rubber mat
  put(box(1.92, 0.03, 0.9, mat('#a8563f')), 0, 0.015, 0).receiveShadow = true;
  snows.push(put(box(1.88, 0.02, 0.86, mat('snow')), 0, 0.04, 0));
  // Air walker: an A-frame with two pedals hanging from the top bar
  const WX = -0.6;
  for (const z of [-0.25, 0.25]) put(box(0.06, 0.9, 0.06, A), WX, 0.48, z);
  put(box(0.08, 0.06, 0.56, B), WX, 0.95, 0);
  const legs = [];
  for (const z of [-0.1, 0.1]) {
    const leg = put(new THREE.Group(), WX, 0.92, z);
    put(box(0.04, 0.62, 0.04, B), 0, -0.31, 0, leg);
    put(box(0.2, 0.03, 0.08, A), 0.03, -0.62, 0, leg);
    legs.push(leg);
  }
  // Waist twister: a low post with a turning disk and a hand bar
  const TX = -0.05;
  put(box(0.06, 0.12, 0.06, A), TX, 0.09, 0.15);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 12), B), TX, 0.165, 0.15);
  put(box(0.05, 0.8, 0.05, A), TX, 0.43, -0.25);
  put(box(0.3, 0.05, 0.05, B), TX, 0.8, -0.25);
  // Pull-up bar
  for (const x of [0.3, 0.62]) put(box(0.06, 1.1, 0.06, A), x, 0.58, -0.3);
  put(box(0.38, 0.04, 0.04, B), 0.46, 1.08, -0.3);
  // Sit-up bench
  put(box(0.24, 0.05, 0.62, B), 0.62, 0.3, 0.15).rotation.x = 0.25;
  put(box(0.06, 0.32, 0.06, A), 0.62, 0.17, -0.1);
  put(box(0.06, 0.22, 0.06, A), 0.62, 0.11, 0.4);
  snows.push(put(box(0.2, 0.03, 0.56, mat('snow')), 0.62, 0.34, 0.15));
  snows[1].rotation.x = 0.25;
  g.userData = { legs, snows, t: 0, still: false, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = snowy;
  u.still = snowy || u.weather === 'rain';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  const a = u.still ? 0 : Math.sin(u.t * 1.8) * 0.35;
  u.legs[0].rotation.z = a;
  u.legs[1].rotation.z = -a;
}
