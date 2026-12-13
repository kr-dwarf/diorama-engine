// Part: bus (bus-basic@1)
// A mover part (kind: 'mover'), front at +z. The engine drives it along roads in the right-hand lane.
// color 0 blue (trunk), 1 green (branch), 2 yellow (circular), 3 red (express), after Seoul bus colors.
// Headlights and cabin lights come on at dusk, night, dawn, and in rain or fog.
export const meta = {
  name: 'bus-basic',
  version: 1,
  kind: 'mover',
  speed: 2.2,
  footprint: [1, 2],
  maxHeight: 1.2,
  budget: 800,
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#3f7fbf', '#4f9a5a', '#e0a526', '#d8483a'];

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const bus = new THREE.Group();
  const color = COLORS[Math.min(3, Math.max(0, Math.round(params.color)))];

  // Four wheels (touching the ground)
  const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10).rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo, mat('#26292c'));
    w.position.set(sx * 0.35, 0.16, sz * 0.6);
    bus.add(w);
  }
  // Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.85, 1.9), mat(color));
  body.position.y = 0.18 + 0.425;
  body.castShadow = true;
  bus.add(body);
  // White band along the bottom
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.81, 0.08, 1.91), mat('#f4f2ec'));
  band.position.y = 0.42;
  bus.add(band);
  // Side window band and windshield (cabin light at night)
  const glass = mat('glass').clone();
  const side = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.3, 1.5), glass);
  side.position.set(0, 0.78, -0.1);
  bus.add(side);
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.03), glass);
  front.position.set(0, 0.76, 0.955);
  bus.add(front);
  // Destination sign
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.03), mat('#ffb347'));
  sign.position.set(0, 0.98, 0.955);
  bus.add(sign);
  // Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 1.6), mat('#e9e6df'));
  roof.position.y = 1.03 + 0.03;
  bus.add(roof);
  // Headlights
  const lightMat = new THREE.MeshStandardMaterial({ color: '#d9d4c3', emissive: '#000000', roughness: 0.4, flatShading: true });
  for (const sx of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.03), lightMat);
    l.position.set(sx * 0.26, 0.3, 0.955);
    bus.add(l);
  }
  bus.userData = { glass, lightMat, phase: 'day', weather: 'clear' };
  return bus;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.lightMat.emissive.set(on ? '#fff1c4' : '#000000');
  u.lightMat.emissiveIntensity = on ? 1.5 : 0;
  u.glass.color.set(dark ? '#ffd27a' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#7a5a20' : '#000000');
}
