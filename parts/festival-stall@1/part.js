// Part: festival stall (festival-stall@1)
// 1×1 cells. A small wooden pop-up stall for festival nights. On ordinary days it stands shut: a box with its front
// flap down and a rolled canopy. While a festival is on (the 'festival' signal) the flap lifts into a counter, a
// striped canopy unrolls, treats and toys appear on the counter, and a row of paper lanterns along the front glows
// after dark. No sign, logo or lettering. Snow lies on the roof in winter. treats 0 sweets, 1 toys, 2 drinks.
export const meta = {
  name: 'festival-stall',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.1,
  budget: 800,
  sizeAs: 'free',
  params: {
    treats: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['festival', 'dayPhase', 'season', 'weather'],
};

const GOODS = [['#f2a0c0', '#f7d36a', '#9ad0f0'], ['#e8505b', '#4f8fd0', '#62b85a'], ['#f2b233', '#c8463b', '#f4f2ec']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wood = mat('#a8794a'), dark = mat('#6b4a36'), red = mat('#d0452e'), white = mat('#f4f2ec');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  put(box(0.74, 0.55, 0.5, wood), 0, 0.275, -0.12);
  put(box(0.78, 0.05, 0.56, dark), 0, 0.98, -0.12);
  for (const sx of [-1, 1]) put(box(0.05, 0.42, 0.05, dark), sx * 0.36, 0.765, -0.36);
  for (const sx of [-1, 1]) put(box(0.04, 0.42, 0.04, dark), sx * 0.36, 0.765, 0.12);
  // Shut: the flap stands up over the front; open: it drops forward into a counter
  const flap = put(new THREE.Group(), 0, 0.55, 0.13);
  put(box(0.72, 0.42, 0.04, dark), 0, 0.21, 0, flap);
  const rolled = put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.76, 8).rotateZ(Math.PI / 2), red), 0, 0.93, 0.16);
  rolled.castShadow = true;
  // Open: a striped canopy, goods and lanterns
  const open = put(new THREE.Group(), 0, 0, 0);
  const canopy = put(new THREE.Group(), 0, 0.96, 0.12, open);
  for (let i = 0; i < 5; i++) put(box(0.156, 0.02, 0.36, i % 2 ? white : red), -0.312 + i * 0.156, 0, 0.12, canopy);
  canopy.rotation.x = -0.25;
  const goods = GOODS[Math.round(p.treats)];
  for (let i = 0; i < 6; i++) put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 0), mat(goods[i % 3])), -0.25 + i * 0.1, 0.6, 0.2, open);
  const lanterns = [];
  for (const x of [-0.25, 0, 0.25]) {
    put(box(0.006, 0.08, 0.006, dark), x, 0.88, 0.34, open);
    lanterns.push(put(new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat('#f2d8a0')), x, 0.8, 0.34, open));
  }
  const snow = put(box(0.74, 0.02, 0.52, mat('snow')), 0, 1.015, -0.12);
  snow.castShadow = false;
  snow.visible = false;
  open.visible = false;
  g.userData = { flap, rolled, open, lanterns, snow, on: false, night: false, paper: mat('#f2d8a0'), lit: mat('#ffd890', { emissive: new THREE.Color('#ffb040'), emissiveIntensity: 1.2 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.festival !== undefined) u.on = !!s.festival;
  if (s.dayPhase !== undefined) u.night = s.dayPhase === 'dusk' || s.dayPhase === 'night';
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
  u.open.visible = u.on;
  u.rolled.visible = !u.on;
  u.flap.rotation.x = u.on ? Math.PI / 2 : 0;
  u.flap.position.y = u.on ? 0.55 : 0.55;
  for (const l of u.lanterns) l.material = u.on && u.night ? u.lit : u.paper;
}
