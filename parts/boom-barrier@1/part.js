// Part: boom barrier (boom-barrier@1)
// 1×1 cells. A checkpoint barrier: a short post with a motor box, a long red and white striped arm across the lane,
// a stop light on the post and a rest stand at the far end. The arm lifts now and then to let traffic through and
// comes down again. The light turns green while it is up and shows red while it is down; it glows after dark.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'boom-barrier',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.4,
  budget: 500,
  sizeAs: 'free',
  listens: ['dayPhase'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  put(box(0.18, 0.38, 0.18, mat('#e8e4da')), -0.38, 0.19, 0);
  put(box(0.04, 0.2, 0.04, dark), -0.38, 0.48, 0);
  const lamp = put(new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), mat('signalRed')), -0.38, 0.6, 0);
  put(box(0.06, 0.24, 0.06, dark), 0.42, 0.12, 0); // rest stand
  // The arm pivots at the post
  const arm = put(new THREE.Group(), -0.32, 0.27, 0);
  for (let i = 0; i < 6; i++) put(box(0.13, 0.05, 0.04, mat(i % 2 ? '#f4f2ec' : '#c8463b')), 0.065 + i * 0.13, 0, 0, arm);
  g.userData = {
    arm, lamp, t: 0, night: false,
    red: mat('signalRed'), green: mat('signalGreen'),
    redLit: mat('#ff6a5a', { emissive: new THREE.Color('#ff3a2a'), emissiveIntensity: 1.3 }),
    greenLit: mat('#7fe08a', { emissive: new THREE.Color('#30ff60'), emissiveIntensity: 1.3 }),
  };
  return g;
}

export function react(obj, s) {
  if (s.dayPhase !== undefined) obj.userData.night = s.dayPhase !== 'day';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  const k = u.t % 12;
  const up = k < 1 ? k : k < 4 ? 1 : k < 5 ? 5 - k : 0;
  u.arm.rotation.z = up * 1.4;
  const open = up > 0.9;
  u.lamp.material = open ? (u.night ? u.greenLit : u.green) : (u.night ? u.redLit : u.red);
}
