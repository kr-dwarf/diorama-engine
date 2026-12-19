// Part: post office (post-office@1)
// 2×2 cells. A one-floor brick post office with a flat roof and a low parapet, a glass front with a door in the
// middle under a red awning, a postbox and a parcel drop by the door, and a small van bay at the side. No name,
// logo or lettering. The windows glow warm at dusk and night, and snow lies on the roof in winter.
// brick 0 red, 1 cream, 2 grey.
export const meta = {
  name: 'post-office',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.6,
  budget: 900,
  sizeAs: 'building',
  floors: 1,
  params: {
    brick: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const BRICK = ['#b0644a', '#e2d3b0', '#9a9c9e'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wall = mat(BRICK[Math.round(p.brick)]), trim = mat('#f1efe8'), red = mat('#c8463b'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  const W = 1.8, D = 1.5, H = 1.25, z0 = -0.15;
  put(box(W, H, D, wall), 0, H / 2, z0);
  put(box(W + 0.04, 0.12, D + 0.04, trim), 0, H + 0.06, z0); // parapet
  const panes = [];
  // Glass front either side of the door, side windows
  for (const sx of [-1, 1]) panes.push(put(box(0.55, 0.55, 0.02, mat('glass')), sx * 0.52, 0.55, z0 + D / 2 + 0.01));
  put(box(0.3, 0.62, 0.02, mat('door')), 0, 0.31, z0 + D / 2 + 0.01);
  for (const z of [-0.5, 0.2]) panes.push(put(box(0.02, 0.4, 0.4, mat('glass')), W / 2 + 0.01, 0.72, z0 + z));
  for (const x of [-0.5, 0.5]) panes.push(put(box(0.45, 0.3, 0.02, mat('glass')), x, 0.95, z0 - D / 2 - 0.01));
  // Red awning over the door, a band of colour above the windows
  const aw = put(box(0.6, 0.03, 0.28, red), 0, 0.72, z0 + D / 2 + 0.14);
  aw.rotation.x = 0.18;
  put(box(W + 0.01, 0.08, D + 0.01, red), 0, 1.0, z0).castShadow = false;
  // Postbox and parcel drop by the door
  put(box(0.14, 0.26, 0.12, red), 0.5, 0.13, 0.85);
  put(box(0.26, 0.3, 0.16, mat('#d9a43a')), -0.5, 0.15, 0.85);
  put(box(0.1, 0.02, 0.01, dark), -0.5, 0.24, 0.935);
  const snow = put(box(W - 0.04, 0.03, D - 0.04, mat('snow')), 0, H + 0.03, z0);
  snow.castShadow = false;
  g.userData = { panes, snow, glass: mat('glass'), lit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.5 }) };
  snow.visible = false;
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) for (const w of u.panes) w.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.lit : u.glass;
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}
