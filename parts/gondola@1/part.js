// Part: gondola (gondola@1)
// 1×4 cells. A long slender black canal boat, its tall bow and stern curving up, a small cushioned seat for two
// under a fringed red canopy in the middle, and a standing oarsman's oar resting in a carved rowlock at the back.
// No name, crest or lettering. A lantern at the bow glows at dusk and night, and the boat rocks gently.
// canopy 0 red, 1 blue, 2 gold.
export const meta = {
  name: 'gondola',
  version: 1,
  kind: 'mover',
  travel: 'water',
  speed: 0.8,
  draft: 0.06,
  footprint: [1, 4],
  maxHeight: 0.9,
  budget: 800,
  sizeAs: 'boat',
  params: {
    canopy: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase'],
};

const CANOPY = ['#b8352c', '#3f5f8f', '#c9a24a'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const black = mat('#1e2124'), canopy = mat(CANOPY[Math.round(p.canopy)]), wood = mat('#8a5a3a');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  const body = put(new THREE.Group(), 0, 0, 0);
  put(box(0.5, 0.2, 2.6, black), 0, 0.1, 0, body);
  // Bow and stern: tapered pieces that rise toward the ends
  for (const s of [-1, 1]) {
    const end = put(new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 4).rotateY(Math.PI / 4).rotateX(s * Math.PI / 2), black), 0, 0.1, s * 1.6, body);
    end.scale.y = 0.4;
    end.castShadow = true;
    const tip = put(box(0.06, 0.4, 0.06, black), 0, 0.3, s * 1.82, body);
    tip.rotation.x = s * 0.35;
  }
  put(box(0.05, 0.08, 0.12, mat('#c9a24a')), 0, 0.5, 1.9, body); // bow ornament, a plain shape
  // Seat and canopy in the middle
  put(box(0.4, 0.1, 0.5, mat('#d0577a')), 0, 0.25, 0.1, body);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.02, 0.35, 0.02, wood), sx * 0.2, 0.375, 0.1 + sz * 0.25, body);
  put(box(0.46, 0.04, 0.56, canopy), 0, 0.57, 0.1, body);
  for (const sx of [-1, 1]) put(box(0.01, 0.06, 0.56, canopy), sx * 0.23, 0.52, 0.1, body);
  // Rowlock and oar at the stern
  put(box(0.06, 0.25, 0.06, wood), 0.22, 0.32, -0.9, body);
  const oar = put(box(0.025, 0.025, 1.2, wood), 0.25, 0.46, -0.6, body);
  oar.rotation.x = -0.25;
  const lamp = put(box(0.07, 0.09, 0.07, mat('lampGlow')), 0, 0.25, 1.25, body);
  g.userData = { body, lamp, t: 0, off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1.2 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) u.lamp.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.on : u.off;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.body.rotation.z = Math.sin(u.t * 1.3) * 0.03;
}
