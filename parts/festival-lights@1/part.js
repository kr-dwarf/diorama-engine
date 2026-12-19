// Part: festival lights (festival-lights@1)
// 2×1 cells. Two slim poles in small planters, with a string of little flags and bulbs swung between them. On ordinary days only the
// bare poles and a plain line stand there; while a festival is on (the 'festival' signal) the coloured flags go up
// and the bulbs glow after dark, twinkling. No lettering or emblems, plain colours only.
export const meta = {
  name: 'festival-lights',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.3,
  budget: 800,
  sizeAs: 'free',
  listens: ['festival', 'dayPhase'],
};

const FLAGS = ['#e8505b', '#f2b233', '#4f8fd0', '#62b85a', '#c06fd0'];

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const pole = mat('#5a5f64');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  for (const sx of [-1, 1]) {
    // A small planter holds each pole
    put(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.4), mat('#c9c4ba')), sx * 0.8, 0.07, 0).castShadow = true;
    put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), mat('leafA')), sx * 0.8 - 0.08, 0.18, 0.08);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.2, 6), pole), sx * 0.85, 0.63, 0).castShadow = true;
  }
  // The line sags in the middle: short pieces along a curve
  const N = 10, sag = y => 1.18 - 0.2 * (1 - y * y);
  const line = [];
  for (let i = 0; i < N; i++) {
    const a = -1 + (2 * i + 1) / N, x = a * 0.85;
    const seg = put(new THREE.Mesh(new THREE.BoxGeometry(1.7 / N + 0.01, 0.008, 0.008), mat('#2b2f33')), x, sag(a), 0);
    seg.rotation.z = Math.atan(0.4 * a * 0.2 / 0.85 * 5) * 0.2;
    line.push(seg);
  }
  const flags = new THREE.Group(), bulbs = [];
  g.add(flags);
  for (let i = 0; i < N - 1; i++) {
    const a = -1 + (2 * i + 2) / N, x = a * 0.85;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.11, 3).rotateX(Math.PI), mat(FLAGS[i % FLAGS.length]));
    f.position.set(x, sag(a) - 0.06, 0);
    flags.add(f);
    bulbs.push(put(new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), mat('lampGlow')), x + 0.085, sag(a + 0.1) - 0.025, 0));
  }
  flags.visible = false;
  for (const b of bulbs) b.visible = false;
  g.userData = { flags, bulbs, t: 0, on: false, night: false, off: mat('lampGlow'), lit: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1.4 }), dim: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.5 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.festival !== undefined) u.on = !!s.festival;
  if (s.dayPhase !== undefined) u.night = s.dayPhase === 'dusk' || s.dayPhase === 'night';
  u.flags.visible = u.on;
  for (const b of u.bulbs) { b.visible = u.on; b.material = u.night ? u.lit : u.off; }
}

export function tick(obj, dt) {
  const u = obj.userData;
  if (!u.on || !u.night) return;
  u.t += dt;
  const k = Math.floor(u.t * 3);
  u.bulbs.forEach((b, i) => { b.material = (i + k) % 3 === 0 ? u.dim : u.lit; });
}
