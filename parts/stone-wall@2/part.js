// Part: stone wall of the Joseon era, joining (stone-wall@2)
// 1×1 cell of a village wall that meets the walls next to it (meta.joins). The engine says which sides touch
// another stone wall, and the wall reaches out to those sides: a straight run, a corner, a T or a cross.
// Alone, or with one neighbor, it stands straight along its own x (its turn decides the way).
// cap 0: plain stone wall. cap 1: a wall topped with a small tile roof, as around a tiled-roof house.
// Snow settles on top in winter.
export const meta = {
  name: 'stone-wall',
  version: 2,
  footprint: [1, 1],
  maxHeight: 1,
  budget: 1800,
  joins: 'stone-wall',
  params: {
    cap: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
};

const STONES = ['#8f8b84', '#a29d94', '#7e7a73'];
const H = 0.6, T = 0.26;
// Which way each side points, as a turn of an arm drawn along +x
const ARMS = { px: 0, nx: Math.PI, pz: -Math.PI / 2, nz: Math.PI / 2 };
const OPPOSITE = { px: 'nx', nx: 'px', pz: 'nz', nz: 'pz' };

function armsFor(joins) {
  const j = joins || {};
  const on = Object.keys(ARMS).filter(k => j[k]);
  if (on.length === 0) return ['px', 'nx'];
  if (on.length === 1) return [on[0], OPPOSITE[on[0]]];
  return on;
}

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const capped = Math.round(params.cap) === 1;
  const snows = [];
  const arms = armsFor(ctx.joins);
  const coreMat = mat('#8a867f');
  // The middle post, where the arms meet
  const post = new THREE.Mesh(new THREE.BoxGeometry(T, H, T), coreMat);
  post.position.y = H / 2;
  post.castShadow = true;
  post.receiveShadow = true;
  g.add(post);
  let roofGeo = null;
  if (capped) {
    const shape = new THREE.Shape();
    shape.moveTo(-0.24, 0); shape.lineTo(0, 0.14); shape.lineTo(0.24, 0); shape.lineTo(-0.24, 0);
    roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false });
    roofGeo.rotateY(Math.PI / 2); // runs from x 0 to 0.5
  }
  for (const side of arms) {
    // One arm: from the middle to the edge of the cell, along +x, then turned to its side
    const arm = new THREE.Group();
    arm.rotation.y = ARMS[side];
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.5, H, T), coreMat);
    core.position.set(0.25, H / 2, 0);
    core.castShadow = true;
    core.receiveShadow = true;
    arm.add(core);
    // Rough stones on both faces, three rows of two
    for (const face of [-1, 1]) for (let row = 0; row < 3; row++) for (let i = 0; i < 2; i++) {
      const r = 0.1 + rng() * 0.03;
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(STONES[Math.floor(rng() * STONES.length)]));
      const x = (i + 0.5) / 2 * 0.5 + (row % 2 ? 0.06 : -0.02) + (rng() - 0.5) * 0.04;
      s.position.set(Math.max(0.02, Math.min(0.5 - r, x)), 0.1 + row * 0.19, face * (T / 2));
      s.scale.set(1, 0.75, 0.6);
      s.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      arm.add(s);
    }
    let snow;
    if (capped) {
      const roof = new THREE.Mesh(roofGeo, mat('#4b5056'));
      roof.position.y = H;
      roof.castShadow = true;
      arm.add(roof);
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.07), mat('#3e4246'));
      ridge.position.set(0.25, H + 0.15, 0);
      arm.add(ridge);
      snow = new THREE.Mesh(roofGeo, mat('snow'));
      snow.scale.set(1, 1, 0.9);
      snow.position.y = H + 0.03;
    } else {
      snow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, T + 0.04), mat('snow'));
      snow.position.set(0.25, H + 0.02, 0);
    }
    snow.visible = false;
    arm.add(snow);
    snows.push(snow);
    g.add(arm);
  }
  // Where arms meet at an angle, a cap over the middle so the top has no hole
  const bent = arms.length > 2 || (arms.length === 2 && OPPOSITE[arms[0]] !== arms[1]);
  if (bent) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(capped ? 0.48 : T + 0.04, capped ? 0.16 : 0.05, capped ? 0.48 : T + 0.04), mat(capped ? '#3e4246' : '#8a867f'));
    top.position.y = H + (capped ? 0.06 : 0.02);
    g.add(top);
    const s = new THREE.Mesh(new THREE.BoxGeometry(capped ? 0.44 : T + 0.04, 0.05, capped ? 0.44 : T + 0.04), mat('snow'));
    s.position.y = H + (capped ? 0.16 : 0.05);
    s.visible = false;
    g.add(s);
    snows.push(s);
  }
  g.userData.snows = snows;
  g.userData.season = 'summer';
  g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const on = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = on;
}
