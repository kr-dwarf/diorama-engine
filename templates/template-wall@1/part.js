// Template: a wall that joins its neighbors (template-wall@1). Copy this folder to parts/<your-name>@1, rename
// meta.name and meta.joins, and change the lines marked CHANGE. It already passes node tools/check-part.mjs with no
// warnings.
//
// What it shows: one cell of a low stone wall, 0.5 high. With meta.joins the engine tells build which sides meet a
// wall of the same group (ctx.joins: px, nx, pz, nz) and builds it again when a neighbor comes or goes. A pillar
// stands in the middle and an arm runs from it to the edge of the cell on each joined side, so a row of cells
// reads as one wall, with corners, T's and crosses. Alone, or with one neighbor, it runs straight through.
export const meta = {
  name: 'template-wall',         // CHANGE: your part's name
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.7,
  budget: 500,
  joins: 'template-wall',        // CHANGE: the group: walls of the same group join
  sizeAs: 'fence',               // size chart: 0.4-0.6 high
  params: {
    stone: { type: 'number', min: 0, max: 1, default: 0 }, // CHANGE: 0 light stone, 1 dark stone
  },
};

const ARMS = { px: 0, nx: Math.PI, pz: -Math.PI / 2, nz: Math.PI / 2 }; // turn for an arm toward each side
const OPPOSITE = { px: 'nx', nx: 'px', pz: 'nz', nz: 'pz' };
const H = 0.5;

// Which sides get an arm: the joined ones, or straight through when there are fewer than two
function armsFor(joins) {
  const on = Object.keys(ARMS).filter(k => joins && joins[k]);
  if (on.length === 0) return ['px', 'nx'];
  if (on.length === 1) return [on[0], OPPOSITE[on[0]]];
  return on;
}

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const stone = mat(Math.round(p.stone) ? '#7a7670' : 'rock');
  const cap = mat('plinth');
  // Pillar in the middle with a flat cap
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.22, H + 0.05, 0.22), stone);
  pillar.position.y = (H + 0.05) / 2;
  pillar.castShadow = true;
  g.add(pillar);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.26), cap);
  top.position.y = H + 0.075;
  g.add(top);
  // An arm from the pillar to the edge of the cell (x = 0.5) on each side, with a cap along its top
  for (const side of armsFor(ctx.joins)) {
    const arm = new THREE.Group();
    arm.rotation.y = ARMS[side];
    const run = new THREE.Mesh(new THREE.BoxGeometry(0.5, H, 0.16), stone);
    run.position.set(0.25, H / 2, 0);
    run.castShadow = true;
    arm.add(run);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.2), cap);
    ridge.position.set(0.25, H + 0.02, 0);
    arm.add(ridge);
    g.add(arm);
  }
  return g;
}
