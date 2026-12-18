// Part: guardrail (guardrail@1)
// 1×1 cell of steel roadside barrier that joins the guardrails next to it (meta.joins), on the sides and on the
// corners too (meta.joinsDiagonal), so a row of them is one long rail: straight, turning a corner, or running
// at a slant. Each cell has one post in the middle; the ribbed beam runs from it to every joined neighbor. Where a run
// stops, the beam turns down into the ground. Nothing written on it. Snow lies along the
// top of the beam in winter. shape is kept for older scenes and no longer changes anything: the ends are found by
// themselves.
export const meta = {
  name: 'guardrail',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.3,
  budget: 700,
  joins: 'guardrail',
  joinsDiagonal: true,
  params: {
    shape: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season'],
};

// Direction of each side and corner in the part's frame ([x, z])
const SIDES = { px: [1, 0], nx: [-1, 0], pz: [0, 1], nz: [0, -1] };
const CORNERS = { pxpz: [1, 1], pxnz: [1, -1], nxpz: [-1, 1], nxnz: [-1, -1] };
const turn = ([x, z]) => Math.atan2(-z, x);

// Which ways the beam goes from the post: the joined sides and corners. Alone, a short piece along the part's own x
// with both ends turned down; with one neighbor, on through the post, the far end turned down.
function waysFor(joins) {
  const j = joins || {};
  const joined = [...Object.keys(SIDES).filter(k => j[k]).map(k => ({ dir: SIDES[k], open: false })),
    ...Object.keys(CORNERS).filter(k => j[k]).map(k => ({ dir: CORNERS[k], open: false }))];
  if (joined.length === 0) return [{ dir: SIDES.px, open: true }, { dir: SIDES.nx, open: true }];
  if (joined.length === 1) {
    const d = joined[0].dir;
    joined.push({ dir: [-d[0], -d[1]], open: true });
  }
  return joined;
}

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const steel = mat('#b9bec2', { roughness: 0.45, metalness: 0.5 }), post = mat('#8d9398', { roughness: 0.6, metalness: 0.3 });
  const white = mat('#f4f6f8');
  const snows = [];
  const add = (parent, geo, m, x, y, z, rz = 0) => {
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z);
    me.rotation.z = rz;
    me.castShadow = true;
    me.receiveShadow = true;
    parent.add(me);
    return me;
  };
  // The post in the middle of the cell, and the block that holds the beam
  add(g, new THREE.BoxGeometry(0.06, 0.22, 0.06), post, 0, 0.11, 0);
  add(g, new THREE.BoxGeometry(0.07, 0.11, 0.07), steel, 0, 0.18, 0);
  for (const way of waysFor(ctx.joins)) {
    const arm = new THREE.Group();
    arm.rotation.y = turn(way.dir);
    // A corner is further away: the beam reaches just short of the cell's corner, where the next one starts
    const reach = way.dir[0] && way.dir[1] ? Math.SQRT2 * 0.5 - 0.025 : 0.5;
    const len = way.open ? 0.2 : reach;
    // The beam: a flat face with a ridge along the middle
    add(arm, new THREE.BoxGeometry(len, 0.09, 0.025), steel, len / 2, 0.18, 0);
    add(arm, new THREE.BoxGeometry(len, 0.025, 0.035), steel, len / 2, 0.18, 0);
    // The end: the beam bends down into the ground
    if (way.open) add(arm, new THREE.BoxGeometry(0.32, 0.09, 0.025), steel, 0.33, 0.115, 0, -0.5);
    const snow = add(arm, new THREE.BoxGeometry(len, 0.025, 0.04), white, len / 2, 0.237, 0);
    snow.castShadow = false;
    snow.visible = false;
    snows.push(snow);
    g.add(arm);
  }
  g.userData.snows = snows;
  return g;
}

export function react(obj, s) {
  if (s.season) for (const sn of obj.userData.snows) sn.visible = s.season === 'winter';
}
