// Part: glowing mushrooms (glow-mushrooms@1)
// 1×1 cells. A patch of mossy ground with a ring of giant mushrooms of different heights, their caps spotted, and
// a few tiny ones between them. The caps glow softly blue-green at dusk and night and slowly pulse; in winter they
// wear little caps of snow. cap 0 teal, 1 violet, 2 amber.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'glow-mushrooms',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.0,
  budget: 1200,
  sizeAs: 'free',
  params: {
    cap: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season'],
};

const CAP = [['#3fa7a0', '#60fff0'], ['#8a5fb0', '#d0a0ff'], ['#d0902f', '#ffd070']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const [day, glowC] = CAP[Math.round(p.cap)];
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.04, 10), mat('#4f7a3a')), 0, 0.02, 0).receiveShadow = true;
  const caps = [], snow = [];
  const glowM = new THREE.MeshStandardMaterial({ color: day, emissive: glowC, emissiveIntensity: 0, roughness: 0.6, flatShading: true });
  for (const [x, z, h, r] of [[0, -0.1, 0.65, 0.22], [-0.25, 0.15, 0.4, 0.15], [0.25, 0.18, 0.3, 0.12], [0.18, -0.28, 0.22, 0.09], [-0.28, -0.22, 0.18, 0.08]]) {
    put(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.25, r * 0.35, h, 6), mat('#efe6d0')), x, h / 2 + 0.04, z).castShadow = true;
    const c = put(new THREE.Mesh(new THREE.SphereGeometry(r, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), glowM), x, h + 0.04, z);
    c.castShadow = true;
    caps.push(c);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + x * 5;
      put(new THREE.Mesh(new THREE.SphereGeometry(r * 0.15, 4, 3), mat('#f8f4e8')), x + Math.cos(a) * r * 0.55, h + 0.04 + r * 0.75, z + Math.sin(a) * r * 0.55);
    }
    const sn = put(new THREE.Mesh(new THREE.SphereGeometry(r * 0.8, 8, 3, 0, Math.PI * 2, 0, Math.PI / 3), mat('snow')), x, h + 0.04 + r * 0.25, z);
    sn.visible = false;
    snow.push(sn);
  }
  g.userData = { glowM, snow, t: 0, on: false };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) u.on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
  if (s.season !== undefined) for (const sn of u.snow) sn.visible = s.season === 'winter';
  u.glowM.emissiveIntensity = u.on ? 0.9 : 0;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  if (u.on) u.glowM.emissiveIntensity = 0.7 + Math.sin(u.t * 1.5) * 0.3;
}
