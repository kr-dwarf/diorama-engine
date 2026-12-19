// Part: giant egg nest (egg-nest@1)
// 2×2 cells. A huge nest of woven branches on a rocky outcrop, holding three giant speckled eggs. Now and then one
// egg rocks as if something inside is stirring. A faint warm glow rises from between the eggs at night, and snow
// settles on the rim in winter. eggs 0 cream, 1 blue, 2 green.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'egg-nest',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.2,
  budget: 1400,
  sizeAs: 'free',
  params: {
    eggs: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season'],
};

const EGG = ['#f1e6cc', '#a9c8e0', '#b9d8a8'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const twig = mat('#7b5a3a'), twigDark = mat('#5a4028');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  for (const [x, z, r] of [[0, 0, 0.75], [0.5, -0.35, 0.4], [-0.45, 0.4, 0.35]]) {
    const rock = put(new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat('rock')), x, r * 0.46, z);
    rock.scale.y = 0.45;
    rock.castShadow = true;
  }
  // The nest: a thick ring of twigs, two rows of short sticks laid around it
  put(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.15, 6, 14).rotateX(Math.PI / 2), twig), 0, 0.42, 0).castShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.4, 0.1, 12), twigDark), 0, 0.33, 0);
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    const st = put(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.03), i % 2 ? twig : twigDark), Math.cos(a) * 0.6, 0.5, Math.sin(a) * 0.6);
    st.rotation.set(0.3, -a + 0.5, 0.2);
  }
  const eggM = mat(EGG[Math.round(p.eggs)]), spot = mat('#8a6a4a');
  const eggs = [];
  for (const [x, z, r] of [[-0.15, -0.1, 0.2], [0.18, 0.02, 0.18], [0, 0.22, 0.16]]) {
    const e = put(new THREE.Group(), x, 0.38, z);
    const shell = put(new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), eggM), 0, r * 1.25, 0, e);
    shell.scale.y = 1.3;
    shell.castShadow = true;
    for (let k = 0; k < 4; k++) put(new THREE.Mesh(new THREE.SphereGeometry(r * 0.14, 4, 3), spot), Math.cos(k * 1.7) * r * 0.9, r * (0.9 + k * 0.25), Math.sin(k * 1.7) * r * 0.9, e);
    eggs.push(e);
  }
  const glow = new THREE.MeshStandardMaterial({ color: '#5a4028', emissive: '#ffb050', emissiveIntensity: 0, roughness: 0.8, flatShading: true });
  put(new THREE.Mesh(new THREE.CircleGeometry(0.38, 10).rotateX(-Math.PI / 2), glow), 0, 0.385, 0);
  const snow = put(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 4, 14).rotateX(Math.PI / 2), mat('snow')), 0, 0.55, 0);
  snow.visible = false;
  g.userData = { eggs, glow, snow, t: 0 };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) u.glow.emissiveIntensity = s.dayPhase === 'night' || s.dayPhase === 'dusk' ? 0.8 : 0;
  if (s.season !== undefined) u.snow.visible = s.season === 'winter';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  const k = u.t % 7;
  u.eggs[0].rotation.z = k < 1 ? Math.sin(k * Math.PI * 4) * 0.12 : 0;
}
