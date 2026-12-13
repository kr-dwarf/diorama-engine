// Part: thatched cottage of the Joseon era, a choga (choga@1)
// 2×2 cells. Mud walls on a low stone base, wooden posts, a paper door, and a round straw roof.
// The paper door and window glow at night. Snow settles on the roof in winter.
// A small stone chimney at the side smokes on cold days and at mealtimes (dawn and dusk).
export const meta = {
  name: 'choga',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2,
  budget: 1400,
  params: {
    straw: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const STRAW = ['#cfae66', '#b39256', '#93804f'];

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const wood = mat('#6b4a2e');
  const W = 1.4, D = 1.1, BASE = 0.14, WALL = 0.66;

  const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, BASE, D + 0.2), mat('#a8a296'));
  base.position.y = BASE / 2;
  base.receiveShadow = true;
  g.add(base);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(W, WALL, D), mat('#c9a77c'));
  wall.position.y = BASE + WALL / 2;
  wall.castShadow = true;
  g.add(wall);
  const postGeo = new THREE.BoxGeometry(0.08, WALL, 0.08);
  for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2, D / 2]) {
    const post = new THREE.Mesh(postGeo, wood);
    post.position.set(x, BASE + WALL / 2, z);
    g.add(post);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(W + 0.06, 0.08, D + 0.06), wood);
  top.position.y = BASE + WALL;
  g.add(top);

  // Paper door and a small paper window on the front; they glow at night
  const paper = new THREE.MeshStandardMaterial({ color: '#e6d6b4', emissive: '#000000', roughness: 0.9, flatShading: true });
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.03), paper);
  door.position.set(-0.32, BASE + 0.26, D / 2 + 0.01);
  g.add(door);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.03), paper);
  win.position.set(0.32, BASE + 0.4, D / 2 + 0.01);
  g.add(win);
  // A narrow wooden step at the door
  const step = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.16), mat('#9a7650'));
  step.position.set(-0.32, BASE + 0.025, D / 2 + 0.1);
  g.add(step);

  // Round straw roof: half a ball, flattened, sitting on the wall tops
  const straw = mat(STRAW[Math.round(params.straw) % STRAW.length]);
  const domeGeo = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const RY = BASE + WALL - 0.04;
  const roof = new THREE.Mesh(domeGeo, straw);
  roof.scale.set(0.82, 0.6, 0.7);
  roof.position.y = RY;
  roof.castShadow = true;
  g.add(roof);
  // Rope ring around the roof and a knot on top
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 4, 16), mat('#8a7346'));
  ring.rotation.x = Math.PI / 2;
  ring.scale.set(0.66, 0.56, 1);
  ring.position.y = RY + 0.36;
  g.add(ring);
  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.14, 6), mat('#8a7346'));
  knot.position.y = RY + 0.6 + 0.04;
  g.add(knot);
  const snowCap = new THREE.Mesh(domeGeo, mat('snow'));
  snowCap.scale.set(0.8, 0.62, 0.68);
  snowCap.position.y = RY + 0.03;
  snowCap.visible = false;
  g.add(snowCap);

  // Small stone chimney at the side, clear of the roof
  const cx = 0.9, cz = -0.35, ch = 0.5;
  const stack = new THREE.Mesh(new THREE.BoxGeometry(0.12, ch, 0.12), mat('#8d8478'));
  stack.position.set(cx, ch / 2, cz);
  g.add(stack);
  const smoke = new THREE.MeshStandardMaterial({ color: '#dcdcd8', roughness: 1, transparent: true, opacity: 0.7, flatShading: true });
  const puffGeo = new THREE.IcosahedronGeometry(0.05, 0);
  const puffs = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(puffGeo, smoke);
    p.position.set(cx, ch + 0.04 + i * 0.09, cz);
    p.visible = false;
    g.add(p);
    puffs.push(p);
  }

  const u = g.userData;
  u.smokeFrom = { x: cx, y: ch + 0.04, z: cz, rise: 1.1 };
  u.paper = paper;
  u.puffs = puffs;
  u.snowCap = snowCap;
  u.lightsOn = rng() < 0.8;
  u.phase = 'day'; u.season = 'summer'; u.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase === 'dusk' || u.phase === 'night';
  const on = u.lightsOn && dark;
  u.paper.emissive.set(on ? '#ffc874' : '#000000');
  u.paper.emissiveIntensity = on ? 0.8 : 0;
  u.snowCap.visible = u.season === 'winter' || u.weather === 'snow';
  const cold = u.season === 'winter' || u.weather === 'snow';
  u.smoking = cold || u.phase === 'dawn' || u.phase === 'dusk';
  for (const p of u.puffs) p.visible = u.smoking;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u.smoking) return;
  const s = u.smokeFrom;
  u.puffs.forEach((p, i) => {
    const k = (t * 0.32 + i / u.puffs.length) % 1;
    p.position.set(s.x - k * 0.04, s.y + k * s.rise, s.z + Math.sin(t * 1.3 + i) * 0.02);
    const sc = 0.8 + k * 0.4;
    p.scale.set(sc, sc, sc);
  });
}
