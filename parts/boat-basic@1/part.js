// Part: boat (boat-basic@1)
// A mover part that sails on water (travel: 'water'), front at +z. The engine steers it over sea and painted water.
// style 0 fishing boat with a small cabin, 1 sailboat. color 0 red, 1 blue, 2 green, 3 white.
// The cabin and mast lights come on at dusk, night, dawn, and in rain or fog.
export const meta = {
  name: 'boat-basic',
  version: 1,
  kind: 'mover',
  travel: 'water',
  speed: 1.2,
  draft: 0.12,
  footprint: [1, 2],
  maxHeight: 1.9,
  budget: 900,
  params: {
    style: { type: 'number', min: 0, max: 1, default: 0 },
    color: { type: 'number', min: 0, max: 3, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const COLORS = ['#c8463a', '#3f6fa8', '#4c8a5a', '#eeeae0'];

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const boat = new THREE.Group();
  const style = Math.round(params.style) === 1 ? 1 : 0;
  const color = COLORS[Math.min(3, Math.max(0, Math.round(params.color)))];

  // Hull: a flat outline with a pointed bow, raised into a low block (bottom at y = 0, bow at +z)
  const outline = new THREE.Shape();
  outline.moveTo(-0.34, 0.86);
  outline.lineTo(0.34, 0.86);
  outline.lineTo(0.36, -0.3);
  outline.lineTo(0, -0.92);
  outline.lineTo(-0.36, -0.3);
  outline.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(outline, { depth: 0.3, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, mat(color));
  hull.castShadow = true;
  boat.add(hull);
  // A pale stripe just above the waterline, and the deck
  const stripeGeo = new THREE.ExtrudeGeometry(outline, { depth: 0.04, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(1.02, 1, 1.01);
  const stripe = new THREE.Mesh(stripeGeo, mat(color === '#eeeae0' ? '#3f6fa8' : '#f1eee6'));
  stripe.position.y = 0.17;
  boat.add(stripe);
  const deckGeo = new THREE.ExtrudeGeometry(outline, { depth: 0.02, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(0.9, 1, 0.9);
  const deck = new THREE.Mesh(deckGeo, mat('#b08a5c'));
  deck.position.y = 0.29;
  boat.add(deck);

  const lamp = new THREE.MeshStandardMaterial({ color: '#d9d4c3', emissive: '#000000', roughness: 0.4, flatShading: true });
  if (style === 0) {
    // Fishing boat: cabin at the back, a short mast with a lamp, a net box at the front
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.5), mat('#f1eee6'));
    cabin.position.set(0, 0.3 + 0.18, -0.38);
    cabin.castShadow = true;
    boat.add(cabin);
    const glass = mat('glass').clone();
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.02), glass);
    pane.position.set(0, 0.56, -0.12);
    boat.add(pane);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.56), mat(color === '#eeeae0' ? '#3f6fa8' : color));
    roof.position.set(0, 0.68, -0.38);
    boat.add(roof);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), mat('#5a5a5a'));
    mast.position.set(0, 0.7 + 0.27, -0.45);
    boat.add(mast);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), lamp);
    bulb.position.set(0, 1.27, -0.45);
    boat.add(bulb);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.26), mat('#d0a24a'));
    crate.position.set(0, 0.3 + 0.06, 0.32);
    boat.add(crate);
    boat.userData = { glass, lamp, phase: 'day', weather: 'clear' };
  } else {
    // Sailboat: a mast in the middle, a mainsail toward the back and a small jib to the bow
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), mat('#d8d4c8'));
    mast.position.set(0, 0.3 + 0.75, 0.12);
    boat.add(mast);
    const sailMat = new THREE.MeshStandardMaterial({ color: '#f7f5ee', roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
    const main = new THREE.Shape();
    main.moveTo(0, 0); main.lineTo(-0.78, 0); main.lineTo(0, 1.3); main.closePath();
    const mainSail = new THREE.Mesh(new THREE.ShapeGeometry(main).rotateY(-Math.PI / 2), sailMat);
    mainSail.position.set(0, 0.42, 0.1);
    mainSail.castShadow = true;
    boat.add(mainSail);
    const jib = new THREE.Shape();
    jib.moveTo(0, 0); jib.lineTo(0.62, 0); jib.lineTo(0, 1.1); jib.closePath();
    const jibSail = new THREE.Mesh(new THREE.ShapeGeometry(jib).rotateY(-Math.PI / 2), sailMat);
    jibSail.position.set(0, 0.36, 0.14);
    boat.add(jibSail);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.8), mat('#8a6a44'));
    boom.position.set(0, 0.42, -0.28);
    boat.add(boom);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), lamp);
    bulb.position.set(0, 1.82, 0.12);
    boat.add(bulb);
    boat.userData = { glass: null, lamp, phase: 'day', weather: 'clear' };
  }
  return boat;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const dark = u.phase !== 'day';
  const on = dark || u.weather === 'rain' || u.weather === 'fog';
  u.lamp.emissive.set(on ? '#fff1c4' : '#000000');
  u.lamp.emissiveIntensity = on ? 1.6 : 0;
  if (u.glass) {
    u.glass.color.set(dark ? '#ffd27a' : '#3b4a5c');
    u.glass.emissive.set(dark ? '#7a5a20' : '#000000');
  }
}
