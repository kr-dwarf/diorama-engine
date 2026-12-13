// Part: car (car-basic@1)
// A small generic passenger car, a mover part (kind: 'mover') with its front at +z. No brand, no logo.
// style 0 sedan (a trunk at the back), 1 hatchback (the cabin runs to the back).
// color 0 white, 1 silver, 2 black, 3 red, 4 blue, 5 green.
// Headlights, tail lights and a lit cabin come on at dusk, night, dawn, and in rain or fog.
export const meta = {
  name: 'car-basic',
  version: 1,
  kind: 'mover',
  speed: 2.8,
  footprint: [1, 1],
  maxHeight: 0.75,
  budget: 600,
  params: {
    color: { type: 'number', min: 0, max: 5, default: 0 },
    style: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#eeece6', '#b9bdc2', '#2c2f33', '#c8463b', '#3e6fb0', '#4d8a5c'];

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const car = new THREE.Group();
  const color = COLORS[Math.min(5, Math.max(0, Math.round(params.color)))];
  const hatch = Math.round(params.style) === 1;

  // Four wheels (touching the ground)
  const wheelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10).rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo, mat('#25282b'));
    w.position.set(sx * 0.24, 0.11, sz * 0.3);
    car.add(w);
  }
  // Lower body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.95), mat(color));
  body.position.y = 0.1 + 0.1;
  body.castShadow = true;
  car.add(body);
  // Cabin and windows (lit at night)
  const glass = mat('glass').clone();
  const cabLen = hatch ? 0.6 : 0.48;
  const cabZ = hatch ? -0.13 : -0.04;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, cabLen), glass);
  cabin.position.set(0, 0.3 + 0.1, cabZ);
  car.add(cabin);
  // Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, cabLen - 0.06), mat(color));
  roof.position.set(0, 0.5 + 0.02, cabZ);
  roof.castShadow = true;
  car.add(roof);
  // Pillars between the windows (body color)
  const pillar = new THREE.BoxGeometry(0.51, 0.2, 0.04);
  for (const pz of [cabZ - cabLen / 2 + 0.02, cabZ + cabLen / 2 - 0.02]) {
    const p = new THREE.Mesh(pillar, mat(color));
    p.position.set(0, 0.4, pz);
    car.add(p);
  }
  // Bumpers
  for (const bz of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.04), mat('#3a3d40'));
    b.position.set(0, 0.13, bz * 0.47);
    car.add(b);
  }
  // Head and tail lights
  const headMat = new THREE.MeshStandardMaterial({ color: '#dcd8c8', emissive: '#000000', roughness: 0.4, flatShading: true });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#7a1f1a', emissive: '#000000', roughness: 0.5, flatShading: true });
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.02), headMat);
    h.position.set(sx * 0.18, 0.24, 0.48);
    car.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.02), tailMat);
    t.position.set(sx * 0.18, 0.24, -0.48);
    car.add(t);
  }
  car.userData = { glass, headMat, tailMat, phase: 'day', weather: 'clear' };
  return car;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.headMat.emissive.set(on ? '#fff1c4' : '#000000');
  u.headMat.emissiveIntensity = on ? 1.4 : 0;
  u.tailMat.emissive.set(on ? '#ff3b2e' : '#000000');
  u.tailMat.emissiveIntensity = on ? 1.2 : 0;
  u.glass.color.set(dark ? '#e8c27a' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#4a3816' : '#000000');
}
