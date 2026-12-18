// Part: notice-board (notice-board@1)
// 1×1 cell. A town notice board: two posts, a board under a small roof, and sheets pinned on it in plain colors
// (no writing). A small lamp under the roof lights it at night; snow settles on the roof in winter.
export const meta = {
  name: 'notice-board',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 300,
  params: {
    wood: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const WOOD = ['#7a5636', '#5a4636', '#8a8a86'];
const SHEETS = ['#f4f1e8', '#f2e2a8', '#cfe2f0', '#f2cfc6', '#d6ecd2', '#f4f1e8'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wood = mat(WOOD[Math.round(p.wood || 0)] || WOOD[0]);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  for (const x of [-0.32, 0.32]) box(0.05, 0.66, 0.05, wood, x, 0.33, 0).castShadow = true;
  box(0.6, 0.38, 0.04, wood, 0, 0.44, 0).castShadow = true;
  box(0.56, 0.34, 0.01, mat('#c8a878'), 0, 0.44, 0.025);
  // Sheets: blank, in a few soft colors, a little crooked
  const spots = [[-0.18, 0.52], [0.0, 0.5], [0.17, 0.53], [-0.15, 0.37], [0.06, 0.36], [0.2, 0.38]];
  spots.forEach(([x, y], i) => {
    const s = box(0.12, 0.13, 0.005, mat(SHEETS[i]), x, y, 0.033);
    s.rotation.z = ((i * 37) % 7 - 3) * 0.03;
  });
  // Roof: a small gable over the board
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.72, 3).rotateZ(Math.PI / 2).scale(1, 0.6, 1.4), mat('#5a4a44'));
  roof.position.set(0, 0.69, 0); roof.castShadow = true; g.add(roof);
  const snow = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.74, 3).rotateZ(Math.PI / 2).scale(1, 0.62, 1.42), mat('snow'));
  snow.position.set(0, 0.705, 0); snow.visible = false; g.add(snow);
  const glow = new THREE.MeshStandardMaterial({ color: '#fff2c8', emissive: '#ffd890', emissiveIntensity: 0, flatShading: true });
  box(0.1, 0.02, 0.04, glow, 0, 0.64, 0.06);
  box(0.6, 0.04, 0.6, mat('#b9b2a6'), 0, 0.02, 0).receiveShadow = true;
  g.userData = { snow, glow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  if (s.dayPhase) u.glow.emissiveIntensity = s.dayPhase === 'night' ? 1.2 : s.dayPhase === 'dusk' ? 0.6 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
