// Template: a house (template-house@1). Copy this folder to parts/<your-name>@1, rename meta.name, and change the
// lines marked CHANGE. It already passes node tools/check-part.mjs with no warnings: keep what makes it pass
// (the sizes, the pieces resting on each other, the night lights) and change the look.
//
// What it shows: a building of 1 or 2 floors (1.2 cells a floor) on a 2×2 footprint, a pitched roof with eaves,
// a door and a step on the front (+z), panes on every side that light up at dusk and at night, a chimney, and
// snow on the roof in winter. Since 0.85 it is hollow, with a room inside: it listens to 'inside', and when the page
// shows the insides the roof, its snow, the chimney and any upper floor are hidden, so the bed and the table show.
// meta.rooms says where people at home sit or stand then. Leave 'inside' and rooms out for a part with no inside.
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
  listens: ['dayPhase', 'season', 'weather', 'inside'],
  // CHANGE: where people inside sit or stand when the insides are seen: x and z in the part's own frame, y above the
  // ground (the floor is at 0.1), pose 'sit', 'stand' or 'work', face the way they look (0 is +z)
  rooms: [
    { x: -0.45, y: 0.08, z: -0.05, pose: 'sit', face: 0 },
    { x: 0.42, y: 0.08, z: 0.22, pose: 'sit', face: Math.PI / 2 },
  ],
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
  // Hollow: a floor and four thin walls, so the room inside can be seen from above when the roof is lifted
  const T = 0.06, wall = mat('wallWarm'), hide = [];
  add(new THREE.BoxGeometry(W - T * 2, 0.02, D - T * 2), mat('#c9a77c'), 0, 0.09, 0, false);
  add(new THREE.BoxGeometry(W, H, T), wall, 0, 0.08 + H / 2, D / 2 - T / 2);
  add(new THREE.BoxGeometry(W, H, T), wall, 0, 0.08 + H / 2, -D / 2 + T / 2);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(T, H, D - T * 2), wall, sx * (W / 2 - T / 2), 0.08 + H / 2, 0);
  // A second floor covers the room below; it is hidden with the roof so the ground floor shows
  if (floors > 1) hide.push(add(new THREE.BoxGeometry(W - T * 2, 0.04, D - T * 2), mat('#c9a77c'), 0, 0.08 + FLOOR, 0, false));
  // CHANGE: the room. A bed on the left, a table on the right; each piece stands on the floor (y 0.1)
  add(new THREE.BoxGeometry(0.42, 0.22, 0.62), mat('door'), -0.45, 0.1 + 0.11, -0.36, false);
  add(new THREE.BoxGeometry(0.4, 0.06, 0.44), mat('roofBlue'), -0.45, 0.1 + 0.25, -0.26, false);
  add(new THREE.BoxGeometry(0.3, 0.03, 0.3), mat('door'), 0.62, 0.1 + 0.3, 0.22, false);
  add(new THREE.BoxGeometry(0.05, 0.285, 0.05), mat('door'), 0.62, 0.1 + 0.1425, 0.22, false);
  add(new THREE.BoxGeometry(0.14, 0.03, 0.14), mat('door'), 0.42, 0.1 + 0.24, 0.22, false);
  add(new THREE.BoxGeometry(0.04, 0.225, 0.04), mat('door'), 0.42, 0.1 + 0.1125, 0.22, false);

  // Pitched roof: a triangle pushed along z, wider than the walls so it has eaves
  const RH = 0.9, over = 0.12;
  const shape = new THREE.Shape([new THREE.Vector2(-(W / 2 + over), 0), new THREE.Vector2(W / 2 + over, 0), new THREE.Vector2(0, RH)]);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: D + over * 2, bevelEnabled: false });
  roofGeo.translate(0, 0, -(D / 2 + over));
  const roofMat = mat(ROOFS[Math.round(p.roof)]);
  hide.push(add(roofGeo, roofMat, 0, 0.08 + H, 0));
  // Snow: the same roof a touch bigger, shown in winter or while it snows
  const snowGeo = new THREE.ExtrudeGeometry(shape, { depth: D + over * 2, bevelEnabled: false });
  snowGeo.translate(0, 0, -(D / 2 + over));
  const snow = add(snowGeo, mat('snow'), 0, 0.08 + H + 0.03, 0, false);
  snow.scale.set(1.02, 1.02, 1.0);
  snow.visible = false;

  // Chimney through the roof slope
  hide.push(add(new THREE.BoxGeometry(0.18, 0.55, 0.18), mat('wall'), 0.45, 0.08 + H + 0.45, -0.25));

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

  // What lifts away goes in one group, so the engine can draw it as one piece and hide it at once (0.85)
  const lid = new THREE.Group();
  g.add(lid);
  for (const m of hide) lid.add(m);
  g.userData = { panes, snow, lid, dark: mat('glass'), lit: mat('glassLit') };
  return g;
}

// react gets only what changed; keep what it says in userData so winter and snow can be looked at together
export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) u.phase = s.dayPhase;
  if (s.season !== undefined) u.season = s.season;
  if (s.weather !== undefined) u.weather = s.weather;
  if (s.inside !== undefined) u.inside = s.inside;
  const lit = u.phase === 'dusk' || u.phase === 'night';
  // swap the whole material: palette materials are shared by every part, so never change one in place
  for (const m of u.panes) m.material = lit ? u.lit : u.dark;
  // Seen inside: the roof and what is over the ground floor are hidden; snow only shows with the roof on
  u.lid.visible = !u.inside;
  u.snow.visible = !u.inside && (u.season === 'winter' || u.weather === 'snow');
}
