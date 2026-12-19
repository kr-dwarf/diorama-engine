// Part: baggage carts (baggage-carts@1)
// 1×2 cells. A short train of three low open baggage carts coupled together, each on four small wheels with a
// canvas roof on posts and a heap of suitcases in bright colours. No name or lettering. The canvas flaps a little
// in rain and snow, and snow settles on the roofs in winter. load 0 full, 1 half, 2 empty.
export const meta = {
  name: 'baggage-carts',
  version: 1,
  footprint: [1, 2],
  maxHeight: 0.6,
  budget: 1000,
  sizeAs: 'free',
  params: {
    load: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season', 'weather'],
};

const BAGS = ['#c8463b', '#3f6ea8', '#2b2f33', '#e2b23c', '#4f8a5b', '#7a4f8a'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const frame = mat('#4a5056'), deck = mat('#8a8f94'), roof = mat('#3e6b8a');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  const wheel = new THREE.CylinderGeometry(0.05, 0.05, 0.04, 8).rotateZ(Math.PI / 2);
  const load = Math.round(p.load || 0), roofs = [], snow = [];
  for (let i = 0; i < 3; i++) {
    const z = 0.62 - i * 0.6;
    for (const sx of [-1, 1]) for (const dz of [-0.17, 0.17]) put(new THREE.Mesh(wheel, mat('metal')), sx * 0.25, 0.05, z + dz);
    put(box(0.5, 0.04, 0.5, deck), 0, 0.12, z);
    for (const sx of [-1, 1]) for (const dz of [-0.22, 0.22]) put(box(0.025, 0.3, 0.025, frame), sx * 0.23, 0.29, z + dz);
    const r = put(box(0.54, 0.03, 0.54, roof), 0, 0.455, z);
    roofs.push(r);
    const sn = put(box(0.5, 0.02, 0.5, mat('snow')), 0, 0.48, z);
    sn.castShadow = false;
    snow.push(sn);
    if (i < 2) put(box(0.04, 0.03, 0.1, frame), 0, 0.1, z - 0.3); // coupling
    // Suitcases: fewer as the load goes down
    const n = [5, 3, 0][load];
    for (let k = 0; k < n; k++) {
      const w = 0.12 + (k % 2) * 0.04, h = 0.08 + (k % 3) * 0.02;
      const b = put(box(w, h, 0.16, mat(BAGS[(i * 2 + k) % BAGS.length])), -0.12 + (k % 3) * 0.12, 0.14 + h / 2 + (k > 2 ? 0.1 : 0), z - 0.1 + (k % 2) * 0.18);
      b.rotation.y = (k - 2) * 0.15;
    }
  }
  for (const s of snow) s.visible = false;
  g.userData = { roofs, snow, t: 0, wind: 0 };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season === undefined && s.weather === undefined) return;
  const cold = s.season === 'winter' || s.weather === 'snow';
  for (const sn of u.snow) sn.visible = cold;
  u.wind = s.weather === 'rain' || s.weather === 'snow' ? 1 : 0.2;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.roofs.forEach((r, i) => { r.rotation.x = Math.sin(u.t * 3 + i) * 0.03 * u.wind; });
}
