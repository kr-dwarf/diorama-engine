// Part: shrine gate (shrine-gate@1)
// 2×1 cells. A tall vermilion gate of two round posts on black stone feet, joined by a straight tie beam and a long
// top beam that curves up at its ends, with two small stone lanterns either side. Inspired by East Asian shrine
// gates in general, with no tablet, name or writing on it. The lanterns glow after dark; snow lies on the top beam
// in winter.
export const meta = {
  name: 'shrine-gate',
  version: 1,
  footprint: [2, 1],
  maxHeight: 2.2,
  budget: 600,
  sizeAs: 'free',
  listens: ['dayPhase', 'season'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const red = mat('#d0452e'), black = mat('#2b2420'), stone = mat('#a8a39a');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  for (const sx of [-1, 1]) {
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 8), black), sx * 0.55, 0.06, 0).castShadow = true;
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.75, 8), red), sx * 0.55, 0.995, 0).castShadow = true;
  }
  put(box(1.3, 0.08, 0.1, red), 0, 1.5, 0); // tie beam
  put(box(1.6, 0.1, 0.16, red), 0, 1.84, 0);
  const top = put(box(1.64, 0.08, 0.2, black), 0, 1.93, 0);
  for (const sx of [-1, 1]) put(box(0.2, 0.08, 0.2, black), sx * 0.84, 1.96, 0).rotation.z = sx * 0.25;
  put(box(0.1, 0.26, 0.08, red), 0, 1.67, 0); // the strut between beams, left blank
  const lamps = [];
  for (const sx of [-1, 1]) {
    put(box(0.1, 0.25, 0.1, stone), sx * 0.88, 0.125, 0.25);
    lamps.push(put(box(0.13, 0.09, 0.13, mat('lampGlow')), sx * 0.88, 0.295, 0.25));
    put(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.08, 4).rotateY(Math.PI / 4), stone), sx * 0.88, 0.38, 0.25);
  }
  const snow = put(box(1.6, 0.03, 0.18, mat('snow')), 0, 1.985, 0);
  snow.castShadow = false;
  snow.visible = false;
  g.userData = { lamps, snow, off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1.2 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) for (const l of u.lamps) l.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.on : u.off;
  if (s.season !== undefined) u.snow.visible = s.season === 'winter';
}
