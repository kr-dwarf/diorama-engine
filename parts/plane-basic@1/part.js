// Part: small propeller plane (plane-basic@1)
// A mover part that flies (travel: 'air'), nose at +z. The engine flies it over the board at its own height
// and banks it into turns. The propeller spins. color 0 white and red, 1 yellow, 2 blue, 3 silver.
// Wingtip lights: red on the left wing, green on the right, and a white light on the tail that blinks.
export const meta = {
  name: 'plane-basic',
  version: 1,
  kind: 'mover',
  travel: 'air',
  speed: 3.2,
  footprint: [2, 2],
  maxHeight: 1.0,
  budget: 1200,
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const BODY = ['#f2f0ea', '#e9b83a', '#3f6fa8', '#b9bec4'];
const TRIM = ['#c8463a', '#3a3a3a', '#f2f0ea', '#3f6fa8'];

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const plane = new THREE.Group();
  const c = Math.min(3, Math.max(0, Math.round(params.color)));
  const body = mat(BODY[c]), trim = mat(TRIM[c]);

  // Wheels and struts (the plane stands on them, so the bottom is at y = 0)
  const wheelGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.05, 8).rotateZ(Math.PI / 2);
  const dark = mat('#26292c'), metal = mat('#5a5a5a');
  for (const [x, z] of [[-0.24, 0.28], [0.24, 0.28], [0, -0.56]]) {
    const wh = new THREE.Mesh(wheelGeo, dark);
    wh.position.set(x, 0.07, z);
    plane.add(wh);
  }
  const axle = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.03), metal);
  axle.position.set(0, 0.07, 0.28);
  plane.add(axle);
  for (const z of [0.28, -0.56]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.03), metal);
    strut.position.set(0, 0.18, z);
    plane.add(strut);
  }
  // Fuselage: a long box that narrows at the tail
  const fus = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 1.1), body);
  fus.position.set(0, 0.38, 0.12);
  fus.castShadow = true;
  plane.add(fus);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.6, 4, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), body);
  tail.position.set(0, 0.41, -0.64);
  tail.castShadow = true;
  plane.add(tail);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.14), trim);
  nose.position.set(0, 0.38, 0.74);
  plane.add(nose);
  // Cockpit glass
  const glass = mat('glass').clone();
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.3), glass);
  canopy.position.set(0, 0.55, 0.28);
  plane.add(canopy);
  // Wings with a coloured stripe, and the tail fins
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 0.34), body);
  wing.position.set(0, 0.46, 0.22);
  wing.castShadow = true;
  plane.add(wing);
  for (const sx of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.345), trim);
    band.position.set(sx * 0.7, 0.46, 0.22);
    plane.add(band);
  }
  const stab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.2), body);
  stab.position.set(0, 0.43, -0.84);
  plane.add(stab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.22), trim);
  fin.position.set(0, 0.6, -0.84);
  plane.add(fin);
  // Propeller (spins in tick)
  const prop = new THREE.Group();
  prop.position.set(0, 0.38, 0.83);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.02), mat('#3a3a3a'));
  prop.add(blade);
  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.05), trim);
  prop.add(hub);
  plane.add(prop);
  // Lights: +x is the left wing when the nose points along +z
  const light = col => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.4, roughness: 0.4, flatShading: true });
  const red = light('#e03131'), green = light('#2f9e44'), white = light('#f4f2ec');
  const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.08), red);
  tipL.position.set(0.95, 0.46, 0.22);
  const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.08), green);
  tipR.position.set(-0.95, 0.46, 0.22);
  const strobe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), white);
  strobe.position.set(0, 0.77, -0.86);
  plane.add(tipL, tipR, strobe);
  plane.userData = { prop, glass, red, green, white, phase: 'day', weather: 'clear', bright: 0.4 };
  return plane;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  u.bright = dark || u.weather === 'rain' || u.weather === 'fog' ? 2 : 0.4;
  u.red.emissiveIntensity = u.bright;
  u.green.emissiveIntensity = u.bright;
  u.glass.color.set(dark ? '#ffd27a' : '#3b4a5c');
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  u.prop.rotation.z += dt * 40;
  u.white.emissiveIntensity = (t % 1.2) < 0.12 ? u.bright * 1.5 : 0;
}
