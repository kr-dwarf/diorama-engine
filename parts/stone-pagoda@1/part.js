// Part: stone-pagoda (stone-pagoda@1)
// 1×1 cell. A three-storey granite pagoda in the manner of old Korean temple ones: a two-step base, three storeys each
// a plain body under a broad thin roof stone on stepped brackets, and a slim finial of stacked rings on top. No
// carving of writing. People come to see it (does 'visit'). Snow lies on the roof stones in winter.
export const meta = {
  name: 'stone-pagoda',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.7,
  budget: 700,
  params: {
    tone: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
  does: ['visit'],
};

const TONES = [['#bdb6a9', '#a8a194'], ['#c9c3b8', '#b4ada0']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const [light, deep] = TONES[Math.max(0, Math.min(1, Math.round(p.tone || 0)))];
  const a = mat(light), b = mat(deep), snowM = mat('#f4f6f8');
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const snow = new THREE.Group();
  snow.visible = false;
  g.add(snow);
  // Two-step base, each step with a low top slab
  put(box(0.82, 0.16, 0.82, b), 0, 0.08, 0).receiveShadow = true;
  put(box(0.86, 0.03, 0.86, a), 0, 0.175, 0);
  put(box(0.6, 0.16, 0.6, b), 0, 0.27, 0);
  put(box(0.64, 0.03, 0.64, a), 0, 0.365, 0);
  // Three storeys: a body, two bracket steps, then a wide thin roof stone with its corners just lifted
  let y = 0.38;
  for (let k = 0; k < 3; k++) {
    const w = 0.3 - k * 0.04, bh = k === 0 ? 0.2 : 0.1, rw = 0.62 - k * 0.07;
    put(box(w, bh, w, a), 0, y + bh / 2, 0);
    y += bh;
    put(box(w + 0.05, 0.025, w + 0.05, b), 0, y + 0.012, 0);
    put(box(w + 0.12, 0.025, w + 0.12, b), 0, y + 0.037, 0);
    y += 0.05;
    put(box(rw, 0.04, rw, a), 0, y + 0.02, 0);
    put(box(rw - 0.12, 0.025, rw - 0.12, a), 0, y + 0.052, 0);
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) put(box(0.05, 0.02, 0.05, a), sx * (rw / 2 - 0.025), y + 0.05, sz * (rw / 2 - 0.025));
    const s = box(rw - 0.04, 0.012, rw - 0.04, snowM);
    s.position.y = y + 0.07;
    snow.add(s);
    y += 0.065;
  }
  // Finial: a square foot, then rings and a jewel on a slim rod
  put(box(0.09, 0.05, 0.09, b), 0, y + 0.025, 0);
  y += 0.05;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 5), b), 0, y + 0.15, 0);
  for (let k = 0; k < 4; k++) put(new THREE.Mesh(new THREE.CylinderGeometry(0.035 - k * 0.005, 0.035 - k * 0.005, 0.02, 8), a), 0, y + 0.05 + k * 0.055, 0);
  put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.025, 0), a), 0, y + 0.31, 0);
  g.userData = { snow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
