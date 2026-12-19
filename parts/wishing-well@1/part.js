// Part: wishing well (wishing-well@1)
// 1×1 cells. A round storybook well of mossy stones with a little pointed shingle roof on two posts, a winch with a
// rope and a bucket, and coins glinting in the water. The water sparkles at night with a faint blue light, and snow
// lies on the roof in winter. The bucket swings a little in the wind.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'wishing-well',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.3,
  budget: 700,
  sizeAs: 'free',
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const stone = mat('#a8a39a'), moss = mat('#6a8f4a'), wood = mat('#7b5a3a'), roof = mat('#8a4a3c');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.4, 12, 1, true), stone), 0, 0.2, 0).castShadow = true;
  put(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 4, 12).rotateX(Math.PI / 2), moss), 0, 0.4, 0);
  const water = put(new THREE.Mesh(new THREE.CircleGeometry(0.3, 12).rotateX(-Math.PI / 2), mat('water')), 0, 0.28, 0);
  for (let i = 0; i < 4; i++) put(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.005, 6), mat('#e2b23c')), Math.cos(i * 1.6) * 0.15, 0.285, Math.sin(i * 1.6) * 0.15);
  for (const sx of [-1, 1]) put(box(0.05, 0.75, 0.05, wood), sx * 0.3, 0.6, 0);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6).rotateZ(Math.PI / 2), wood), 0, 0.82, 0).castShadow = true;
  const roofM = put(new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.35, 4).rotateY(Math.PI / 4), roof), 0, 1.1, 0);
  roofM.castShadow = true;
  const snow = put(new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.28, 4).rotateY(Math.PI / 4), mat('snow')), 0, 1.15, 0);
  snow.visible = false;
  const hang = put(new THREE.Group(), 0, 0.82, 0);
  put(box(0.01, 0.3, 0.01, mat('#d8c9a0')), 0, -0.15, 0, hang);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.09, 8), wood), 0, -0.34, 0, hang).castShadow = true;
  const shine = new THREE.MeshStandardMaterial({ color: '#5f9fc4', emissive: '#80d0ff', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  g.userData = { water, shine, day: mat('water'), hang, snow, t: 0, wind: 0.3, night: false };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) { u.night = s.dayPhase === 'dusk' || s.dayPhase === 'night'; u.water.material = u.night ? u.shine : u.day; }
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
  if (s.weather !== undefined) u.wind = s.weather === 'rain' || s.weather === 'snow' ? 1 : 0.3;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.hang.rotation.x = Math.sin(u.t * 1.7) * 0.08 * u.wind;
  if (u.night) u.shine.emissiveIntensity = 0.5 + Math.sin(u.t * 2.3) * 0.3;
}
