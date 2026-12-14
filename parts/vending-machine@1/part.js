// Part: vending machines (vending-machine@1)
// 1×1 cell. Two drink vending machines side by side against a low wall, each with a window of colored cans, a coin
// panel and a pickup slot, and a small round bin for empty cans. The fronts glow after dark and in rain or fog.
// Snow on top in winter. No brand, no text.
// paint 0 red, 1 blue, 2 white.
export const meta = {
  name: 'vending-machine',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.9,
  budget: 700,
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const PAINTS = ['#c8382f', '#2f62b8', '#eef0ee'];
const CANS = ['#e5483b', '#f2b233', '#3fbf6a', '#5fa8e8', '#f4f2ec', '#a98bff'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const body = mat(PAINTS[Math.max(0, Math.min(2, Math.round(p.paint)))]);
  const glow = new THREE.MeshStandardMaterial({ color: '#dfe8ec', emissive: '#f4fbff', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  const snows = [];
  put(box(0.92, 0.02, 0.92, mat('#c9c6bd')), 0, 0.01, 0).receiveShadow = true;
  put(box(0.9, 0.3, 0.08, mat('#b8b2a6')), 0, 0.17, -0.42);
  [-0.21, 0.21].forEach((x, i) => {
    const m = i === 0 ? body : mat(PAINTS[(Math.max(0, Math.min(2, Math.round(p.paint))) + 1) % 3]);
    put(box(0.38, 0.8, 0.32, m), x, 0.42, -0.2).castShadow = true;
    const fz = -0.034;
    put(box(0.3, 0.34, 0.012, glow), x, 0.6, fz);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      put(box(0.04, 0.07, 0.012, mat(CANS[(r * 2 + c + i) % CANS.length])), x - 0.105 + c * 0.07, 0.49 + r * 0.1, fz + 0.008);
    }
    put(box(0.08, 0.12, 0.012, mat('#d9dcd8')), x + 0.1, 0.32, fz);
    put(box(0.26, 0.06, 0.02, mat('#2b2f33')), x, 0.12, fz);
    snows.push(put(box(0.36, 0.03, 0.3, mat('snow')), x, 0.835, -0.2));
  });
  // A round bin for empty cans
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.3, 10), mat('#8a9096')), 0.3, 0.17, 0.25);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 10), mat('#5f8f74')), 0.3, 0.335, 0.25);
  g.userData = { glow, snows, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const dark = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog';
  u.glow.emissiveIntensity = dark ? 1.1 : 0.3;
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = snowy;
}
