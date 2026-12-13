// Part: stone wall of the Joseon era (stone-wall@1)
// 1×1 cell, one stretch of a village wall. Rough stones on a core of rubble.
// cap 0: plain stone wall. cap 1: a wall topped with a small tile roof, as around a tiled-roof house.
// Snow settles on top in winter. Placed in a row, the stretches join into one wall.
export const meta = {
  name: 'stone-wall',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1,
  budget: 700,
  params: {
    cap: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
};

const STONES = ['#8f8b84', '#a29d94', '#7e7a73'];

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const H = 0.6, T = 0.26;
  const core = new THREE.Mesh(new THREE.BoxGeometry(1, H, T), mat('#8a867f'));
  core.position.y = H / 2;
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);
  // Rough stones on both faces, three rows
  for (const side of [-1, 1]) for (let row = 0; row < 3; row++) for (let i = 0; i < 3; i++) {
    const r = 0.1 + rng() * 0.03;
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(STONES[Math.floor(rng() * STONES.length)]));
    const x = -0.5 + r + (i + 0.5) / 3 * (1 - 2 * r) + (rng() - 0.5) * 0.04;
    s.position.set(Math.max(-0.5 + r, Math.min(0.5 - r, x)), 0.1 + row * 0.19, side * (T / 2));
    s.scale.set(1, 0.75, 0.6);
    s.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    g.add(s);
  }
  let snow;
  if (Math.round(params.cap) === 1) {
    // Small tile roof along the top
    const shape = new THREE.Shape();
    shape.moveTo(-0.24, 0); shape.lineTo(0, 0.14); shape.lineTo(0.24, 0); shape.lineTo(-0.24, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
    geo.translate(0, 0, -0.5);
    geo.rotateY(Math.PI / 2);
    const roof = new THREE.Mesh(geo, mat('#4b5056'));
    roof.position.y = H;
    roof.castShadow = true;
    g.add(roof);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.07), mat('#3e4246'));
    ridge.position.y = H + 0.15;
    g.add(ridge);
    snow = new THREE.Mesh(geo, mat('snow'));
    snow.scale.set(1, 1, 0.9);
    snow.position.y = H + 0.03;
  } else {
    snow = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, T + 0.04), mat('snow'));
    snow.position.y = H + 0.02;
  }
  snow.visible = false;
  g.add(snow);
  g.userData.snow = snow;
  g.userData.season = 'summer';
  g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
