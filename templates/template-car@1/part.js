// Template: a car (template-car@1). Copy this folder to parts/<your-name>@1, rename meta.name, and change the
// lines marked CHANGE. It already passes node tools/check-part.mjs with no warnings.
//
// What it shows: a road vehicle 1.7 cells long and 0.6 high (a 4.25 m car), facing +z with its wheels at y = 0,
// a body, a glass cabin, four wheels, headlights that glow at dusk and night, and red tail lights.
// The engine drives it: it picks the road, the speed in turns, the stops at lights and the tilt when braking.
export const meta = {
  name: 'template-car',          // CHANGE: your part's name; the folder is <name>@<version>
  version: 1,
  kind: 'mover',
  travel: 'road',
  speed: 2.2,                    // cells per second when cruising
  footprint: [1, 2],             // [width, length]: the car is under 1 wide and under 2 long
  maxHeight: 0.8,
  budget: 700,
  sizeAs: 'car',                 // size chart: 1.5-1.9 long, 0.54-0.68 high
  params: {
    paint: { type: 'number', min: 0, max: 4, default: 0 }, // CHANGE: the body colors
  },
  listens: ['dayPhase'],
};

const PAINT = ['#c8463b', '#3f6ea8', '#f1efe8', '#2b2f33', '#e2b23c'];
const LEN = 1.7, WID = 0.78, R = 0.12; // length along z, width along x, wheel radius

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const body = mat(PAINT[Math.round(p.paint)]);
  const add = (geo, m, x, y, z, shadow = true) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    g.add(mesh);
    return mesh;
  };

  // Four wheels standing on y = 0, axles along x
  const wheelGeo = new THREE.CylinderGeometry(R, R, 0.1, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const x of [-WID / 2 + 0.06, WID / 2 - 0.06]) for (const z of [-LEN / 2 + 0.3, LEN / 2 - 0.3]) add(wheelGeo, mat('metal'), x, R, z);

  // Lower body sits on the wheels; the cabin sits on the body, set back from the front
  add(new THREE.BoxGeometry(WID, 0.24, LEN), body, 0, R + 0.1, 0);
  add(new THREE.BoxGeometry(WID - 0.1, 0.2, LEN * 0.5), mat('glass'), 0, R + 0.32, -0.08);
  add(new THREE.BoxGeometry(WID - 0.06, 0.04, LEN * 0.52), body, 0, R + 0.44, -0.08); // roof

  // Lights on the front (+z) and back
  const heads = [];
  for (const x of [-0.26, 0.26]) {
    heads.push(add(new THREE.BoxGeometry(0.14, 0.06, 0.03), mat('lampGlow'), x, R + 0.14, LEN / 2 + 0.01, false));
    add(new THREE.BoxGeometry(0.14, 0.06, 0.03), mat('signalRed'), x, R + 0.14, -LEN / 2 - 0.01, false);
  }
  // Bumpers: a darker strip front and back
  add(new THREE.BoxGeometry(WID, 0.06, 0.05), mat('metal'), 0, R + 0.0, LEN / 2 - 0.02, false);
  add(new THREE.BoxGeometry(WID, 0.06, 0.05), mat('metal'), 0, R + 0.0, -LEN / 2 + 0.02, false);

  g.userData = { heads, off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffe2a3'), emissiveIntensity: 0.9 }) };
  return g;
}

// Headlights on at dusk and at night: swap the material, never change a shared one in place
export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase === undefined) return;
  const on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
  for (const h of u.heads) h.material = on ? u.on : u.off;
}
