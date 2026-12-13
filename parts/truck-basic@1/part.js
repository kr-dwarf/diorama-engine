// Part: box truck (truck-basic@1)
// A generic small delivery truck, a mover part (kind: 'mover') with its front at +z. No brand, no logo, no lettering.
// color sets the box: 0 white, 1 light gray, 2 blue, 3 green, 4 orange. The cab is white or dark gray (cab 0 or 1).
// Headlights and tail lights come on at dusk, night, dawn, and in rain or fog.
export const meta = {
  name: 'truck-basic',
  version: 1,
  kind: 'mover',
  speed: 2.0,
  footprint: [1, 2],
  maxHeight: 1.15,
  budget: 700,
  params: {
    color: { type: 'number', min: 0, max: 4, default: 0 },
    cab: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const BOXES = ['#eeece6', '#c9ccd0', '#3e6fb0', '#4d8a5c', '#e08a33'];
const CABS = ['#eeece6', '#4a4f55'];

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const truck = new THREE.Group();
  const boxColor = BOXES[Math.min(4, Math.max(0, Math.round(params.color)))];
  const cabColor = CABS[Math.min(1, Math.max(0, Math.round(params.cab)))];
  // Six wheels: two at the front, four at the back
  const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10).rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const z of [0.6, -0.35, -0.65]) {
    const w = new THREE.Mesh(wheelGeo, mat('#25282b'));
    w.position.set(sx * 0.3, 0.14, z);
    truck.add(w);
  }
  // Chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 1.85), mat('#2f3337'));
  chassis.position.y = 0.2;
  truck.add(chassis);
  // Cab with windscreen
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.5, 0.5), mat(cabColor));
  cab.position.set(0, 0.25 + 0.25, 0.65);
  cab.castShadow = true;
  truck.add(cab);
  const glass = mat('glass').clone();
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.2, 0.02), glass);
  screen.position.set(0, 0.62, 0.905);
  truck.add(screen);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.26), glass);
    side.position.set(sx * 0.335, 0.62, 0.7);
    truck.add(side);
  }
  // Cargo box
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.85, 1.25), mat(boxColor));
  box.position.set(0, 0.25 + 0.425, -0.3);
  box.castShadow = true;
  truck.add(box);
  // Rear doors: a dark seam and two handles
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.8, 0.01), mat('#5a5e62'));
  seam.position.set(0, 0.675, -0.93);
  truck.add(seam);
  // Bumper and lights
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.07, 0.04), mat('#3a3d40'));
  bumper.position.set(0, 0.22, 0.92);
  truck.add(bumper);
  const headMat = new THREE.MeshStandardMaterial({ color: '#dcd8c8', emissive: '#000000', roughness: 0.4, flatShading: true });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#7a1f1a', emissive: '#000000', roughness: 0.5, flatShading: true });
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.02), headMat);
    h.position.set(sx * 0.22, 0.34, 0.905);
    truck.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.02), tailMat);
    t.position.set(sx * 0.3, 0.34, -0.935);
    truck.add(t);
  }
  truck.userData = { glass, headMat, tailMat, phase: 'day', weather: 'clear' };
  return truck;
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
