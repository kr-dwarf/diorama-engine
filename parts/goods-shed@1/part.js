// Part: wooden goods shed (goods-shed@1)
// 2×2 cells. A board-and-batten goods shed of the steam days on a stone footing, with a steep roof, a wide
// sliding door on the front (+z) under a small canopy, a plank loading bank with crates and a sack, and a lamp
// over the door that is lit after dark and in fog. Snow settles on the roof in winter. No text.
// paint 0 cream and green, 1 red-brown and white, 2 grey-blue and white.
export const meta = {
  name: 'goods-shed',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.4,
  budget: 1400,
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 1 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const PAINTS = [['#e6dcc0', '#3f6b4f'], ['#8a4a35', '#efe9dc'], ['#7d93a3', '#eeeae2']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const [wallC, trimC] = PAINTS[Math.max(0, Math.min(2, Math.round(p.paint)))];
  const wall = mat(wallC), trim = mat(trimC), dark = mat('#3a332d'), stone = mat('#9a948a'), plank = mat('#8b6a4a');
  const roofMat = mat('#5a4038');
  const lamp = new THREE.MeshStandardMaterial({ color: '#f5efd8', emissive: '#ffd98a', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const W = 1.8, D = 1.0, CZ = -0.35, H = 0.72, F = CZ + D / 2;
  put(box(W + 0.06, 0.1, D + 0.06, stone), 0, 0.05, CZ).receiveShadow = true;
  const body = put(box(W, H, D, wall), 0, 0.1 + H / 2, CZ);
  body.castShadow = true; body.receiveShadow = true;
  for (let k = 0; k < 11; k++) put(box(0.025, H - 0.04, 0.012, trim), -W / 2 + 0.08 + k * ((W - 0.16) / 10), 0.1 + H / 2, CZ + D / 2 + 0.006);
  for (let k = 0; k < 7; k++) put(box(0.012, H - 0.04, 0.025, trim), W / 2 + 0.006, 0.1 + H / 2, CZ - D / 2 + 0.08 + k * ((D - 0.16) / 6));
  // Sliding door on its rail, a little open
  put(box(0.66, 0.54, 0.03, dark), -0.05, 0.1 + 0.27, CZ + D / 2 + 0.016);
  const door = put(box(0.6, 0.56, 0.03, trim), 0.2, 0.1 + 0.28, CZ + D / 2 + 0.035);
  door.castShadow = true;
  put(box(0.04, 0.5, 0.035, wall), 0.2, 0.1 + 0.28, CZ + D / 2 + 0.04);
  put(box(1.2, 0.03, 0.03, dark), 0.05, 0.1 + 0.58, CZ + D / 2 + 0.04);
  // Steep gable roof running along x
  const top = 0.1 + H;
  const slope = 0.6, half = D / 2 + 0.08, len = half / Math.cos(slope);
  const snows = [];
  for (const s of [-1, 1]) {
    const r = put(box(W + 0.16, 0.05, len, roofMat), 0, top + (half * Math.tan(slope)) / 2, CZ + s * half / 2);
    r.rotation.x = s * slope; r.castShadow = true;
    const sn = put(box(W + 0.1, 0.03, len * 0.92, mat('snow')), 0, top + (half * Math.tan(slope)) / 2 + 0.035, CZ + s * half / 2 - s * 0.02);
    sn.rotation.x = s * slope; sn.visible = false; snows.push(sn);
  }
  put(box(W + 0.14, 0.05, 0.06, dark), 0, top + half * Math.tan(slope) + 0.02, CZ);
  // Gable ends
  const tri = new THREE.Shape();
  tri.moveTo(-D / 2, 0); tri.lineTo(D / 2, 0); tri.lineTo(0, (D / 2) * Math.tan(slope)); tri.closePath();
  for (const s of [-1, 1]) {
    const gab = put(new THREE.Mesh(new THREE.ShapeGeometry(tri), wall), s * W / 2, top, CZ);
    gab.rotation.y = s * Math.PI / 2;
  }
  // Canopy over the door, lamp, and the loading bank in front
  const can = put(box(1.0, 0.035, 0.32, roofMat), 0.05, top - 0.04, CZ + D / 2 + 0.16);
  can.rotation.x = 0.22;
  for (const s of [-1, 1]) { const b = put(box(0.025, 0.2, 0.025, dark), 0.05 + s * 0.42, top - 0.12, CZ + D / 2 + 0.08); b.rotation.x = -0.7; }
  put(box(0.08, 0.1, 0.08, lamp), -0.6, top - 0.16, CZ + D / 2 + 0.06);
  put(box(1.5, 0.16, 0.32, stone), 0, 0.08, F + 0.16).receiveShadow = true;
  put(box(1.5, 0.02, 0.32, plank), 0, 0.17, F + 0.16);
  put(box(0.24, 0.2, 0.2, mat('#7a5a3e')), -0.5, 0.28, F + 0.18).castShadow = true;
  put(box(0.2, 0.16, 0.16, mat('#6f4a2e')), -0.5, 0.46, F + 0.18);
  put(box(0.26, 0.12, 0.18, mat('#c9b48a')), 0.6, 0.24, F + 0.18);
  g.userData.lamp = lamp;
  g.userData.snows = snows;
  g.userData.phase = 'day'; g.userData.season = 'summer'; g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.lamp.emissiveIntensity = u.phase !== 'day' || u.weather === 'fog' ? 1.6 : 0;
  const snow = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = snow;
}
