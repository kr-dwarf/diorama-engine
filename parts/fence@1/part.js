// Part: low wooden fence of today (fence@1)
// 1×1 cell of a picket fence that meets the fences next to it (meta.joins): a straight run, a corner, a T or a cross.
// Alone, or with one neighbor, it stands straight along its own x (its turn decides the way).
// paint 0: white painted, 1: plain brown wood. Snow lies on the top rail in winter.
export const meta = {
  name: 'fence',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 900,
  joins: 'fence',
  params: {
    paint: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
};

const ARMS = { px: 0, nx: Math.PI, pz: -Math.PI / 2, nz: Math.PI / 2 };
const OPPOSITE = { px: 'nx', nx: 'px', pz: 'nz', nz: 'pz' };
const H = 0.5;

function armsFor(joins) {
  const j = joins || {};
  const on = Object.keys(ARMS).filter(k => j[k]);
  if (on.length === 0) return ['px', 'nx'];
  if (on.length === 1) return [on[0], OPPOSITE[on[0]]];
  return on;
}

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wood = mat(Math.round(params.paint) === 1 ? '#8a6542' : '#f1efe8');
  const snows = [];
  // Middle post with a small pointed top
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, H + 0.08, 0.08), wood);
  post.position.y = (H + 0.08) / 2;
  post.castShadow = true;
  g.add(post);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.07, 4), wood);
  tip.position.y = H + 0.08 + 0.035;
  tip.rotation.y = Math.PI / 4;
  g.add(tip);
  for (const side of armsFor(ctx.joins)) {
    const arm = new THREE.Group();
    arm.rotation.y = ARMS[side];
    // Two rails from the post to the edge of the cell
    for (const y of [0.16, 0.38]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.03), wood);
      rail.position.set(0.25, y, 0.035);
      rail.castShadow = true;
      arm.add(rail);
    }
    // Two pickets, a quarter cell apart, so the run looks even across cells
    for (const x of [0.125, 0.375]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, H, 0.025), wood);
      p.position.set(x, H / 2, 0.065);
      p.castShadow = true;
      arm.add(p);
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.06, 4), wood);
      pt.position.set(x, H + 0.03, 0.065);
      pt.rotation.y = Math.PI / 4;
      pt.scale.set(1, 1, 0.35);
      arm.add(pt);
    }
    const snow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.05), mat('snow'));
    snow.position.set(0.25, 0.38 + 0.04, 0.035);
    snow.visible = false;
    arm.add(snow);
    snows.push(snow);
    g.add(arm);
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
