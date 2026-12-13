// Part: squid-fishing boat (fishing-boat@1)
// A mover part that sails on water (travel: 'water'), front at +z. A small coastal fishing boat: a high bow, a white
// wheelhouse toward the back, a mast with plain colored pennants, and a row of big lamp bulbs strung over the deck
// on a rope from bow to mast, as used for night fishing. The bulbs and the wheelhouse light up after dark and in fog.
// The pennants flutter. color 0 sea blue, 1 white, 2 red, 3 teal (hull).
export const meta = {
  name: 'fishing-boat',
  version: 1,
  kind: 'mover',
  travel: 'water',
  speed: 1.0,
  draft: 0.12,
  footprint: [1, 2],
  maxHeight: 1.6,
  budget: 1400,
  params: {
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#3f6fa8', '#eeeae0', '#c8463a', '#3f8f8a'];
const FLAGS = ['#e5483b', '#f2b233', '#3f6fa8'];
const DECK = 0.3;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const boat = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z, parent = boat) => { o.position.set(x, y, z); parent.add(o); return o; };
  const hullCol = COLORS[Math.max(0, Math.min(3, Math.round(p.color)))];
  const white = hullCol === '#eeeae0';
  // Hull from an outline with a pointed bow, a raised bow block and a stripe at the waterline
  const outline = new THREE.Shape();
  outline.moveTo(-0.33, -0.88);
  outline.lineTo(0.33, -0.88);
  outline.lineTo(0.36, 0.3);
  outline.lineTo(0, 0.94);
  outline.lineTo(-0.36, 0.3);
  outline.closePath();
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: DECK, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, DECK, 0), mat(hullCol));
  hull.castShadow = true;
  boat.add(hull);
  const stripe = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2).scale(1.03, 1, 1.01).translate(0, 0.17, 0), mat(white ? '#c8463a' : '#f1eee6'));
  boat.add(stripe);
  const deck = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.02, bevelEnabled: false }).rotateX(Math.PI / 2).scale(0.9, 1, 0.9).translate(0, DECK + 0.02, 0), mat('#a8875e'));
  boat.add(deck);
  const bow = at(box(0.36, 0.1, 0.3, mat(hullCol)), 0, DECK + 0.05, 0.56);
  bow.castShadow = true;
  // Wheelhouse with windows all round
  const house = at(box(0.46, 0.38, 0.46, mat('#f1eee6')), 0, DECK + 0.19, -0.42);
  house.castShadow = true;
  const glass = mat('glass').clone();
  at(box(0.4, 0.12, 0.02, glass), 0, DECK + 0.29, -0.18);
  for (const s of [-1, 1]) at(box(0.02, 0.12, 0.3, glass), s * 0.235, DECK + 0.29, -0.42);
  const roof = at(box(0.52, 0.05, 0.54, mat(white ? '#3f6fa8' : hullCol)), 0, DECK + 0.405, -0.42);
  roof.castShadow = true;
  // Mast behind the wheelhouse with a cross spar and pennants
  const mastTop = 1.48;
  at(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, mastTop - DECK - 0.43, 6), mat('metal')), 0, (mastTop + DECK + 0.43) / 2, -0.5);
  at(box(0.5, 0.025, 0.025, mat('metal')), 0, mastTop - 0.22, -0.5);
  const flags = [];
  for (let i = 0; i < 3; i++) {
    const pv = new THREE.Group();
    pv.position.set(0, mastTop - 0.04 - i * 0.09, -0.5 - 0.02);
    boat.add(pv);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.06, 0.16), mat(FLAGS[i]));
    f.position.z = -0.08;
    pv.add(f);
    pv.userData.phase = i * 1.3;
    flags.push(pv);
  }
  // A rope from the bow post to the mast with big lamp bulbs hanging from it
  const post = at(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), mat('metal')), 0, DECK + 0.1 + 0.25, 0.62);
  post.castShadow = false;
  const a = new THREE.Vector3(0, DECK + 0.6, 0.62), b = new THREE.Vector3(0, mastTop - 0.22, -0.5);
  const len = a.distanceTo(b);
  const rope = at(box(0.012, 0.012, len, mat('#2b2f33')), 0, (a.y + b.y) / 2, (a.z + b.z) / 2);
  rope.rotation.x = Math.atan2(b.y - a.y, a.z - b.z);
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#efe9d6', emissive: '#fff1c4', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  for (let i = 1; i <= 5; i++) {
    const f = i / 6;
    const x = 0, y = a.y + (b.y - a.y) * f, z = a.z + (b.z - a.z) * f;
    at(box(0.01, 0.06, 0.01, mat('#2b2f33')), x, y - 0.03, z);
    at(new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), bulbMat), x, y - 0.09, z);
  }
  // Net pile and a few floats on the deck
  at(box(0.3, 0.08, 0.24, mat('#3d6b56')), 0, DECK + 0.06, 0.18);
  for (const x of [-0.1, 0.05, 0.12]) at(new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), mat('#e2a43a')), x, DECK + 0.13, 0.18 + x * 0.3);
  boat.userData = { glass, bulbMat, flags, phase: 'day', weather: 'clear', t: 0 };
  return boat;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'fog';
  u.bulbMat.emissiveIntensity = on ? 1.8 : 0;
  u.glass.color.set(dark ? '#ffd27a' : '#3b4a5c');
  u.glass.emissive.set(dark ? '#7a5a20' : '#000000');
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  const gust = u.weather === 'rain' || u.weather === 'snow' ? 1.6 : 1;
  for (const pv of u.flags) pv.rotation.y = Math.sin(u.t * 3 * gust + pv.userData.phase) * 0.3;
}
