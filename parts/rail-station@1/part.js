// Part: small railway station (rail-station@1)
// 2×6 cells. An island platform for a rail line on either long side: a raised concrete deck with yellow safety
// strips along both edges, a canopy on a row of posts, back-to-back benches, a blank hanging sign, a small ticket
// hut at the front end and a ramp at the back. Trains stop beside it (meta.railStop) with their middle at the
// station's middle; people come to sit on the benches. Lamps under the canopy light up after dark, and snow
// settles on the canopy in winter. No text, no logo.
// roof 0 dark green, 1 slate blue, 2 brick red.
export const meta = {
  name: 'rail-station',
  version: 1,
  footprint: [2, 6],
  maxHeight: 1.0,
  budget: 1600,
  params: {
    roof: { type: 'number', min: 0, max: 2, default: 0 },
  },
  does: ['sit'],
  railStop: true,
  listens: ['dayPhase', 'season', 'weather'],
};

const ROOFS = ['#3f6b4f', '#4b5d78', '#8f4436'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const concrete = mat('#bdb8ad');
  const post = mat('#e6e3dc');
  const wood = mat('#8a6240');
  const iron = mat('#4a4d50');
  const roofMat = new THREE.MeshStandardMaterial({ color: ROOFS[Math.max(0, Math.min(2, Math.round(p.roof)))], roughness: 0.8, flatShading: true });
  const lampMat = new THREE.MeshStandardMaterial({ color: '#f5f0dc', emissive: '#ffe9a8', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  const D = 0.12; // deck height
  // Deck and its edges
  const deck = put(box(2, D, 6, concrete), 0, D / 2, 0);
  deck.castShadow = true; deck.receiveShadow = true;
  for (const sx of [-1, 1]) put(box(0.1, 0.006, 5.9, mat('#e8c23a')), sx * 0.88, D + 0.003, 0);
  // Ramp down at the back end
  const ramp = put(box(0.9, 0.03, 0.4, concrete), 0, 0.06, -2.76);
  ramp.rotation.x = -0.27;
  // Canopy: a row of posts down the middle and a roof that slopes a little to each side
  for (const z of [-2.2, -0.9, 0.4]) put(box(0.07, 0.72, 0.07, post), 0, D + 0.36, z);
  put(box(0.12, 0.05, 3.2, iron), 0, D + 0.745, -0.9);
  for (const sx of [-1, 1]) {
    const half = put(box(0.82, 0.04, 3.5, roofMat), sx * 0.39, D + 0.79, -0.9);
    half.rotation.z = sx * -0.12;
    half.castShadow = true;
  }
  // Lamps under the canopy
  for (const z of [-1.55, -0.25]) put(box(0.16, 0.04, 0.1, lampMat), 0, D + 0.7, z);
  // Hanging sign: a blank board with a colored band (no text)
  put(box(0.03, 0.04, 0.03, iron), 0, D + 0.7, 1.1);
  put(box(0.04, 0.14, 0.6, mat('#f2f0ea')), 0, D + 0.62, 1.1);
  put(box(0.045, 0.03, 0.6, roofMat), 0, D + 0.66, 1.1);
  put(box(0.03, 0.62, 0.03, iron), 0, D + 0.31, 1.1 + 0.32);
  // Two pairs of back-to-back benches
  for (const z of [-1.55, -0.25]) {
    for (const sx of [-1, 1]) {
      put(box(0.14, 0.03, 0.7, wood), sx * 0.2, D + 0.15, z);
      put(box(0.03, 0.16, 0.7, wood), sx * 0.12, D + 0.24, z);
      for (const dz of [-0.3, 0.3]) put(box(0.1, 0.14, 0.04, iron), sx * 0.2, D + 0.07, z + dz);
    }
  }
  // Ticket hut at the front end, with a window on each long side and a door at the front
  const hut = put(box(1.3, 0.56, 0.9, mat('#e9e2d0')), 0, D + 0.28, 2.45);
  hut.castShadow = true;
  const hutRoof = put(box(1.42, 0.05, 1.02, roofMat), 0, D + 0.585, 2.45);
  hutRoof.castShadow = true;
  for (const sx of [-1, 1]) put(box(0.01, 0.18, 0.4, mat('glass')), sx * 0.656, D + 0.34, 2.45);
  put(box(0.3, 0.42, 0.01, wood), 0, D + 0.21, 2.905);
  // Rubbish bin and a little plant by the hut
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), iron), 0.7, D + 0.08, 1.7);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.1, 8), mat('#a0583a')), -0.7, D + 0.05, 1.75);
  put(new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 5), mat('#4f8a3c')), -0.7, D + 0.18, 1.75);
  g.userData = { roofMat, lampMat, base: ROOFS[Math.max(0, Math.min(2, Math.round(p.roof)))], phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.lampMat.emissiveIntensity = u.phase === 'day' ? 0 : 1.4;
  u.roofMat.color.set(u.season === 'winter' || u.weather === 'snow' ? '#eef1f4' : u.base);
}
