// Part: street lamp (streetlamp@1)
// 1×1 cell. Lit at dawn, dusk, night and in fog, with a round pool of light on the ground.
export const meta = {
  name: 'streetlamp',
  version: 1,
  footprint: [1, 1],
  maxHeight: 2.6,
  budget: 300,
  params: {
    height: { type: 'number', min: 1.6, max: 2.4, default: 2 },
  },
  listens: ['dayPhase', 'weather'],
};

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const h = params.height;
  const lamp = new THREE.Group();

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 6), mat('metal'));
  base.position.y = 0.06;
  lamp.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, h, 6), mat('metal'));
  pole.position.y = h / 2;
  pole.castShadow = true;
  lamp.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.04), mat('metal'));
  arm.position.set(0.13, h - 0.04, 0);
  lamp.add(arm);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.1, 6), mat('metal'));
  hood.position.set(0.26, h - 0.04, 0);
  lamp.add(hood);

  const bulbMat = mat('lampGlow').clone();
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), bulbMat);
  bulb.position.set(0.26, h - 0.12, 0);
  lamp.add(bulb);

  // Ground glow: a transparent disc instead of a real light (cheap on phones)
  const poolMat = new THREE.MeshBasicMaterial({ color: ctx.palette.colors.lampGlow, transparent: true, opacity: 0, depthWrite: false });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.48, 16), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.02, 0);
  lamp.add(pool);

  lamp.userData.bulb = bulbMat;
  lamp.userData.pool = poolMat;
  lamp.userData.phase = 'day';
  lamp.userData.weather = 'clear';
  return lamp;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.weather) u.weather = state.weather;
  const on = u.phase !== 'day' || u.weather === 'fog';
  const b = obj.userData.bulb;
  b.emissive.set(on ? b.color : 0x000000);
  b.emissiveIntensity = on ? 2 : 0;
  obj.userData.pool.opacity = on ? 0.32 : 0;
}
