// Part: camouflage net (camo-net@1)
// 2×2 cells. A wide camouflage net stretched over four poles to make a shaded shelter, draped with patches of green
// and brown cloth, guy ropes to pegs, and a folding table with a field radio and two stools in its shade. No
// marking or lettering. The net billows a little in the wind; a small lamp on the table glows after dark; snow
// lies on the net in winter. tone 0 woodland, 1 desert, 2 winter grey.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'camo-net',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.0,
  budget: 800,
  sizeAs: 'free',
  params: {
    tone: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const TONES = [['#5f6b4a', '#7a6a48', '#3f4f36'], ['#c8b488', '#a8926a', '#d8c8a0'], ['#9aa0a0', '#c8ccc8', '#7a8080']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const [a, b, c] = TONES[Math.round(p.tone)].map(x => mat(x));
  const pole = mat('#6b5a40'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.04, 0.8, 0.04, pole), sx * 0.7, 0.4, sz * 0.7);
  // The net: one sheet, with cloth patches over it, drooping in the middle
  const net = put(new THREE.Group(), 0, 0.8, 0);
  put(box(1.6, 0.02, 1.6, a), 0, 0.01, 0, net);
  const patches = [[-0.4, -0.3, b], [0.35, 0.25, c], [0.1, -0.45, c], [-0.3, 0.4, b], [0.5, -0.1, b]];
  for (const [x, z, m] of patches) put(box(0.45, 0.025, 0.35, m), x, 0.02, z, net).rotation.y = x * 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const r = put(box(0.008, 0.9, 0.008, mat('#d8d0b8')), sx * 0.8, 0.4, sz * 0.8);
    r.rotation.set(sz * -0.2, 0, sx * 0.2);
  }
  // Table, radio, lamp and stools
  put(box(0.6, 0.03, 0.35, mat('#7a6a48')), 0, 0.32, 0);
  for (const sx of [-1, 1]) put(box(0.03, 0.31, 0.3, dark), sx * 0.26, 0.155, 0);
  put(box(0.2, 0.12, 0.12, mat('#4f5a3e')), -0.12, 0.395, 0);
  put(box(0.01, 0.2, 0.01, dark), -0.18, 0.5, 0);
  const lamp = put(box(0.06, 0.08, 0.06, mat('lampGlow')), 0.18, 0.375, 0);
  for (const sx of [-1, 1]) put(box(0.14, 0.2, 0.14, mat('#4f5a3e')), sx * 0.45, 0.1, 0.3);
  const snow = put(box(1.5, 0.02, 1.5, mat('snow')), 0, 0.045, 0, net);
  snow.castShadow = false;
  snow.visible = false;
  g.userData = { net, lamp, snow, t: 0, wind: 0.3, off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1.2 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) u.lamp.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.on : u.off;
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
  if (s.weather !== undefined) u.wind = s.weather === 'rain' || s.weather === 'snow' ? 1 : 0.3;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.net.position.y = 0.8 + Math.sin(u.t * 1.6) * 0.012 * u.wind;
}
