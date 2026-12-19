// Part: fuel truck (fuel-truck@1)
// 1×3 cells. An airport fuel truck: a short white cab, a long rounded yellow tank with a ladder and a walkway on
// top, a hose reel at the back and six wheels. No company name, number or lettering. Head lights glow at dusk and
// night, and an amber beacon on the cab roof turns slowly while it drives. paint 0 yellow, 1 white, 2 red.
export const meta = {
  name: 'fuel-truck',
  version: 1,
  kind: 'mover',
  travel: 'road',
  speed: 1.6,
  footprint: [1, 3],
  maxHeight: 1.4,
  budget: 900,
  sizeAs: 'truck',
  params: {
    paint: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase'],
};

const PAINT = ['#e8b83a', '#eeeee8', '#c8463b'];
const LEN = 2.8, WID = 0.86, R = 0.15;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const tankM = mat(PAINT[Math.round(p.paint)]), cabM = mat('#f1efe8'), dark = mat('metal');
  const add = (geo, m, x, y, z, shadow = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; g.add(o); return o; };
  const wheel = new THREE.CylinderGeometry(R, R, 0.12, 10).rotateZ(Math.PI / 2);
  for (const x of [-WID / 2 + 0.07, WID / 2 - 0.07]) for (const z of [LEN / 2 - 0.35, -LEN / 2 + 0.55, -LEN / 2 + 0.25]) add(wheel, dark, x, R, z);
  add(new THREE.BoxGeometry(WID - 0.08, 0.1, LEN - 0.1), dark, 0, R + 0.06, 0); // chassis
  // Cab at the front (+z): body, windscreen, roof beacon
  add(new THREE.BoxGeometry(WID, 0.55, 0.62), cabM, 0, R + 0.38, LEN / 2 - 0.33);
  add(new THREE.BoxGeometry(WID - 0.08, 0.22, 0.02), mat('glass'), 0, R + 0.52, LEN / 2 - 0.01, false);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.02, 0.2, 0.36), mat('glass'), sx * (WID / 2 + 0.005), R + 0.52, LEN / 2 - 0.3, false);
  const beacon = add(new THREE.BoxGeometry(0.12, 0.06, 0.06), mat('signalYellow'), 0, R + 0.69, LEN / 2 - 0.33, false);
  // The tank: a rounded cylinder lying along z
  const tank = add(new THREE.CylinderGeometry(0.38, 0.38, LEN - 0.85, 14).rotateX(Math.PI / 2), tankM, 0, R + 0.54, -0.38);
  tank.scale.x = 1.08;
  for (const z of [LEN / 2 - 0.75, -LEN / 2 + 0.05]) add(new THREE.CylinderGeometry(0.3, 0.38, 0.06, 14).rotateX(Math.PI / 2), tankM, 0, R + 0.54, z, false);
  add(new THREE.BoxGeometry(0.22, 0.03, LEN - 1.1), dark, 0, R + 0.94, -0.38, false); // walkway
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.015, 0.08, LEN - 1.1), mat('#d9d9d4'), sx * 0.12, R + 1.0, -0.38, false); // rails
  add(new THREE.BoxGeometry(0.04, 0.7, 0.04), dark, WID / 2 - 0.02, R + 0.45, LEN / 2 - 0.78, false); // ladder
  // Hose reel at the back
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 10).rotateZ(Math.PI / 2), mat('#2b2f33'), 0, R + 0.28, -LEN / 2 + 0.2);
  const heads = [];
  for (const x of [-0.28, 0.28]) {
    heads.push(add(new THREE.BoxGeometry(0.12, 0.06, 0.02), mat('lampGlow'), x, R + 0.2, LEN / 2 + 0.01, false));
    add(new THREE.BoxGeometry(0.1, 0.05, 0.02), mat('signalRed'), x, R + 0.2, -LEN / 2 - 0.01, false);
  }
  g.userData = { heads, beacon, t: 0, off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffe2a3'), emissiveIntensity: 0.9 }) };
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
  u.beacon.rotation.y = u.t * 4;
}
