// Part: airport fire truck (airport-fire-truck@1)
// 1×3 cells. A big airport crash tender: a low wide red body on six large wheels, a cab with a wide windscreen at
// the front, a water cannon on the roof and side lockers with silver shutters. No number or lettering. Blue
// lights on the cab flash and the head lights glow at dusk and night. paint 0 red, 1 yellow-green, 2 orange.
export const meta = {
  name: 'airport-fire-truck',
  version: 1,
  kind: 'mover',
  travel: 'road',
  speed: 1.8,
  footprint: [1, 3],
  maxHeight: 1.4,
  budget: 900,
  sizeAs: 'truck',
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase'],
};

const PAINT = ['#c9352c', '#b9d13a', '#ea7a28'];
const LEN = 2.94, WID = 0.94, R = 0.2;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const paint = mat(PAINT[Math.round(p.paint)]), dark = mat('metal'), silver = mat('#c9ccd0');
  const add = (geo, m, x, y, z, shadow = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; g.add(o); return o; };
  const wheel = new THREE.CylinderGeometry(R, R, 0.14, 12).rotateZ(Math.PI / 2);
  for (const x of [-WID / 2 + 0.08, WID / 2 - 0.08]) for (const z of [LEN / 2 - 0.5, -0.2, -LEN / 2 + 0.45]) add(wheel, dark, x, R, z);
  add(new THREE.BoxGeometry(WID, 0.7, LEN - 0.2), paint, 0, R + 0.42, -0.08);
  // Cab: lower and in front, with a deep windscreen
  add(new THREE.BoxGeometry(WID, 0.42, 0.5), paint, 0, R + 0.5, LEN / 2 - 0.25);
  add(new THREE.BoxGeometry(WID - 0.1, 0.24, 0.02), mat('glass'), 0, R + 0.6, LEN / 2 + 0.005, false);
  // Lockers with silver shutters on both sides
  for (const sx of [-1, 1]) for (const z of [0.55, 0.05, -0.45, -0.95]) add(new THREE.BoxGeometry(0.01, 0.42, 0.42), silver, sx * (WID / 2 + 0.004), R + 0.4, z, false);
  // Roof cannon on a small turret
  const turret = add(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 10), dark, 0, R + 0.82, 0.5);
  const cannon = add(new THREE.CylinderGeometry(0.025, 0.035, 0.4, 8).rotateX(Math.PI / 2 - 0.2), silver, 0, R + 0.9, 0.68);
  const blues = [];
  for (const x of [-0.3, 0.3]) blues.push(add(new THREE.BoxGeometry(0.1, 0.05, 0.06), mat('#3b5fc0'), x, R + 0.74, LEN / 2 - 0.25, false));
  const heads = [];
  for (const x of [-0.32, 0.32]) {
    heads.push(add(new THREE.BoxGeometry(0.12, 0.06, 0.02), mat('lampGlow'), x, R + 0.32, LEN / 2 + 0.01, false));
    add(new THREE.BoxGeometry(0.1, 0.05, 0.02), mat('signalRed'), x, R + 0.32, -LEN / 2 + 0.11, false);
  }
  g.userData = {
    heads, blues, turret, cannon, t: 0,
    off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffe2a3'), emissiveIntensity: 0.9 }),
    blueOff: mat('#3b5fc0'), blueOn: mat('#7fa0ff', { emissive: new THREE.Color('#4f7aff'), emissiveIntensity: 1.2 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase === undefined) return;
  const on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
  for (const h of u.heads) h.material = on ? u.on : u.off;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  const k = Math.floor(u.t * 3) % 2;
  u.blues.forEach((b, i) => { b.material = i === k ? u.blueOn : u.blueOff; });
}
