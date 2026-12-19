// Part: crystal tree (crystal-tree@1)
// 1×1 cells. A magical tree with a twisting pale trunk and, in place of leaves, clusters of pointed crystals on its
// branches. The crystals catch the light by day and glow from within at dusk and night, slowly brightening and
// dimming. Snow settles on the branches in winter. tint 0 aqua, 1 violet, 2 rose.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'crystal-tree',
  version: 1,
  footprint: [1, 1],
  maxHeight: 3.4,
  budget: 900,
  sizeAs: 'tree',
  params: {
    tint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season'],
};

const TINT = [['#8fe0e0', '#40f0ff'], ['#b89ae8', '#b070ff'], ['#f0a8c8', '#ff70b0']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const [c, e] = TINT[Math.round(p.tint)];
  const trunkM = mat('#d8d0c4');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.06, 8), mat('rock')), 0, 0.03, 0).receiveShadow = true;
  // Trunk in three twisting pieces
  let y = 0.06;
  for (let i = 0; i < 3; i++) {
    const h = 0.66 - i * 0.08;
    const t = put(new THREE.Mesh(new THREE.CylinderGeometry(0.08 - i * 0.02, 0.11 - i * 0.02, h, 6), trunkM), Math.sin(i) * 0.04, y + h / 2, 0);
    t.rotation.y = i;
    t.castShadow = true;
    y += h - 0.02;
  }
  const crystal = new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: 0, roughness: 0.2, metalness: 0.1, flatShading: true });
  const snow = [];
  for (const [x, yy, z, r] of [[0.25, 1.45, 0.1, -0.7], [-0.25, 1.6, -0.05, 0.7], [0.05, 1.85, 0.25, 0.3], [0, 2.0, -0.2, -0.2]]) {
    const b = put(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.5, 5), trunkM), x * 0.6, yy - 0.1, z * 0.6);
    b.rotation.set(z, 0, r);
    const cl = put(new THREE.Group(), x * 1.05, yy + 0.4, z * 1.05);
    for (let k = 0; k < 5; k++) {
      const h = 0.35 + (k % 3) * 0.12;
      const sh = put(new THREE.Mesh(new THREE.ConeGeometry(0.06, h, 5), crystal), Math.cos(k * 1.3) * 0.1, h / 2 - 0.1, Math.sin(k * 1.3) * 0.1, cl);
      sh.rotation.set(Math.sin(k) * 0.4, 0, Math.cos(k) * 0.4);
      sh.castShadow = true;
    }
    const sn = put(new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), mat('snow')), 0, -0.08, 0, cl);
    sn.visible = false;
    snow.push(sn);
  }
  g.userData = { crystal, snow, t: 0, on: false };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) { u.on = s.dayPhase === 'dusk' || s.dayPhase === 'night'; u.crystal.emissiveIntensity = u.on ? 0.9 : 0.1; }
  if (s.season !== undefined) for (const sn of u.snow) sn.visible = s.season === 'winter';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  if (u.on) u.crystal.emissiveIntensity = 0.7 + Math.sin(u.t * 0.8) * 0.3;
}
