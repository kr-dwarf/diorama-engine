// Part: park bench (bench@1)
// 1×1 cell. A wooden bench on two iron legs. Snow settles on the seat in winter or while it snows.
export const meta = {
  name: 'bench',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.7,
  budget: 200,
  params: {
    wood: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['season', 'weather'],
};

const WOODS = ['#9a6a3e', '#7b5233', '#5f7f4f'];

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const bench = new THREE.Group();
  const wood = mat(WOODS[Math.min(2, Math.max(0, Math.round(params.wood)))]);
  // Iron legs, each a frame from the ground to the backrest
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.3), mat('metal'));
    leg.position.set(sx * 0.32, 0.15, 0);
    bench.add(leg);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), mat('metal'));
    back.position.set(sx * 0.32, 0.45, -0.13);
    bench.add(back);
  }
  // Seat slats and backrest slats
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.08), wood);
    slat.position.set(0, 0.32, -0.1 + i * 0.1);
    slat.castShadow = true;
    bench.add(slat);
  }
  for (let i = 0; i < 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.07, 0.03), wood);
    slat.position.set(0, 0.45 + i * 0.12, -0.16);
    bench.add(slat);
  }
  const snow = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.03, 0.28), mat('snow'));
  snow.position.set(0, 0.355, 0);
  snow.visible = false;
  bench.add(snow);
  bench.userData = { snow, season: 'summer', weather: 'clear' };
  return bench;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
