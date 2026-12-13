// Part: driverless shuttle (shuttle@1)
// A mover part (kind: 'mover') with its front at +z that drives on roads. A small rounded pod with no driver's seat:
// big glass sides, the same face at both ends, a light strip front and back, and a sensor dome on the roof that turns
// as it drives. The light strips and the cabin glow after dark and in rain or fog. No brand, no logo.
// color 0 white, 1 silver, 2 mint, 3 graphite.
export const meta = {
  name: 'shuttle',
  version: 1,
  kind: 'mover',
  speed: 2.2,
  footprint: [1, 1],
  maxHeight: 0.85,
  budget: 900,
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#eef0ee', '#b9bdc2', '#9fd3c2', '#3a3f45'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const body = mat(COLORS[Math.max(0, Math.min(3, Math.round(p.color)))]);
  // Small wheels set in at the corners
  const wheelGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.07, 10).rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(new THREE.Mesh(wheelGeo, mat('#25282b')), sx * 0.25, 0.09, sz * 0.3);
  // Low body with rounded ends (a box between two half cylinders)
  const lower = at(box(0.58, 0.2, 0.6, body), 0, 0.2, 0);
  lower.castShadow = true;
  for (const s of [-1, 1]) {
    const end = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.2, 12, 1, false, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI).rotateY(0), body);
    end.scale.z = 0.55;
    at(end, 0, 0.2, s * 0.3).castShadow = true;
  }
  // Glass cabin and a rounded roof
  const glass = mat('glass').clone();
  const cabin = at(box(0.54, 0.3, 0.74, glass), 0, 0.45, 0);
  cabin.castShadow = true;
  for (const s of [-1, 1]) for (const x of [-0.26, 0.26]) at(box(0.04, 0.3, 0.04, body), x, 0.45, s * 0.36);
  const roof = at(box(0.58, 0.06, 0.8, body), 0, 0.63, 0);
  roof.castShadow = true;
  // Light strips across both ends
  const strip = new THREE.MeshStandardMaterial({ color: '#cfe6ff', emissive: '#9fe8ff', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  for (const s of [-1, 1]) at(box(0.4, 0.035, 0.02, strip), 0, 0.27, s * 0.46);
  // A door line on the right side
  at(box(0.005, 0.26, 0.2, mat('#8e9296')), 0.275, 0.45, 0.05);
  // Sensor dome that turns
  at(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.04, 10), mat('metal')), 0, 0.68, 0);
  const sensor = new THREE.Group();
  sensor.position.set(0, 0.7, 0);
  g.add(sensor);
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 10), mat('#2b2f33'));
  dome.position.y = 0.035;
  sensor.add(dome);
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), strip);
  eye.position.set(0, 0.04, 0.06);
  sensor.add(eye);
  g.userData = { glass, strip, sensor, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.strip.emissiveIntensity = on ? 1.5 : 0.35;
  u.glass.color.set(dark ? '#e3edf2' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#2a3d47' : '#000000');
}

export function tick(obj, dt) {
  obj.userData.sensor.rotation.y += dt * 4;
}
