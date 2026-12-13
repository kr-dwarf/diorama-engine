// Part: post box (postbox@1)
// 1×1 cell. A generic red street post box on a short stand, with a slot and a collection plate. No logo or name.
// Snow settles on the top in winter or while it snows.
export const meta = {
  name: 'postbox',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.1,
  budget: 200,
  params: {},
  listens: ['season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const box = new THREE.Group();
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), mat('metal'));
  stand.position.y = 0.1;
  box.add(stand);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, 0.34), mat('#c8463b'));
  body.position.y = 0.2 + 0.31;
  body.castShadow = true;
  box.add(body);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), mat('#b33d33'));
  top.position.y = 0.82;
  box.add(top);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.02), mat('#2b2f33'));
  slot.position.set(0, 0.7, 0.175);
  box.add(slot);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.02), mat('#f4f2ec'));
  plate.position.set(0, 0.5, 0.175);
  box.add(plate);
  const snow = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.36, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), mat('snow'));
  snow.position.y = 0.84;
  snow.scale.set(1, 0.6, 1);
  snow.visible = false;
  box.add(snow);
  box.userData = { snow, season: 'summer', weather: 'clear' };
  return box;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
