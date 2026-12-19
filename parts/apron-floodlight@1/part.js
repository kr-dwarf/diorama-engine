// Part: apron floodlight (apron-floodlight@1)
// 1×1 cells. A tall slim steel mast on a concrete base with a wide bank of floodlights on top, tipped down toward
// the apron, a service ladder up one side and a small red warning light at the very top. The lamps glow white at
// dusk and night, and the red light blinks.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'apron-floodlight',
  version: 1,
  footprint: [1, 1],
  maxHeight: 4.2,
  budget: 500,
  sizeAs: 'highwayLamp',
  listens: ['dayPhase'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const steel = mat('#9aa0a6'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.12, 8), mat('#c9c4ba')), 0, 0.06, 0).receiveShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 3.7, 8), steel), 0, 1.97, 0).castShadow = true;
  put(box(0.02, 3.4, 0.05, dark), 0.065, 1.9, 0); // ladder
  // The lamp bank: a frame with six lamps facing +z, tipped down
  const bank = put(new THREE.Group(), 0, 3.8, 0.04);
  bank.rotation.x = 0.35;
  put(box(0.62, 0.3, 0.06, dark), 0, 0, 0, bank);
  const lamps = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) lamps.push(put(box(0.16, 0.1, 0.03, mat('lampGlow')), -0.19 + c * 0.19, -0.065 + r * 0.13, 0.04, bank));
  const red = put(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), mat('signalRed')), 0, 3.99, 0);
  put(box(0.08, 0.16, 0.08, dark), 0, 3.88, 0);
  g.userData = {
    lamps, red, t: 0, night: false,
    off: mat('lampGlow'), on: mat('#ffffff', { emissive: new THREE.Color('#fff6e0'), emissiveIntensity: 1.4 }),
    redOff: mat('signalRed'), redOn: mat('#ff5a4a', { emissive: new THREE.Color('#ff3a2a'), emissiveIntensity: 1.4 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase === undefined) return;
  u.night = s.dayPhase === 'dusk' || s.dayPhase === 'night';
  for (const l of u.lamps) l.material = u.night ? u.on : u.off;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.red.material = u.night && Math.floor(u.t) % 2 === 0 ? u.redOn : u.redOff;
}
