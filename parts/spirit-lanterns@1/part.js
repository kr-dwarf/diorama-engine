// Part: spirit lanterns (spirit-lanterns@1)
// 1×1 cells. A short garden path edged with crooked wooden posts, each hanging a paper lantern, and a small light
// on top of three of them that lifts and settles. By day the lanterns are pale; at dusk and night they glow and
// the floating lights shine. Snow caps the posts in winter. light 0 warm, 1 blue, 2 pink.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'spirit-lanterns',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.1,
  budget: 700,
  sizeAs: 'free',
  params: {
    light: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season'],
};

const LIGHT = ['#ffc860', '#80c8ff', '#ff9ad0'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wood = mat('#6b4a36'), paper = mat('#f2ead6');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  put(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.96), mat('path')), 0, 0.01, 0).receiveShadow = true;
  const glowM = new THREE.MeshStandardMaterial({ color: '#f2ead6', emissive: LIGHT[Math.round(p.light)], emissiveIntensity: 0, roughness: 0.7, flatShading: true });
  const lanterns = [], wisps = [], snow = [], tops = [];
  for (const [x, z, h] of [[-0.3, -0.3, 0.7], [0.3, -0.05, 0.62], [-0.3, 0.2, 0.66], [0.3, 0.38, 0.72]]) {
    const post = put(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, h, 5), wood), x, h / 2, z);
    post.rotation.z = x * 0.15;
    post.castShadow = true;
    put(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.02), wood), x * 0.85, h - 0.03, z);
    const l = put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.11, 8), paper), x * 0.7, h - 0.1, z);
    l.castShadow = true;
    lanterns.push(l);
    tops.push([x, h, z]);
    const sn = put(new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), mat('snow')), x, h, z);
    sn.visible = false;
    snow.push(sn);
  }
  const wispM = new THREE.MeshStandardMaterial({ color: LIGHT[Math.round(p.light)], emissive: LIGHT[Math.round(p.light)], emissiveIntensity: 0.2, roughness: 0.5, flatShading: true, transparent: true, opacity: 0.5 });
  // Small lights resting on the post tops; they lift a little and settle again
  for (const [x, h, z] of tops.slice(0, 3)) wisps.push(put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), wispM), x, h + 0.03, z));
  g.userData = { lanterns, wisps, base: wisps.map(w => w.position.y), wispM, glowM, paper, snow, t: 0, on: false };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) {
    u.on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
    for (const l of u.lanterns) l.material = u.on ? u.glowM : u.paper;
    u.glowM.emissiveIntensity = u.on ? 1.1 : 0;
    u.wispM.emissiveIntensity = u.on ? 1.5 : 0.2;
    u.wispM.opacity = u.on ? 0.9 : 0.5;
  }
  if (s.season !== undefined) for (const sn of u.snow) sn.visible = s.season === 'winter';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.wisps.forEach((w, i) => { w.position.y = u.base[i] + (1 + Math.sin(u.t * 0.9 + i * 2)) * 0.06; });
}
