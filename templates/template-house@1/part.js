// Template: a house (template-house@1). Copy this folder to parts/<your-name>@1, rename meta.name, and change the
// lines marked CHANGE. It already passes node tools/check-part.mjs with no warnings: keep what makes it pass
// (the sizes, the pieces resting on each other, the night lights) and change the look.
//
// What it shows: a building of 1 or 2 floors (1.2 cells a floor) on a 2×2 footprint, a pitched roof with eaves,
// a door and a step on the front (+z), panes on every side that light up at dusk and at night, a chimney, and
// snow on the roof in winter.
export const meta = {
  name: 'template-house',        // CHANGE: your part's name; the folder is <name>@<version>
  version: 1,
  footprint: [2, 2],             // cells: [width along x, depth along z]
  maxHeight: 3.6,                // two floors (2.4) + roof (1.0) + a little room
  budget: 900,                   // triangles; this house uses about 300
  sizeAs: 'building',            // measured against the size chart as a building, floors from params.floors
  does: ['home'],                // people live here
  params: {
    floors: { type: 'number', min: 1, max: 2, default: 1 },
    roof: { type: 'number', min: 0, max: 2, default: 0 }, // CHANGE: which roof color
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const FLOOR = 1.2;                         // one floor, in cells (3 m)
const ROOFS = ['roofRed', 'roofBlue', 'roofGreen']; // palette names (engine/palette/palette.js)

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const floors = Math.round(p.floors);
  const W = 1.7, D = 1.5, H = floors * FLOOR; // CHANGE: the size of the walls (stay inside ±1 on x and z)
  const add = (geo, m, x, y, z, shadow = true) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };

  // A low base, then the walls on it: every piece rests on the ground or on another piece
  add(new THREE.BoxGeometry(W + 0.1, 0.08, D + 0.1), mat('plinth'), 0, 0.04, 0);
  add(new THREE.BoxGeometry(W, H, D), mat('wallWarm'), 0, 0.08 + H / 2, 0);

  // Pitched roof: a triangle pushed along z, wider than the walls so it has eaves
  const RH = 0.9, over = 0.12;
  const shape = new THREE.Shape([new THREE.Vector2(-(W / 2 + over), 0), new THREE.Vector2(W / 2 + over, 0), new THREE.Vector2(0, RH)]);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: D + over * 2, bevelEnabled: false });
  roofGeo.translate(0, 0, -(D / 2 + over));
  const roofMat = mat(ROOFS[Math.round(p.roof)]);
  add(roofGeo, roofMat, 0, 0.08 + H, 0);
  // Snow: the same roof a touch bigger, shown in winter or while it snows
  const snowGeo = new THREE.ExtrudeGeometry(shape, { depth: D + over * 2, bevelEnabled: false });
  snowGeo.translate(0, 0, -(D / 2 + over));
  const snow = add(snowGeo, mat('snow'), 0, 0.08 + H + 0.03, 0, false);
  snow.scale.set(1.02, 1.02, 1.0);
  snow.visible = false;

  // Chimney through the roof slope
  add(new THREE.BoxGeometry(0.18, 0.55, 0.18), mat('wall'), 0.45, 0.08 + H + 0.45, -0.25);

  // Front (+z): door and a step
  add(new THREE.BoxGeometry(0.3, 0.55, 0.04), mat('door'), -0.4, 0.08 + 0.275, D / 2 + 0.02);
  add(new THREE.BoxGeometry(0.42, 0.06, 0.14), mat('path'), -0.4, 0.03, D / 2 + 0.07, false);

  // Panes on each floor: front, back and both sides. They switch to glassLit in react.
  const panes = [];
  const pane = (w, h, d, x, y, z) => panes.push(add(new THREE.BoxGeometry(w, h, d), mat('glass'), x, y, z, false));
  for (let f = 0; f < floors; f++) {
    const y = 0.08 + f * FLOOR + 0.65;
    pane(0.32, 0.3, 0.04, 0.35, y, D / 2 + 0.02);
    pane(0.32, 0.3, 0.04, 0.35, y, -D / 2 - 0.02);
    if (f > 0) pane(0.32, 0.3, 0.04, -0.4, y, D / 2 + 0.02); // upstairs, above the door
    pane(0.04, 0.3, 0.32, W / 2 + 0.02, y, 0);
    pane(0.04, 0.3, 0.32, -W / 2 - 0.02, y, 0);
  }

  g.userData = { panes, snow, dark: mat('glass'), lit: mat('glassLit') };
  return g;
}

// react gets only what changed; keep what it says in userData so winter and snow can be looked at together
export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) u.phase = s.dayPhase;
  if (s.season !== undefined) u.season = s.season;
  if (s.weather !== undefined) u.weather = s.weather;
  const lit = u.phase === 'dusk' || u.phase === 'night';
  // swap the whole material: palette materials are shared by every part, so never change one in place
  for (const m of u.panes) m.material = lit ? u.lit : u.dark;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
