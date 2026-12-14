// Part: a freight shed in a rail yard (freight-shed@1)
// 2×2 cells. A ribbed metal shed with a low gable roof, two roll-up doors at the front opening onto a raised
// concrete loading dock with a canopy, and a lamp over each door that lights up after dark and in fog.
// Snow lies on the roof in winter. paint 0 silver, 1 blue-gray, 2 sand.
export const meta = {
  name: 'freight-shed',
  version: 1,
  footprint: [2, 2],
  maxHeight: 1.4,
  budget: 1600,
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const PAINTS = ['#a9b0b4', '#6f8a9a', '#b9a67c'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const wall = mat(PAINTS[Math.max(0, Math.min(2, Math.round(p.paint)))]);
  const dark = mat('#4a4d50');
  const WH = 0.9, BZ = -0.25, BD = 1.4; // wall height, body center z, body depth

  // Body with ribs on the sides
  const body = put(box(1.9, WH, BD, wall), 0, WH / 2, BZ);
  body.castShadow = true; body.receiveShadow = true;
  for (let i = 0; i < 7; i++) {
    const z = BZ - BD / 2 + 0.12 + i * ((BD - 0.24) / 6);
    for (const sx of [-1, 1]) put(box(0.02, WH - 0.06, 0.035, wall), sx * 0.955, WH / 2, z);
  }
  // Low gable roof: two sloping sheets meeting over the middle, running front to back
  const slope = 0.2, half = 0.99;
  const roofMat = mat('#5b6166');
  const snows = [];
  for (const sx of [-1, 1]) {
    const sheet = put(box(half, 0.04, BD + 0.08, roofMat), sx * half / 2 * Math.cos(slope), WH + 0.02 + half / 2 * Math.sin(slope), BZ);
    sheet.rotation.z = -sx * slope;
    sheet.castShadow = true;
    const snow = put(box(half - 0.04, 0.025, BD), sx * half / 2 * Math.cos(slope), WH + 0.055 + half / 2 * Math.sin(slope), BZ);
    snow.material = mat('snow');
    snow.rotation.z = -sx * slope;
    snow.visible = false;
    snows.push(snow);
  }
  // Gable ends: a triangle of wall under the roof at front and back
  const tri = new THREE.Shape();
  tri.moveTo(-0.95, 0); tri.lineTo(0.95, 0); tri.lineTo(0, 0.95 * Math.tan(slope)); tri.lineTo(-0.95, 0);
  const triGeo = new THREE.ExtrudeGeometry(tri, { depth: 0.02, bevelEnabled: false });
  for (const z of [BZ - BD / 2, BZ + BD / 2 - 0.02]) put(new THREE.Mesh(triGeo, wall), 0, WH, z);

  // Two roll-up doors with their slats, and a lamp over each
  const front = BZ + BD / 2;
  const lamp = new THREE.MeshStandardMaterial({ color: '#f5f0dc', emissive: '#ffe9a8', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  for (const x of [-0.45, 0.45]) {
    put(box(0.6, 0.62, 0.02, mat('#8d9398')), x, 0.25 + 0.31, front + 0.01);
    for (let k = 1; k < 6; k++) put(box(0.58, 0.012, 0.025, dark), x, 0.25 + k * 0.1, front + 0.012);
    put(box(0.14, 0.03, 0.1, dark), x, 0.93 - 0.06, front + 0.05);
    put(box(0.08, 0.03, 0.06, lamp), x, 0.93 - 0.09, front + 0.07);
  }

  // Loading dock and its canopy
  const dock = put(box(1.9, 0.25, 0.45, mat('#bdb8ad')), 0, 0.125, front + 0.225);
  dock.receiveShadow = true;
  put(box(1.9, 0.02, 0.06, mat('#e8c23a')), 0, 0.26, front + 0.42);
  put(box(0.3, 0.08, 0.08, mat('#b3ada2')), 0.75, 0.04, front + 0.49);
  const canopy = put(box(1.9, 0.035, 0.48, dark), 0, 0.96, front + 0.24);
  canopy.rotation.x = 0.08;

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
