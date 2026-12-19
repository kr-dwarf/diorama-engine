// Template: a boat (template-boat@1). Copy this folder to parts/<your-name>@1, rename meta.name, and change the
// lines marked CHANGE. It already passes node tools/check-part.mjs with no warnings.
//
// What it shows: a small motor boat 2.6 cells long (6.5 m on the board), bow toward +z, keel at y = 0. The engine
// sails it over the sea and painted water and sinks it by meta.draft, so draw it sitting on y = 0. A hull, a
// pointed bow, a cabin with panes that light up at night, a mast and a rail at the back.
export const meta = {
  name: 'template-boat',         // CHANGE: your part's name; the folder is <name>@<version>
  version: 1,
  kind: 'mover',
  travel: 'water',
  speed: 1.2,
  draft: 0.12,                   // how deep the hull sits in the water
  footprint: [1, 3],             // [width, length]
  maxHeight: 1.4,
  budget: 700,
  sizeAs: 'boat',                // size chart: 2.4-4 long
  params: {
    hull: { type: 'number', min: 0, max: 2, default: 0 }, // CHANGE: hull colors
  },
  listens: ['dayPhase'],
};

const HULL = ['#f1efe8', '#c8463b', '#3f6ea8'];
const LEN = 2.0, BOW = 0.6, WID = 0.8; // straight hull, pointed bow in front of it, width

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const hull = mat(HULL[Math.round(p.hull)]);
  const add = (geo, m, x, y, z, shadow = true) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    g.add(mesh);
    return mesh;
  };
  // The hull from y = 0, set back so hull and bow together are centered on z = 0
  const back = -(LEN + BOW) / 2;
  add(new THREE.BoxGeometry(WID, 0.32, LEN), hull, 0, 0.16, back + LEN / 2);
  // The bow: a four-sided cone lying forward, its point toward +z
  const bowGeo = new THREE.ConeGeometry(WID / 2 * Math.SQRT2, BOW, 4, 1);
  bowGeo.rotateY(Math.PI / 4);
  bowGeo.rotateX(Math.PI / 2);
  bowGeo.scale(1, 0.32 / WID, 1);
  add(bowGeo, hull, 0, 0.16, back + LEN + BOW / 2);
  // Deck stripe, cabin with panes, mast
  add(new THREE.BoxGeometry(WID - 0.04, 0.03, LEN - 0.1), mat('#9a7a55'), 0, 0.335, back + LEN / 2, false);
  add(new THREE.BoxGeometry(0.56, 0.36, 0.6), mat('wall'), 0, 0.35 + 0.18, back + LEN * 0.55);
  add(new THREE.BoxGeometry(0.62, 0.05, 0.66), mat('roofBlue'), 0, 0.35 + 0.385, back + LEN * 0.55);
  const panes = [
    add(new THREE.BoxGeometry(0.4, 0.12, 0.03), mat('glass'), 0, 0.6, back + LEN * 0.55 + 0.31, false),
    add(new THREE.BoxGeometry(0.03, 0.12, 0.36), mat('glass'), 0.29, 0.6, back + LEN * 0.55, false),
    add(new THREE.BoxGeometry(0.03, 0.12, 0.36), mat('glass'), -0.29, 0.6, back + LEN * 0.55, false),
  ];
  add(new THREE.CylinderGeometry(0.025, 0.03, 0.5, 6), mat('metal'), 0, 0.75 + 0.25, back + LEN * 0.55);
  // A low rail around the back deck
  for (const x of [-WID / 2 + 0.03, WID / 2 - 0.03]) add(new THREE.BoxGeometry(0.03, 0.1, 0.6), mat('metal'), x, 0.4, back + 0.35, false);
  g.userData = { panes, dark: mat('glass'), lit: mat('glassLit') };
  return g;
}

export function react(obj, s) {
  if (s.dayPhase === undefined) return;
  const u = obj.userData;
  const lit = s.dayPhase === 'dusk' || s.dayPhase === 'night';
  for (const m of u.panes) m.material = lit ? u.lit : u.dark;
}
