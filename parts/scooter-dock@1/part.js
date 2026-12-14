// Part: e-scooter dock (scooter-dock@1)
// 1×1 cell. A low white docking rail on a painted pad with one to four shared electric scooters standing in it,
// each with a small status light on its post. The lights glow green after dark and in rain or fog. Snow lies on
// the decks in winter. No brand, no numbers, no text.
// count 1 to 4 scooters; paint 0 mint, 1 coral, 2 sky blue.
export const meta = {
  name: 'scooter-dock',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 900,
  params: {
    count: { type: 'number', min: 1, max: 4, default: 4 },
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const PAINTS = ['#5fc9a0', '#f07a63', '#5fa8e8'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const count = Math.max(1, Math.min(4, Math.round(p.count)));
  const paint = mat(PAINTS[Math.max(0, Math.min(2, Math.round(p.paint)))]);
  const dark = mat('#2b2f33');
  const white = mat('#eef0ee');
  const lamps = new THREE.MeshStandardMaterial({ color: '#3fbf6a', emissive: '#5fe08a', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  // Pad with a white edge and the docking rail at the back
  put(box(0.92, 0.02, 0.92, mat('#6f8f9f')), 0, 0.01, 0).receiveShadow = true;
  put(box(0.92, 0.015, 0.05, white), 0, 0.0125, 0.435);
  put(box(0.86, 0.08, 0.08, white), 0, 0.06, -0.38);
  const snows = [];
  const xs = [-0.33, -0.11, 0.11, 0.33];
  for (let i = 0; i < 4; i++) {
    const x = xs[i];
    // A docking post for every slot, with its status light
    put(box(0.06, 0.26, 0.05, white), x, 0.13, -0.32);
    put(box(0.05, 0.03, 0.012, lamps), x, 0.22, -0.29);
    if (i >= count) continue;
    // Scooter: deck, two wheels, stem and handlebar
    put(box(0.07, 0.03, 0.44, paint), x, 0.06, 0.02);
    for (const z of [-0.2, 0.22]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10).rotateZ(Math.PI / 2), dark), x, 0.045, z);
    put(box(0.025, 0.6, 0.025, paint), x, 0.37, 0.24);
    put(box(0.16, 0.025, 0.025, dark), x, 0.68, 0.24);
    const s = put(box(0.07, 0.02, 0.36, mat('snow')), x, 0.085, 0.0);
    s.visible = false;
    snows.push(s);
  }
  g.userData = { lamps, snows, count, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.lamps.emissiveIntensity = dark ? 1.2 : 0.25;
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = snowy;
}
