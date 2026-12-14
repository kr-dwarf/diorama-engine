// Part: a noise barrier of today, the wall along a busy line (noise-barrier@1)
// 1×1 cell that meets the barriers next to it (meta.joins): a straight run, a corner, a T or a cross. Alone, or
// with one neighbor, it stands straight along its own x. A steel post in the middle, a concrete panel at the
// bottom and a clear tinted panel above it, with a cap rail on top. Snow lies on the cap in winter.
// panel 0: clear blue-green, 1: solid gray.
export const meta = {
  name: 'noise-barrier',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.1,
  budget: 700,
  joins: 'noise-barrier',
  params: {
    panel: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
};

const ARMS = { px: 0, nx: Math.PI, pz: -Math.PI / 2, nz: Math.PI / 2 };
const OPPOSITE = { px: 'nx', nx: 'px', pz: 'nz', nz: 'pz' };
const H = 0.95;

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
  const steel = mat('#5c6469');
  const upper = mat(Math.round(params.panel) === 1 ? '#a3a8a6' : '#9cc4c8');
  const snows = [];
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, H + 0.04, 0.09), steel);
  post.position.y = (H + 0.04) / 2;
  post.castShadow = true;
  g.add(post);
  for (const side of armsFor(ctx.joins)) {
    const arm = new THREE.Group();
    arm.rotation.y = ARMS[side];
    const low = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.08), mat('#b3aea4'));
    low.position.set(0.25, 0.15, 0);
    low.castShadow = true;
    arm.add(low);
    const high = new THREE.Mesh(new THREE.BoxGeometry(0.5, H - 0.34, 0.04), upper);
    high.position.set(0.25, 0.3 + (H - 0.34) / 2, 0);
    high.castShadow = true;
    arm.add(high);
    // A thin frame line halfway along, so a long run reads as panels
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, H - 0.34, 0.06), steel);
    seam.position.set(0.25, 0.3 + (H - 0.34) / 2, 0);
    arm.add(seam);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.08), steel);
    cap.position.set(0.25, H - 0.02, 0);
    arm.add(cap);
    const snow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.09), mat('snow'));
    snow.position.set(0.25, H + 0.015, 0);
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
