// Part: freight containers in a rail yard (container-stack@1)
// 2×1 cells. One or two steel shipping containers on timber blocks, with ribbed sides, a corner frame and a pair
// of doors at one end. The colors vary from copy to copy. Plain paint only: no names, logos or numbers.
// Snow lies on the top container in winter.
export const meta = {
  name: 'container-stack',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.3,
  budget: 900,
  params: {
    stack: { type: 'number', min: 1, max: 2, default: 2 },
  },
  listens: ['season', 'weather'],
};

const PAINTS = ['#b8442f', '#2f6d8f', '#d29a2b', '#4b7a4a', '#7a7f85', '#8c3b52'];
const L = 1.9, W = 0.62, H = 0.55;

function container(ctx, color) {
  const { THREE, mat } = ctx;
  const c = new THREE.Group();
  const paint = mat(color);
  const body = new THREE.Mesh(new THREE.BoxGeometry(L - 0.04, H - 0.04, W - 0.04), paint);
  body.position.y = H / 2;
  body.castShadow = true; body.receiveShadow = true;
  c.add(body);
  // Ribs along both long sides
  const ribGeo = new THREE.BoxGeometry(0.035, H - 0.08, 0.02);
  for (let i = 0; i < 9; i++) {
    const x = -L / 2 + 0.14 + i * ((L - 0.28) / 8);
    for (const sz of [-1, 1]) {
      const rib = new THREE.Mesh(ribGeo, paint);
      rib.position.set(x, H / 2, sz * (W / 2 - 0.02));
      c.add(rib);
    }
  }
  // Corner posts and the doors at the +x end
  const frame = mat('#3a3d40');
  const postGeo = new THREE.BoxGeometry(0.04, H, 0.04);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = new THREE.Mesh(postGeo, frame);
    p.position.set(sx * (L / 2 - 0.02), H / 2, sz * (W / 2 - 0.02));
    c.add(p);
  }
  for (const sz of [-0.14, 0.14]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.02, H - 0.1, 0.02), mat('#c9ccce'));
    bar.position.set(L / 2 - 0.01, H / 2, sz);
    c.add(bar);
  }
  return c;
}

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  for (const x of [-0.7, 0.7]) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, W), mat('#6b5240'));
    block.position.set(x, 0.03, 0);
    g.add(block);
  }
  const n = Math.round(params.stack) >= 2 ? 2 : 1;
  const first = Math.floor(rng() * PAINTS.length);
  let top = null;
  for (let i = 0; i < n; i++) {
    const c = container(ctx, PAINTS[(first + i * (1 + Math.floor(rng() * (PAINTS.length - 1)))) % PAINTS.length]);
    c.position.y = 0.06 + i * H;
    g.add(c);
    top = c;
  }
  const snow = new THREE.Mesh(new THREE.BoxGeometry(L - 0.06, 0.03, W - 0.06), mat('snow'));
  snow.position.y = top.position.y + H + 0.01;
  snow.visible = false;
  g.add(snow);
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
