// Part: electric commuter train (train@1)
// A mover part (kind: 'mover', travel: 'rail') that runs on rails. Two to four silver cars with a colored stripe,
// a dark window band, doors on both sides and a driver's cab with a sloped windshield at each end, so it can run
// either way. A pantograph on the first car touches the (unseen) wire. Windows and lamps light up after dark and
// in rain or fog. No brand, no logo, no number.
// Each car is a child group marked userData.car with userData.length, so the engine can bend the train car by car.
// cars: 2-4. stripe 0 green, 1 blue, 2 orange, 3 red.
export const meta = {
  name: 'train',
  version: 1,
  kind: 'mover',
  travel: 'rail',
  speed: 3.2,
  footprint: [1, 12],
  maxHeight: 0.95,
  budget: 4000,
  params: {
    cars: { type: 'number', min: 2, max: 4, default: 3 },
    stripe: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const STRIPES = ['#2f9e5a', '#2f6fc4', '#e07a1f', '#c8372d'];
const LEN = 2.6, GAP = 0.12;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const n = Math.max(2, Math.min(4, Math.round(p.cars)));
  const body = mat('#d9dde0');
  const stripe = mat(STRIPES[Math.max(0, Math.min(3, Math.round(p.stripe)))]);
  const dark = mat('#2b3035');
  const under = mat('#3a3d40');
  // Own materials for what lights up, so other parts never glow with it
  const glass = new THREE.MeshStandardMaterial({ color: '#33404c', emissive: '#000000', roughness: 0.25, flatShading: true });
  const lamp = new THREE.MeshStandardMaterial({ color: '#f3efe0', emissive: '#fff1c4', emissiveIntensity: 0.2, roughness: 0.3, flatShading: true });
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const total = n * LEN + (n - 1) * GAP;
  for (let i = 0; i < n; i++) {
    const car = new THREE.Group();
    car.userData = { car: true, length: LEN };
    car.position.z = total / 2 - i * (LEN + GAP) - LEN / 2;
    const put = (o, x, y, z) => { o.position.set(x, y, z); car.add(o); return o; };
    // Two bogies with their wheels, standing on the rails
    for (const s of [-1, 1]) {
      put(box(0.5, 0.1, 0.5, under), 0, 0.05, s * 0.85);
      for (const w of [-1, 1]) put(box(0.04, 0.12, 0.16, dark), w * 0.27, 0.06, s * 0.85 + 0.15);
    }
    // Floor frame and body
    put(box(0.6, 0.05, LEN - 0.04, under), 0, 0.125, 0);
    put(box(0.62, 0.44, LEN - 0.1, body), 0, 0.37, 0).castShadow = true;
    // Roof with a gentle hump and some boxes on it
    put(box(0.56, 0.05, LEN - 0.14, mat('#c6cacd')), 0, 0.615, 0).castShadow = true;
    put(box(0.3, 0.05, 0.5, mat('#9aa0a5')), 0, 0.665, i === 0 ? -0.5 : 0);
    // Stripe and window band on both sides
    for (const sx of [-1, 1]) {
      put(box(0.006, 0.05, LEN - 0.12, stripe), sx * 0.313, 0.23, 0);
      put(box(0.006, 0.13, LEN - 0.5, glass), sx * 0.313, 0.45, 0);
      // Two doors, each a slightly darker panel with a window
      for (const dz of [-0.7, 0.7]) {
        put(box(0.008, 0.36, 0.26, mat('#c4c9cc')), sx * 0.314, 0.34, dz);
        put(box(0.01, 0.12, 0.16, glass), sx * 0.315, 0.45, dz);
      }
    }
    // Cabs at both ends of the train: sloped windshield, a stripe and two lamps
    const cabEnds = [];
    if (i === 0) cabEnds.push(1);
    if (i === n - 1) cabEnds.push(-1);
    for (const e of cabEnds) {
      const z0 = e * (LEN / 2 - 0.05);
      const nose = put(box(0.6, 0.3, 0.08, body), 0, 0.3, z0 + e * 0.04);
      nose.castShadow = true;
      const ws = put(box(0.52, 0.2, 0.03, glass), 0, 0.5, z0 + e * 0.025);
      ws.rotation.x = e * -0.25;
      put(box(0.6, 0.05, 0.01, stripe), 0, 0.23, z0 + e * 0.085);
      for (const lx of [-0.2, 0.2]) put(box(0.08, 0.05, 0.02, lamp), lx, 0.31, z0 + e * 0.09);
    }
    // Gangway between cars
    if (i < n - 1) put(box(0.36, 0.38, GAP + 0.02, dark), 0, 0.36, -(LEN / 2 + GAP / 2 - 0.01));
    // Pantograph on the first car: a folding frame on the roof and a bar on top
    if (i === 0) {
      put(box(0.34, 0.03, 0.08, dark), 0, 0.655, 0.42);
      for (const sx of [-0.1, 0.1]) {
        const mast = put(box(0.03, 0.26, 0.03, dark), sx, 0.765, 0.4);
        mast.rotation.x = 0.35;
      }
      put(box(0.42, 0.025, 0.06, dark), 0, 0.9, 0.355);
    }
    g.add(car);
  }
  g.userData.glow = { glass, lamp, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, state) {
  const u = obj.userData.glow;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.lamp.emissiveIntensity = on ? 1.6 : 0.2;
  u.glass.color.set(dark ? '#f2e7c8' : '#33404c');
  u.glass.emissive.set(dark ? '#5a4a22' : '#000000');
}
