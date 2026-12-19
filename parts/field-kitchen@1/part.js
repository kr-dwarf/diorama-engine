// Part: field kitchen (field-kitchen@1)
// 2×1 cells. A two-wheeled army field kitchen trailer: three round steel kettles with lids set into an olive body,
// a firebox below with a stove pipe, a folding counter with trays, and a stack of crates beside it. No marking or
// lettering. The firebox glows and the kettles steam at meal times; snow settles on the lids in winter.
export const meta = {
  name: 'field-kitchen',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.3,
  budget: 900,
  sizeAs: 'free',
  listens: ['time', 'season'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const olive = mat('#5f6b4a'), steel = mat('#b9bec3'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  for (const sz of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 10).rotateX(Math.PI / 2), dark), -0.1, 0.16, sz * 0.36).castShadow = true;
  put(box(1.2, 0.4, 0.6, olive), -0.1, 0.46, 0);
  put(box(0.5, 0.04, 0.04, dark), 0.75, 0.2, 0); // tow bar
  put(box(0.04, 0.2, 0.04, dark), 0.96, 0.1, 0);
  // Three kettles with lids
  const lids = [], steam = [];
  for (const x of [-0.5, -0.1, 0.3]) {
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.18, 10), steel), x, 0.75, 0).castShadow = true;
    lids.push(put(new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.03, 10), steel), x, 0.855, 0));
    steam.push(put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), mat('#f0f0ee')), x, 0.92, 0));
  }
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), dark), -0.62, 0.95, -0.2).castShadow = true;
  const fire = put(box(0.24, 0.12, 0.01, mat('#3a2a20')), -0.1, 0.36, 0.305);
  // Counter and crates
  put(box(0.5, 0.03, 0.25, steel), 0.55, 0.62, 0.1);
  for (let i = 0; i < 3; i++) put(box(0.12, 0.02, 0.08, dark), 0.4 + i * 0.15, 0.645, 0.1);
  put(box(0.03, 0.6, 0.03, dark), 0.78, 0.3, 0.2);
  for (const [x, y] of [[-0.85, 0.1], [-0.85, 0.3]]) put(box(0.22, 0.2, 0.3, mat('#7a6a48')), x, y, 0.2);
  const snow = [];
  for (const l of lids) { const sn = put(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.015, 10), mat('snow')), l.position.x, 0.878, 0); sn.visible = false; snow.push(sn); }
  g.userData = { steam, fire, snow, t: 0, meal: false, coal: mat('#3a2a20'), glow: mat('#ff8040', { emissive: new THREE.Color('#ff6020'), emissiveIntensity: 1.2 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.time !== undefined) {
    const h = s.time;
    u.meal = (h >= 6 && h < 8.5) || (h >= 11 && h < 13.5) || (h >= 17 && h < 19.5);
    u.fire.material = u.meal ? u.glow : u.coal;
    for (const p of u.steam) p.visible = u.meal;
  }
  if (s.season !== undefined) for (const sn of u.snow) sn.visible = s.season === 'winter';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.steam.forEach((p, i) => { const k = (u.t * 0.4 + i / 3) % 1; p.position.y = 0.92 + k * 0.3; p.scale.setScalar(0.5 + k); });
}
