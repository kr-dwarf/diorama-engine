// Part: cycle rickshaw (rickshaw@1)
// 1×2 cells. A three-wheeled pedal taxi: a rider on a bicycle front with a saddle and handlebars, a cushioned bench
// for two at the back under a folding hood, painted mudguards and a small bell. No name, number or lettering. A
// little lamp on the front glows at dusk and night, and the wheels turn as it goes. paint 0 red, 1 blue, 2 yellow.
export const meta = {
  name: 'rickshaw',
  version: 1,
  kind: 'mover',
  travel: 'road',
  speed: 0.9,
  footprint: [1, 2],
  maxHeight: 0.9,
  budget: 900,
  sizeAs: 'small',
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase'],
};

const PAINT = ['#c8463b', '#3f6ea8', '#e2b23c'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const paint = mat(PAINT[Math.round(p.paint)]), dark = mat('metal'), hood = mat('#2b2f33');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  const R = 0.14;
  const wheelGeo = new THREE.TorusGeometry(R - 0.015, 0.015, 4, 12).rotateY(Math.PI / 2);
  const wheels = [];
  wheels.push(put(new THREE.Mesh(wheelGeo, dark), 0, R, 0.45));
  for (const sx of [-1, 1]) wheels.push(put(new THREE.Mesh(wheelGeo, dark), sx * 0.3, R, -0.3));
  for (const w of wheels) put(box(0.01, (R - 0.02) * 2, 0.01, dark), 0, 0, 0, w);
  // Front frame, saddle and handlebars
  put(box(0.03, 0.03, 0.65, dark), 0, R + 0.08, 0.15);
  put(box(0.03, 0.35, 0.03, dark), 0, R + 0.17, 0.45);
  put(box(0.3, 0.025, 0.025, dark), 0, R + 0.35, 0.43);
  put(box(0.03, 0.2, 0.03, dark), 0, R + 0.17, 0.12);
  put(box(0.08, 0.03, 0.12, mat('#2b2420')), 0, R + 0.28, 0.12);
  // Seat box for passengers with a hood
  put(box(0.66, 0.04, 0.12, dark), 0, R, -0.3); // rear axle
  put(box(0.62, 0.22, 0.42, paint), 0, R + 0.12, -0.32);
  put(box(0.56, 0.08, 0.3, mat('#d0577a')), 0, R + 0.27, -0.32);
  put(box(0.56, 0.22, 0.06, mat('#d0577a')), 0, R + 0.38, -0.49);
  const hoodM = put(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 10, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), hood), 0, R + 0.3, -0.42);
  hoodM.scale.set(1, 0.8, 0.7);
  hoodM.castShadow = true;
  for (const sx of [-1, 1]) put(box(0.14, 0.03, 0.26, paint), sx * 0.3, R + 0.15, -0.3); // mudguards
  const lamp = put(box(0.06, 0.06, 0.04, mat('lampGlow')), 0, R + 0.3, 0.5);
  g.userData = { wheels, lamp, off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffe2a3'), emissiveIntensity: 1.0 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) u.lamp.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.on : u.off;
}

export function tick(obj, dt) {
  for (const w of obj.userData.wheels) w.rotation.x += dt * 4;
}
