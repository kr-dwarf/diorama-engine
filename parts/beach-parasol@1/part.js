// Part: beach parasol (beach-parasol@1)
// 1×1 cells. A striped beach parasol over two sun loungers on a patch of sand, with a towel and a cool box. In winter
// nobody is on the beach: the parasol is furled round its pole and snow lies on the loungers. colors 0 red and white,
// 1 blue and white, 2 yellow and green.
export const meta = {
  name: 'beach-parasol',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.0,
  budget: 600,
  params: {
    colors: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season', 'weather'],
};

const STRIPES = [['#d6453a', '#f6f4ee'], ['#3f78c8', '#f6f4ee'], ['#f0c53a', '#3f9a5a']];
const TOP = 0.92, R = 0.44, H = 0.16;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  const [ca, cb] = STRIPES[Math.max(0, Math.min(2, Math.round(p.colors)))].map(c => mat(c));
  // Sand
  put(box(0.96, 0.03, 0.96, mat('sand')), 0, 0.015, 0).receiveShadow = true;
  // Pole and the canopy, eight wedges in two colors, hung from its tip
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, TOP - 0.02, 6), mat('#e8e6df')), 0, 0.02 + (TOP - 0.02) / 2, 0);
  const canopy = put(new THREE.Group(), 0, TOP, 0);
  for (let i = 0; i < 8; i++) {
    const geo = new THREE.ConeGeometry(R, H, 2, 1, true, i * Math.PI / 4, Math.PI / 4);
    geo.translate(0, -H / 2, 0);
    const w = put(new THREE.Mesh(geo, i % 2 ? cb : ca), 0, 0, 0, canopy);
    w.castShadow = true;
  }
  put(new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), ca), 0, 0.01, 0, canopy);
  // Two loungers with a raised back
  const frame = mat('#ffffff'), pad = ca;
  const snows = [];
  for (const x of [-0.22, 0.22]) {
    put(box(0.2, 0.06, 0.48, frame), x, 0.06, 0.08);
    put(box(0.18, 0.02, 0.46, pad), x, 0.1, 0.08);
    const back = put(box(0.2, 0.03, 0.22, frame), x, 0.16, -0.2);
    back.rotation.x = -0.6;
    const s = put(box(0.18, 0.02, 0.4, mat('snow')), x, 0.12, 0.1);
    s.visible = false;
    snows.push(s);
  }
  // Towel on the sand and a cool box
  put(box(0.18, 0.01, 0.3, mat('#f2a7b8')), 0, 0.035, 0.28);
  put(box(0.16, 0.12, 0.11, mat('#2f82c8')), 0.36, 0.09, -0.36);
  put(box(0.17, 0.02, 0.12, frame), 0.36, 0.16, -0.36);
  g.userData = { canopy, snows, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const winter = u.season === 'winter' || u.weather === 'snow';
  u.canopy.scale.set(winter ? 0.12 : 1, winter ? 3.2 : 1, winter ? 0.12 : 1);
  for (const s of u.snows) s.visible = winter;
}
