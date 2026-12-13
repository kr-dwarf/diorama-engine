// Part: drying rack by the sea (net-rack@1)
// 2×1 cells. Two A-frames of poles hold a line with a fishing net hung over it and a second line of squid hung out to
// dry. The net and the squid sway with the wind, harder in rain and snow; when it rains the squid are taken in.
// Snow lies on the frame tops in winter.
// catch 0 squid and net, 1 net only.
export const meta = {
  name: 'net-rack',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.3,
  budget: 900,
  params: {
    catch: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['season', 'weather'],
};

const WIND = { clear: 0.6, cloudy: 1.0, rain: 1.8, snow: 1.5, fog: 0.3 };

export function build(ctx, p) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  const pole = mat('#8c6a4a');
  const TOP = 1.1, spread = 0.2, legLen = Math.hypot(TOP, spread), lean = Math.atan2(spread, TOP);
  // Two A-frames at the ends
  for (const x of [-0.85, 0.85]) for (const s of [-1, 1]) {
    const leg = at(box(0.05, legLen, 0.05, pole), x, TOP / 2, s * spread / 2);
    leg.rotation.x = -s * lean;
    leg.castShadow = true;
  }
  // Two lines between them: one high for the net, one lower at the back for the squid
  const rope = mat('#d8cfb8');
  at(box(1.74, 0.02, 0.02, rope), 0, TOP - 0.02, 0);
  const lowY = 0.82;
  const lowZ = -spread / 2 * (lowY / TOP) - 0.035;
  at(box(1.72, 0.02, 0.02, rope), 0, lowY, lowZ);
  // The net: a dark green sheet hung over the top line, swaying as one piece
  const netPivot = new THREE.Group();
  netPivot.position.set(0, TOP - 0.03, 0.02);
  g.add(netPivot);
  const net = at(box(1.4, 0.62, 0.02, mat('#3d6b56')), 0, -0.31, 0, netPivot);
  net.castShadow = true;
  for (let i = 0; i < 6; i++) at(new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), mat('#e2a43a')), -0.6 + i * 0.24, -0.62, 0.012, netPivot);
  // Squid hanging from the low line, each on its own pivot
  const squid = [];
  const squidGroup = new THREE.Group();
  g.add(squidGroup);
  if (Math.round(p.catch) === 0) {
    for (let i = 0; i < 9; i++) {
      const pv = new THREE.Group();
      pv.position.set(-0.76 + i * 0.19, lowY - 0.01, lowZ);
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 5), mat('#e9d2b4'));
      body.scale.z = 0.35;
      body.rotation.z = Math.PI;
      at(body, 0, -0.1, 0, pv);
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.012), mat('#d9b894'));
      at(legs, 0, -0.24, 0, pv);
      pv.userData.phase = rng() * Math.PI * 2;
      squidGroup.add(pv);
      squid.push(pv);
    }
  }
  // A basket on the ground and snow caps on the frame tops
  at(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.14, 8), mat('#a8834f')), 0.55, 0.07, 0.25);
  const snow = [];
  for (const x of [-0.85, 0.85]) {
    const sn = at(box(0.12, 0.04, 0.12, mat('snow')), x, TOP + 0.02, 0);
    sn.visible = false;
    snow.push(sn);
  }
  g.userData = { netPivot, squid, squidGroup, snow, wind: WIND.clear, season: 'summer', weather: 'clear', t: 0 };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.wind = WIND[u.weather] ?? WIND.clear;
  u.squidGroup.visible = u.weather !== 'rain' && u.weather !== 'snow';
  const on = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snow) m.visible = on;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  u.t += dt;
  u.netPivot.rotation.x = Math.sin(u.t * 1.7) * 0.06 * u.wind;
  for (const pv of u.squid) pv.rotation.x = Math.sin(u.t * 2.3 + pv.userData.phase) * 0.12 * u.wind;
}
