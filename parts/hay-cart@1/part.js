// Part: farm cart loaded with hay (hay-cart@1)
// 1×2 cells. A wooden cart with two spoked wheels, its shafts resting on the ground at the front, piled with hay.
// It stays where it is put. Snow covers the hay in winter, and the hay looks darker and flatter in rain.
export const meta = {
  name: 'hay-cart',
  version: 1,
  footprint: [1, 2],
  maxHeight: 1.2,
  budget: 900,
  params: {},
  listens: ['season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const wood = mat('#7a5a3c');
  // Wheels on the sides, axle across
  for (const x of [-0.36, 0.36]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 4, 12), mat('#5a4230'));
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(x, 0.27, -0.2);
    g.add(wheel);
    for (let k = 0; k < 3; k++) {
      const spoke = box(0.02, 0.46, 0.03, wood);
      spoke.position.set(x, 0.27, -0.2);
      spoke.rotation.x = (k * Math.PI) / 3;
      g.add(spoke);
    }
  }
  const axle = box(0.72, 0.05, 0.05, wood);
  axle.position.set(0, 0.27, -0.2);
  g.add(axle);
  // The bed, tilted so its front rests on the shafts
  const bed = new THREE.Group();
  bed.position.set(0, 0.32, -0.2);
  bed.rotation.x = 0.12;
  const floor = box(0.62, 0.05, 1.0, wood);
  floor.position.y = 0.03;
  bed.add(floor);
  for (const x of [-0.3, 0.3]) {
    const side = box(0.04, 0.2, 1.0, wood);
    side.position.set(x, 0.13, 0);
    bed.add(side);
  }
  const hayMat = new THREE.MeshStandardMaterial({ color: '#d8bd6a', roughness: 1, flatShading: true });
  const hay = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), hayMat);
  hay.scale.set(0.72, 0.62, 1.22);
  hay.position.y = 0.3;
  bed.add(hay);
  const snowMat = mat('snow');
  const snow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), snowMat);
  snow.scale.set(0.7, 0.5, 1.18);
  snow.position.y = 0.38;
  snow.visible = false;
  bed.add(snow);
  g.add(bed);
  // Shafts from the bed down to the ground in front
  for (const x of [-0.22, 0.22]) {
    const shaft = box(0.04, 0.04, 0.72, wood);
    shaft.position.set(x, 0.17, 0.58);
    shaft.rotation.x = -0.42;
    g.add(shaft);
  }
  g.userData = { hay, hayMat, snow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
  const wet = u.weather === 'rain';
  u.hayMat.color.set(wet ? '#b39a52' : u.season === 'autumn' ? '#cfae5c' : '#d8bd6a');
  u.hay.scale.y = wet ? 0.5 : 0.62;
}
