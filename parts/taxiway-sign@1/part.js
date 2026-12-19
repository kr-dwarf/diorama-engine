// Part: taxiway sign (taxiway-sign@1)
// 1×1 cells. A low sign box on two short legs at the edge of a taxiway: black and yellow panels with arrows and
// blocks of colour, no letters or numbers, and a row of small blue edge lights in front. The sign and the edge
// lights glow after dark.
export const meta = {
  name: 'taxiway-sign',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.4,
  budget: 400,
  sizeAs: 'free',
  listens: ['dayPhase'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  for (const sx of [-1, 1]) put(box(0.04, 0.1, 0.04, mat('metal')), sx * 0.3, 0.05, 0);
  put(box(0.8, 0.22, 0.1, mat('#2b2f33')), 0, 0.21, 0);
  // Faces: a yellow panel with a black arrow, and a black panel with a yellow block, front and back
  const faces = [];
  for (const sz of [-1, 1]) {
    faces.push(put(box(0.36, 0.16, 0.01, mat('#f2c230')), -0.18, 0.21, sz * 0.055));
    put(box(0.14, 0.03, 0.012, mat('#1a1c1e')), -0.2, 0.21, sz * 0.056);
    const tip = put(box(0.06, 0.06, 0.012, mat('#1a1c1e')), -0.12, 0.21, sz * 0.056);
    tip.rotation.z = Math.PI / 4;
    put(box(0.1, 0.1, 0.012, mat('#f2c230')), 0.18, 0.21, sz * 0.056);
  }
  // Blue edge lights along the front
  const blues = [];
  for (const x of [-0.36, -0.12, 0.12, 0.36]) {
    put(box(0.03, 0.06, 0.03, mat('metal')), x, 0.03, 0.34);
    blues.push(put(new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), mat('#3b5fc0')), x, 0.08, 0.34));
  }
  g.userData = {
    faces, blues,
    yellow: mat('#f2c230'), yellowLit: mat('#ffe07a', { emissive: new THREE.Color('#ffd040'), emissiveIntensity: 0.6 }),
    blue: mat('#3b5fc0'), blueLit: mat('#7fa0ff', { emissive: new THREE.Color('#4f7aff'), emissiveIntensity: 1.3 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase === undefined) return;
  const on = s.dayPhase !== 'day';
  for (const f of u.faces) f.material = on ? u.yellowLit : u.yellow;
  for (const b of u.blues) b.material = on ? u.blueLit : u.blue;
}
