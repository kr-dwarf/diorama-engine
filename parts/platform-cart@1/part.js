// Part: station barrow (platform-cart@1)
// 1×1 cell. A long wooden barrow on two iron wheels with a handle and a rest, loaded with trunks, milk churns or
// sacks. Snow settles on the load in winter. No labels.
// load 0 trunks, 1 milk churns, 2 sacks.
export const meta = {
  name: 'platform-cart',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.6,
  budget: 600,
  params: {
    load: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season', 'weather'],
};

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const plank = mat('#8b6a4a'), dark = mat('#2f2f30');
  const load = Math.max(0, Math.min(2, Math.round(p.load)));
  // Bed on two wheels near the front, a rest at the back, and a handle sticking out behind
  const BY = 0.2;
  const bed = put(box(0.4, 0.04, 0.66, plank), 0, BY, 0);
  bed.castShadow = true;
  for (const s of [-1, 1]) put(box(0.03, 0.06, 0.66, dark), s * 0.2, BY + 0.01, 0);
  put(box(0.44, 0.03, 0.03, dark), 0, BY - 0.03, 0.15);
  for (const s of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12).rotateZ(Math.PI / 2), dark), s * 0.23, 0.11, 0.15);
  for (const s of [-1, 1]) put(box(0.03, BY - 0.02, 0.03, dark), s * 0.16, (BY - 0.02) / 2, -0.26);
  for (const s of [-1, 1]) put(box(0.025, 0.025, 0.2, dark), s * 0.16, BY + 0.03, -0.38);
  put(box(0.35, 0.025, 0.025, dark), 0, BY + 0.03, -0.46);
  const top = BY + 0.02;
  let snowY;
  if (load === 0) {
    put(box(0.34, 0.16, 0.26, mat('#6f4a2e')), 0, top + 0.08, 0.12).castShadow = true;
    put(box(0.36, 0.02, 0.28, dark), 0, top + 0.1, 0.12);
    put(box(0.28, 0.12, 0.22, mat('#4c5a3c')), 0, top + 0.06, -0.15);
    put(box(0.22, 0.09, 0.16, mat('#7a3b34')), 0.02, top + 0.16 + 0.045, 0.1);
    snowY = top + 0.255;
  } else if (load === 1) {
    for (const [x, z] of [[-0.09, 0.16], [0.09, 0.16], [-0.09, -0.06], [0.09, -0.06]]) {
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.2, 10), mat('#b9bdbf')), x, top + 0.1, z).castShadow = true;
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.05, 10), mat('#a3a8ab')), x, top + 0.225, z);
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10), mat('#7d8285')), x, top + 0.26, z);
    }
    snowY = top + 0.275;
  } else {
    const sack = mat('#c9b48a');
    for (const [x, z, y, r] of [[-0.08, 0.15, 0.07, 0.2], [0.08, 0.1, 0.07, -0.15], [0, -0.12, 0.07, 0.1], [0, 0.05, 0.19, 0.4]]) {
      const s = put(box(0.17, 0.12, 0.26, sack), x, top + y, z);
      s.rotation.y = r; s.castShadow = true;
    }
    snowY = top + 0.255;
  }
  const snow = put(box(0.34, 0.02, 0.4, mat('snow')), 0, snowY, 0.04);
  snow.visible = false;
  g.userData.snow = snow;
  g.userData.season = 'summer'; g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
