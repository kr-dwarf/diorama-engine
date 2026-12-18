// Part: runway (runway@1)
// 2×14 cells, long along z. A strip of asphalt with white bars across each end, a dashed white center line and
// rows of edge lights that glow after dark and in rain or fog. Planes whose part says lands: true come down on it,
// roll to a stop past the middle, wait and take off again. Plain markings only: no numbers or letters.
export const meta = {
  name: 'runway',
  version: 1,
  footprint: [2, 14],
  maxHeight: 0.15,
  budget: 900,
  runway: true,
  params: {
    tone: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

const LEN = 14, WID = 2;

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  const tone = Math.round(params.tone) ? '#55595e' : '#3d4146';
  // Shoulders of a lighter grey, then the runway itself
  box(WID, 0.03, LEN, mat('#8a8d88'), 0, 0.015, 0).receiveShadow = true;
  box(WID - 0.3, 0.04, LEN - 0.1, mat(tone), 0, 0.02, 0).receiveShadow = true;
  const white = mat('#eef0ee');
  // Bars across each end (threshold), then a wide bar where planes touch down
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) box(0.12, 0.012, 0.7, white, -0.6 + i * 0.4, 0.046, s * (LEN / 2 - 0.55));
    box(1.2, 0.012, 0.1, white, 0, 0.046, s * (LEN / 2 - 1.1));
    for (const x of [-0.45, 0.45]) box(0.22, 0.012, 0.8, white, x, 0.046, s * (LEN / 2 - 2.4));
  }
  // Dashed center line
  for (let z = -LEN / 2 + 3.4; z <= LEN / 2 - 3.4 + 1e-6; z += 0.9) box(0.06, 0.012, 0.45, white, 0, 0.046, z);
  // Edge lights along both sides, and green or red lights across the ends
  const lamp = col => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const edge = lamp('#fff2c4'), endG = lamp('#5fd37a'), endR = lamp('#e5534b');
  for (let z = -LEN / 2 + 0.5; z <= LEN / 2 - 0.5 + 1e-6; z += 1) for (const x of [-WID / 2 + 0.07, WID / 2 - 0.07]) box(0.06, 0.06, 0.06, edge, x, 0.06, z);
  for (const x of [-0.6, -0.2, 0.2, 0.6]) { box(0.07, 0.05, 0.05, endG, x, 0.06, -LEN / 2 + 0.08); box(0.07, 0.05, 0.05, endR, x, 0.06, LEN / 2 - 0.08); }
  g.userData = { lamps: [edge, endG, endR], phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  const on = u.phase !== 'day' || u.weather === 'rain' || u.weather === 'fog' || u.weather === 'snow';
  for (const m of u.lamps) m.emissiveIntensity = on ? 1.4 : 0.15;
}
