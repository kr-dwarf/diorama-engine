// Part: parked delivery motorbike (delivery-bike@1)
// 1×1 cell. A small step-through motorbike of the 1980s on its stand, with a leg shield, a round headlamp, a seat
// and a red delivery box on the rear rack (no name or text). Three body colors. Snow on the seat and box in winter.
export const meta = {
  name: 'delivery-bike',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.7,
  budget: 500,
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season', 'weather'],
};

const BODIES = ['#c8463b', '#3f7fb8', '#e0e0dc'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const body = mat(BODIES[Math.max(0, Math.min(2, Math.round(p.paint)))]);
  const dark = mat('#2c2c2e'), steel = mat('#8a8f93');
  for (const x of [-0.25, 0.25]) {
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12).rotateX(Math.PI / 2), dark), x, 0.1, 0);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 8).rotateX(Math.PI / 2), steel), x, 0.1, 0);
  }
  put(box(0.56, 0.05, 0.04, steel), 0, 0.12, 0);
  put(box(0.12, 0.03, 0.06, dark), 0.25, 0.215, 0);
  // Leg shield and steering column at the front, body and seat at the back
  const shield = put(box(0.06, 0.3, 0.14, body), 0.14, 0.27, 0);
  shield.castShadow = true;
  put(box(0.03, 0.1, 0.03, steel), 0.16, 0.47, 0);
  put(box(0.03, 0.03, 0.32, steel), 0.16, 0.52, 0);
  put(box(0.06, 0.07, 0.08, body), 0.18, 0.48, 0);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10).rotateZ(Math.PI / 2), mat('#f2ead0')), 0.22, 0.48, 0);
  put(box(0.3, 0.14, 0.12, body), -0.08, 0.21, 0);
  put(box(0.26, 0.05, 0.12, dark), -0.08, 0.3, 0);
  // Rear rack and delivery box
  put(box(0.22, 0.02, 0.16, steel), -0.3, 0.3, 0);
  put(box(0.2, 0.18, 0.2, mat('#b02a24')), -0.3, 0.4, 0);
  put(box(0.21, 0.02, 0.21, mat('#d8d4cc')), -0.3, 0.5, 0);
  put(box(0.02, 0.12, 0.02, steel), -0.05, 0.06, 0.03);
  const seatSnow = put(box(0.22, 0.025, 0.11, mat('snow')), -0.03, 0.335, 0);
  const boxSnow = put(box(0.19, 0.025, 0.19, mat('snow')), -0.3, 0.52, 0);
  seatSnow.visible = boxSnow.visible = false;
  g.userData = { snows: [seatSnow, boxSnow], season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const snow = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snows) m.visible = snow;
}
