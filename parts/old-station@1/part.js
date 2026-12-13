// Part: old country station (old-station@1)
// 3×6 cells. A wooden station from the steam days beside one track: a low plank platform along the left long side
// (local -x; turn the part so that side faces the rails), and behind it a board-and-batten station house with a
// steep roof, a deep awning over the platform on carved brackets, a waiting bench, a lamp post at each end, a
// luggage cart and a blank name board. Trains stop beside it (meta.railStop) with their middle at its middle;
// people come to sit on the bench. Lamps and windows glow after dark, and snow settles on the roof in winter.
// No text, no logo.
// paint 0 cream and green, 1 red-brown and white, 2 grey-blue and white.
export const meta = {
  name: 'old-station',
  version: 1,
  footprint: [3, 6],
  maxHeight: 1.7,
  budget: 2200,
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  does: ['sit'],
  railStop: true,
  listens: ['dayPhase', 'season'],
};

const PAINTS = [['#e6dcc0', '#3f6b4f'], ['#8a4a35', '#efe9dc'], ['#7d93a3', '#eeeae2']];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const [wallC, trimC] = PAINTS[Math.max(0, Math.min(2, Math.round(p.paint)))];
  const wall = mat(wallC), trim = mat(trimC);
  const plank = mat('#8b6a4a'), dark = mat('#3a332d'), stone = mat('#9a948a');
  const roofMat = new THREE.MeshStandardMaterial({ color: '#5a4038', roughness: 0.85, flatShading: true });
  const glass = new THREE.MeshStandardMaterial({ color: '#2d3640', emissive: '#000000', roughness: 0.3, flatShading: true });
  const lampMat = new THREE.MeshStandardMaterial({ color: '#f5efd8', emissive: '#ffd98a', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 1, flatShading: true });
  // Platform: stone edge and plank deck along the track side (x from -1.5 to -0.4)
  const P = 0.12;
  put(box(1.1, P, 5.4, stone), -0.94, P / 2, 0).receiveShadow = true;
  const deck = put(box(1.06, 0.02, 5.3, plank), -0.94, P + 0.01, 0);
  deck.receiveShadow = true;
  put(box(0.06, 0.005, 5.3, mat('#e3d9b8')), -1.41, P + 0.023, 0);
  // Ramps down at both ends
  for (const s of [-1, 1]) { const r = put(box(1.0, 0.02, 0.32, stone), -0.94, P / 2, s * 2.84); r.rotation.x = s * 0.36; }
  // Station house: on a stone footing behind the platform
  const HX = 0.45, HW = 1.6, HD = 3.4, HH = 0.75;
  put(box(HW + 0.06, 0.12, HD + 0.06, stone), HX, 0.06, 0);
  const house = put(box(HW, HH, HD, wall), HX, 0.12 + HH / 2, 0);
  house.castShadow = true; house.receiveShadow = true;
  // Battens on the walls
  for (let k = 0; k < 9; k++) put(box(0.012, HH - 0.04, 0.03, trim), HX - HW / 2 - 0.006, 0.12 + HH / 2, -HD / 2 + 0.2 + k * ((HD - 0.4) / 8));
  // Door and windows on the platform side, glowing at night
  put(box(0.02, 0.5, 0.36, dark), HX - HW / 2 - 0.01, 0.12 + 0.25, 0);
  for (const wz of [-1.1, -0.55, 0.55, 1.1]) {
    put(box(0.02, 0.3, 0.3, trim), HX - HW / 2 - 0.012, 0.52, wz);
    put(box(0.022, 0.24, 0.24, glass), HX - HW / 2 - 0.014, 0.52, wz);
  }
  for (const wz of [-0.9, 0.9]) put(box(0.022, 0.24, 0.24, glass), HX + HW / 2 + 0.012, 0.52, wz);
  // Steep roof: two sloped slabs meeting at a ridge along the length
  const top = 0.12 + HH;
  const slope = 0.62;
  for (const s of [-1, 1]) {
    const half = HW / 2 + 0.2;
    const len = half / Math.cos(slope);
    const r = put(box(len, 0.05, HD + 0.3, roofMat), HX + s * half / 2, top + (half * Math.tan(slope)) / 2, 0);
    r.rotation.z = -s * slope;
    r.castShadow = true;
  }
  put(box(0.08, 0.06, HD + 0.32, dark), HX, top + (HW / 2 + 0.2) * Math.tan(slope) + 0.02, 0);
  const snow = put(box(HW + 0.3, 0.03, HD + 0.2, snowMat), HX, top + 0.33, 0);
  snow.scale.x = 0.92; snow.visible = false;
  // Chimney
  put(box(0.16, 0.4, 0.16, mat('#7b4a3a')), HX + 0.35, top + 0.45, -1.0).castShadow = true;
  // Awning over the platform: a sloped roof on brackets and posts
  const aw = put(box(1.15, 0.04, 4.6, roofMat), -0.82, top - 0.02, 0);
  aw.rotation.z = -0.16; aw.castShadow = true;
  for (const pz of [-2.1, -0.7, 0.7, 2.1]) {
    put(box(0.05, top - P - 0.08, 0.05, trim), -1.25, P + (top - P - 0.08) / 2, pz);
    const br = put(box(0.4, 0.035, 0.03, trim), -1.08, top - 0.22, pz);
    br.rotation.z = 0.6;
  }
  // Blank name board hanging under the awning
  put(box(0.03, 0.14, 0.8, trim), -1.0, top - 0.3, -1.4);
  put(box(0.035, 0.1, 0.72, wall), -1.0, top - 0.3, -1.4);
  for (const rz of [-1.7, -1.1]) put(box(0.012, 0.26, 0.012, dark), -1.0, top - 0.11, rz);
  // Bench against the wall
  put(box(0.18, 0.03, 0.8, plank), -0.06, 0.32, -1.9);
  put(box(0.03, 0.2, 0.8, plank), 0.03, 0.42, -1.9);
  for (const bz of [-2.25, -1.55]) put(box(0.16, 0.2, 0.03, dark), -0.06, 0.22, bz);
  // Lamp posts at the platform ends
  for (const s of [-1, 1]) {
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.9, 6), dark), -1.25, P + 0.45, s * 2.5);
    put(box(0.1, 0.13, 0.1, lampMat), -1.25, P + 0.95, s * 2.5);
    put(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.08, 4), dark), -1.25, P + 1.05, s * 2.5);
  }
  // Luggage cart with two trunks
  put(box(0.3, 0.03, 0.5, plank), -0.7, 0.25, 1.9);
  for (const s of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 10).rotateZ(Math.PI / 2), dark), -0.7 + s * 0.16, 0.2, 1.9);
  put(box(0.24, 0.14, 0.2, mat('#6f4a2e')), -0.7, 0.34, 1.8);
  put(box(0.2, 0.1, 0.16, mat('#4c5a3c')), -0.7, 0.33, 2.02);
  g.userData.station = { glass, lampMat, snow };
  return g;
}

export function react(obj, state) {
  const u = obj.userData.station;
  if (state.dayPhase) {
    const dark = state.dayPhase !== 'day';
    u.lampMat.emissiveIntensity = dark ? 1.4 : 0;
    u.glass.color.set(dark ? '#f2d9a6' : '#2d3640');
    u.glass.emissive.set(dark ? '#5e4018' : '#000000');
  }
  if (state.season) u.snow.visible = state.season === 'winter';
}
