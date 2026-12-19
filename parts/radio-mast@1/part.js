// Part: radio mast (radio-mast@1)
// 1×1 cells. A tall thin triangular lattice radio mast held up by guy wires, with two small dish antennas and a whip
// aerial on top, a fenced equipment cabin at its foot and red lights at the top and halfway that blink after dark.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'radio-mast',
  version: 1,
  footprint: [1, 1],
  maxHeight: 3.4,
  budget: 600,
  sizeAs: 'free',
  listens: ['dayPhase'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const steel = mat('#c9ccd0'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = true; return o; };
  put(box(0.3, 0.06, 0.3, mat('#c9c4ba')), 0, 0.03, 0);
  const mast = put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.0, 3, 6, true), steel), 0, 1.56, 0);
  mast.castShadow = true;
  for (const y of [0.8, 1.6, 2.4]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 3), dark), 0, y, 0);
  // Guy wires to three anchors
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.3, ax = Math.cos(a) * 0.45, az = Math.sin(a) * 0.45;
    const len = Math.hypot(ax, 2.0, az);
    const w = put(box(0.006, len, 0.006, mat('#8f9396')), ax / 2, 1.0, az / 2);
    w.lookAt(0, 2.0, 0);
    w.rotateX(Math.PI / 2);
    put(box(0.05, 0.05, 0.05, dark), ax, 0.025, az);
  }
  for (const [y, r] of [[2.0, 0], [2.4, Math.PI]]) {
    const d = put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.04, 8).rotateX(Math.PI / 2), steel), Math.sin(r) * 0.08, y, Math.cos(r) * 0.08);
    d.rotation.y = r;
  }
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.3, 4), dark), 0, 3.2, 0);
  put(box(0.3, 0.26, 0.22, mat('#7a8460')), 0.28, 0.19, -0.28); // cabin
  const lights = [put(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), mat('signalRed')), 0, 3.07, 0), put(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), mat('signalRed')), 0.07, 1.6, 0)];
  g.userData = { lights, t: 0, night: false, off: mat('signalRed'), on: mat('#ff5a4a', { emissive: new THREE.Color('#ff3a2a'), emissiveIntensity: 1.4 }) };
  return g;
}

export function react(obj, s) {
  if (s.dayPhase !== undefined) obj.userData.night = s.dayPhase !== 'day';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  const on = u.night && Math.floor(u.t * 1.2) % 2 === 0;
  for (const l of u.lights) l.material = on ? u.on : u.off;
}
