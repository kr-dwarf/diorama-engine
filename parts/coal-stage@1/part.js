// Part: coal stage (coal-stage@1)
// 2×1 cells. Where engines took on coal: a timber-walled bin full of coal on a low stone base, a small hand crane
// with a hanging bucket at one end, a wheelbarrow and a shovel. The coal lies dusted with snow in winter.
export const meta = {
  name: 'coal-stage',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.0,
  budget: 900,
  params: {},
  listens: ['season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const plank = mat('#6b5038'), dark = mat('#2f2f30'), stone = mat('#9a948a'), coal = mat('#1f1f22');
  // Base and bin (x from -0.95 to 0.35)
  const BX = -0.3, BW = 1.3, BD = 0.8;
  put(box(BW + 0.06, 0.1, BD + 0.06, stone), BX, 0.05, 0).receiveShadow = true;
  const WH = 0.36;
  put(box(BW, WH, 0.05, plank), BX, 0.1 + WH / 2, -BD / 2 + 0.025).castShadow = true;
  for (const s of [-1, 1]) put(box(0.05, WH, BD, plank), BX + s * (BW / 2 - 0.025), 0.1 + WH / 2, 0).castShadow = true;
  put(box(BW, WH * 0.5, 0.05, plank), BX, 0.1 + WH * 0.25, BD / 2 - 0.025);
  for (const px of [-0.6, 0, 0.6]) for (const pz of [-1, 1]) put(box(0.06, WH + 0.06, 0.06, dark), BX + px * (BW / 1.2) , 0.1 + (WH + 0.06) / 2, pz * (BD / 2 - 0.03));
  // The coal heap: a low ridge with a few lumps
  const ridge = (w, d, m) => { const geo = new THREE.BoxGeometry(w, d, d).rotateX(Math.PI / 4); const o = new THREE.Mesh(geo, m); o.scale.y = 0.6; return o; };
  const heap = put(ridge(BW - 0.12, 0.42, coal), BX, 0.24, 0);
  heap.castShadow = true;
  const snow = put(ridge(BW - 0.18, 0.34, mat('snow')), BX, 0.285, 0);
  snow.visible = false;
  for (const [x, z] of [[-0.6, 0.3], [0.1, 0.28], [-0.2, 0.32]]) put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), coal), BX + x + 0.3, 0.14, z);
  // Hand crane at the right end: a post, a jib and a bucket on a chain
  const CX = 0.7;
  put(box(0.22, 0.08, 0.22, stone), CX, 0.04, -0.15);
  put(box(0.07, 0.82, 0.07, plank), CX, 0.08 + 0.41, -0.15).castShadow = true;
  const jib = put(box(0.5, 0.05, 0.05, plank), CX - 0.2, 0.86, -0.15);
  jib.rotation.z = -0.12;
  const brace = put(box(0.34, 0.035, 0.035, plank), CX - 0.12, 0.72, -0.15);
  brace.rotation.z = 0.55;
  put(box(0.01, 0.3, 0.01, dark), CX - 0.42, 0.74, -0.15);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.12, 8), dark), CX - 0.42, 0.55, -0.15);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 8), coal), CX - 0.42, 0.6, -0.15);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8).rotateZ(Math.PI / 2), dark), CX + 0.04, 0.4, -0.15);
  // Wheelbarrow and shovel at the front right
  put(box(0.2, 0.08, 0.3, mat('#59606a')), 0.72, 0.16, 0.26);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10).rotateZ(Math.PI / 2), dark), 0.72, 0.06, 0.43);
  for (const s of [-1, 1]) put(box(0.02, 0.02, 0.24, plank), 0.72 + s * 0.08, 0.14, 0.04);
  put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), coal), 0.72, 0.22, 0.27);
  const shovel = put(box(0.02, 0.62, 0.02, plank), 0.4, 0.34, 0.36);
  shovel.rotation.x = -0.25;
  put(box(0.12, 0.14, 0.02, dark), 0.4, 0.06, 0.29);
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
