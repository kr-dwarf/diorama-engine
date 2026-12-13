// Part: diesel train (diesel-train@1)
// A mover part (kind: 'mover', travel: 'rail') like the long-distance trains of the 1970s-80s: a boxy diesel
// locomotive with a cab at each end, a radiator grille and an exhaust stack, pulling one to three coaches with a
// cream window band. Coach windows and the lamps light up after dark and in rain or fog; the stack puffs a little
// smoke while it runs. No brand, no logo, no number.
// Each car is a child group marked userData.car with userData.length, so the engine can bend the train car by car.
// coaches: 1-3. color 0 dark blue, 1 maroon, 2 green, 3 orange.
export const meta = {
  name: 'diesel-train',
  version: 1,
  kind: 'mover',
  travel: 'rail',
  speed: 2.8,
  footprint: [1, 12],
  maxHeight: 0.9,
  budget: 4000,
  params: {
    coaches: { type: 'number', min: 1, max: 3, default: 2 },
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#2c3f6b', '#7a2a2a', '#2f5d3a', '#c8641e'];
const LOCO = 2.2, COACH = 2.5, GAP = 0.12;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const n = Math.max(1, Math.min(3, Math.round(p.coaches)));
  const paint = mat(COLORS[Math.max(0, Math.min(3, Math.round(p.color)))]);
  const cream = mat('#e9e0c6');
  const dark = mat('#25282b');
  const grey = mat('#5b5f63');
  const glass = new THREE.MeshStandardMaterial({ color: '#2f3a44', emissive: '#000000', roughness: 0.25, flatShading: true });
  const lamp = new THREE.MeshStandardMaterial({ color: '#f3efe0', emissive: '#fff1c4', emissiveIntensity: 0.2, roughness: 0.3, flatShading: true });
  const smokeMat = new THREE.MeshStandardMaterial({ color: '#8e8e8e', transparent: true, opacity: 0.0, roughness: 1, depthWrite: false });
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const lens = [LOCO, ...Array(n).fill(COACH)];
  const total = lens.reduce((a, b) => a + b, 0) + GAP * (lens.length - 1);
  let z = total / 2;
  let smoke = null;
  lens.forEach((L, i) => {
    const car = new THREE.Group();
    car.userData = { car: true, length: L };
    car.position.z = z - L / 2;
    z -= L + GAP;
    const put = (o, x, y, zz) => { o.position.set(x, y, zz); car.add(o); return o; };
    // Bogies and frame
    for (const s of [-1, 1]) {
      put(box(0.5, 0.1, 0.5, grey), 0, 0.05, s * (L / 2 - 0.45));
      for (const w of [-1, 1]) put(box(0.04, 0.12, 0.16, dark), w * 0.27, 0.06, s * (L / 2 - 0.45) + 0.15);
    }
    put(box(0.6, 0.05, L - 0.04, dark), 0, 0.125, 0);
    if (i === 0) {
      // Locomotive: two cabs, a lower hood between them, grille, stack
      for (const e of [-1, 1]) {
        const cab = put(box(0.62, 0.5, 0.5, paint), 0, 0.4, e * (L / 2 - 0.27));
        cab.castShadow = true;
        put(box(0.58, 0.04, 0.54, mat('#3a3d40')), 0, 0.67, e * (L / 2 - 0.27));
        put(box(0.5, 0.15, 0.02, glass), 0, 0.53, e * (L / 2 - 0.01));
        for (const sx of [-1, 1]) put(box(0.006, 0.12, 0.2, glass), sx * 0.313, 0.53, e * (L / 2 - 0.27));
        put(box(0.62, 0.06, 0.01, cream), 0, 0.3, e * (L / 2 - 0.015));
        for (const lx of [-0.2, 0.2]) put(box(0.08, 0.05, 0.02, lamp), lx, 0.22, e * (L / 2 - 0.01));
      }
      const hood = put(box(0.5, 0.4, L - 1.04, paint), 0, 0.35, 0);
      hood.castShadow = true;
      put(box(0.4, 0.03, L - 1.1, mat('#3a3d40')), 0, 0.565, 0);
      for (const sx of [-1, 1]) {
        put(box(0.006, 0.16, L - 1.3, grey), sx * 0.253, 0.38, 0);
        put(box(0.006, 0.05, L - 1.04, cream), sx * 0.253, 0.22, 0);
      }
      const stack = put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), dark), 0, 0.63, 0.2);
      stack.castShadow = true;
      smoke = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), smokeMat);
      smoke.position.set(0, 0.7, 0.2);
      car.add(smoke);
    } else {
      // Coach: body, cream window band with windows, rounded-looking roof, end doors
      const b = put(box(0.62, 0.46, L - 0.08, paint), 0, 0.38, 0);
      b.castShadow = true;
      put(box(0.58, 0.05, L - 0.1, mat('#4a4d50')), 0, 0.635, 0).castShadow = true;
      put(box(0.5, 0.03, L - 0.2, mat('#4a4d50')), 0, 0.675, 0);
      for (const sx of [-1, 1]) {
        put(box(0.006, 0.15, L - 0.3, cream), sx * 0.313, 0.46, 0);
        for (let k = 0; k < 6; k++) put(box(0.008, 0.1, 0.24, glass), sx * 0.315, 0.46, -L / 2 + 0.4 + k * ((L - 0.8) / 5));
        for (const dz of [-1, 1]) put(box(0.008, 0.38, 0.18, mat('#3b2f2a')), sx * 0.315, 0.35, dz * (L / 2 - 0.2));
      }
    }
    // Gangway to the next car
    if (i < lens.length - 1) put(box(0.34, 0.34, GAP + 0.02, dark), 0, 0.34, -(L / 2 + GAP / 2 - 0.01));
    g.add(car);
  });
  g.userData.glow = { glass, lamp, smoke, smokeMat, phase: 'day', weather: 'clear', t: 0 };
  return g;
}

export function react(obj, state) {
  const u = obj.userData.glow;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.lamp.emissiveIntensity = on ? 1.6 : 0.2;
  u.glass.color.set(dark ? '#f0e2bd' : '#2f3a44');
  u.glass.emissive.set(dark ? '#5a4520' : '#000000');
}

// A small puff that rises from the stack, fades and starts again
export function tick(obj, dt) {
  const u = obj.userData.glow;
  u.t = (u.t + dt * 0.9) % 1;
  u.smoke.position.y = 0.7 + u.t * 0.15;
  u.smoke.scale.setScalar(0.6 + u.t * 0.9);
  u.smokeMat.opacity = 0.45 * (1 - u.t);
}
