// Part: utility pole (utility-pole@1)
// 1×1 cells. A gray concrete pole with a crossarm and insulators, an optional round transformer, and a street light
// on a short arm that comes on from dusk to dawn and in fog. Snow sits on the crossarm and transformer in winter.
export const meta = {
  name: 'utility-pole',
  version: 1,
  footprint: [1, 1],
  maxHeight: 3.2,
  budget: 700,
  params: {
    transformer: { type: 'number', min: 0, max: 1, default: 1 },
    lamp: { type: 'number', min: 0, max: 1, default: 1 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const H = 2.9;
  const concrete = mat('#a9a69e');
  const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 8), mat('#8d8a84'));
  footing.position.y = 0.04;
  g.add(footing);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, H, 8), concrete);
  pole.position.y = H / 2;
  pole.castShadow = true;
  g.add(pole);
  // Crossarm with three insulators on top
  const armY = H - 0.18;
  const arm = box(0.8, 0.06, 0.07, mat('#6b6f73'));
  arm.position.y = armY;
  g.add(arm);
  const insMat = mat('#e8e4da');
  for (const x of [-0.34, 0, 0.34]) {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.1, 6), insMat);
    ins.position.set(x, armY + 0.08, 0);
    g.add(ins);
  }
  const snows = [];
  const armSnow = box(0.8, 0.03, 0.07, mat('snow'));
  armSnow.position.y = armY + 0.045;
  armSnow.visible = false;
  g.add(armSnow);
  snows.push(armSnow);
  // Transformer: a round can on a bracket, on the back
  if (Math.round(p.transformer) === 1) {
    const bracket = box(0.06, 0.06, 0.2, mat('#6b6f73'));
    bracket.position.set(0, H - 0.75, -0.11);
    g.add(bracket);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 10), mat('#7f8a86'));
    can.position.set(0, H - 0.75, -0.25);
    can.castShadow = true;
    g.add(can);
    const canSnow = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 10), mat('snow'));
    canSnow.position.set(0, H - 0.75 + 0.185, -0.25);
    canSnow.visible = false;
    g.add(canSnow);
    snows.push(canSnow);
  }
  // Street light on a short arm toward the front
  let lampMat = null;
  if (Math.round(p.lamp) === 1) {
    const larm = box(0.04, 0.04, 0.34, mat('metal'));
    larm.position.set(0, H - 0.55, 0.19);
    larm.rotation.x = -0.15;
    g.add(larm);
    const head = box(0.12, 0.06, 0.18, mat('metal'));
    head.position.set(0, H - 0.52, 0.38);
    g.add(head);
    lampMat = new THREE.MeshStandardMaterial({ color: '#e9e4d0', emissive: '#000000', roughness: 0.5, flatShading: true });
    const bulb = box(0.09, 0.03, 0.12, lampMat);
    bulb.position.set(0, H - 0.565, 0.38);
    g.add(bulb);
  }
  // A paper notice strip wrapped around the pole at eye level (blank)
  const notice = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.18, 8), mat('#efe9d8'));
  notice.position.y = 0.9;
  g.add(notice);
  g.userData = { lampMat, snows, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  if (u.lampMat) {
    const on = u.phase !== 'day' || u.weather === 'fog';
    u.lampMat.emissive.set(on ? '#ffe2a3' : '#000000');
    u.lampMat.emissiveIntensity = on ? 1.5 : 0;
  }
  const snowy = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snows) m.visible = snowy;
}
