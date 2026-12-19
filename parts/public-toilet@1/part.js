// Part: public toilet (public-toilet@1)
// 1×1 cells. A small one-floor park toilet block: rendered walls, a flat green roof with a gentle overhang, two
// doors with plain symbols of a figure and a wheelchair in white circles, a frosted window strip high up, and a
// wall lamp over each door. The window and lamps glow at dusk and night; snow lies on the roof in winter.
export const meta = {
  name: 'public-toilet',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.5,
  budget: 500,
  sizeAs: 'building',
  floors: 1,
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wall = mat('#e6e0d2'), roof = mat('roofGreen'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  put(box(0.85, 1.15, 0.7, wall), 0, 0.575, -0.05);
  put(box(0.95, 0.08, 0.84, roof), 0, 1.19, -0.02);
  const lit = [];
  for (const sx of [-1, 1]) {
    put(box(0.22, 0.55, 0.02, mat(sx < 0 ? '#3f6ea8' : '#4f8a5b')), sx * 0.2, 0.275, 0.31);
    put(new THREE.Mesh(new THREE.CircleGeometry(0.05, 10), mat('#f4f2ec')), sx * 0.2, 0.42, 0.321);
    lit.push(put(box(0.06, 0.04, 0.04, mat('lampGlow')), sx * 0.2, 0.68, 0.32));
  }
  lit.push(put(box(0.6, 0.1, 0.02, mat('glass')), 0, 0.95, 0.31));
  const snow = put(box(0.9, 0.03, 0.78, mat('snow')), 0, 1.245, -0.02);
  snow.castShadow = false;
  snow.visible = false;
  put(box(0.03, 0.3, 0.03, dark), 0.4, 0.15, 0.36); // a sign post with a blank plate
  put(box(0.14, 0.1, 0.02, mat('#f4f2ec')), 0.4, 0.33, 0.36);
  g.userData = {
    lit, snow, pane: lit[2],
    off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffe2a3'), emissiveIntensity: 1.0 }),
    glass: mat('glass'), glassLit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.5 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) {
    const on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
    u.lit[0].material = u.lit[1].material = on ? u.on : u.off;
    u.pane.material = on ? u.glassLit : u.glass;
  }
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}
