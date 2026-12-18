// Part: obstacle course (obstacle-course@1)
// 3×1 cells. A training course on a strip of packed earth: a row of tyres to step through, a low wooden wall to climb,
// a balance beam on posts and a frame with hanging climbing ropes. No sign, number or lettering. Soldiers train here
// (does 'work', jobs: soldier): two of them work the course in their hours. The ropes sway in wind and rain.
// Snow lies on the wall, the beam and the frame in winter.
export const meta = {
  name: 'obstacle-course',
  version: 1,
  footprint: [3, 1],
  maxHeight: 0.85,
  budget: 1200,
  listens: ['season', 'weather'],
  does: ['work'],
  jobs: ['soldier'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const earth = mat('#b8a47e'), wood = mat('#9c7b52'), dark = mat('#5f4a32'), tyre = mat('#25282b'), rope = mat('#d8c8a0');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  put(box(2.96, 0.02, 0.94, earth), 0, 0.01, 0).receiveShadow = true;
  // Tyres in two staggered rows
  for (let i = 0; i < 4; i++) for (const r of [0, 1]) {
    const t = put(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.03, 4, 8), tyre), -1.3 + i * 0.16 + r * 0.08, 0.05, -0.12 + r * 0.2);
    t.rotation.x = Math.PI / 2;
  }
  // A climbing wall with a step
  put(box(0.08, 0.5, 0.7, wood), -0.45, 0.27, 0).castShadow = true;
  for (const sz of [-1, 1]) put(box(0.12, 0.54, 0.06, dark), -0.45, 0.29, sz * 0.36);
  put(box(0.14, 0.03, 0.5, dark), -0.55, 0.16, 0);
  // A balance beam on three posts
  put(box(0.9, 0.05, 0.06, wood), 0.25, 0.32, -0.25).castShadow = true;
  for (const x of [-0.15, 0.25, 0.65]) put(box(0.05, 0.3, 0.05, dark), x, 0.16, -0.25);
  // A frame with three hanging ropes
  for (const sz of [-1, 1]) put(box(0.05, 0.75, 0.05, dark), 1.15, 0.39, sz * 0.32);
  put(box(0.06, 0.05, 0.72, wood), 1.15, 0.78, 0);
  const ropes = [];
  for (let i = 0; i < 3; i++) {
    const hang = put(new THREE.Group(), 1.15, 0.76, -0.2 + i * 0.2);
    put(box(0.02, 0.55, 0.02, rope), 0, -0.275, 0, hang);
    ropes.push(hang);
  }
  const snow = new THREE.Group();
  for (const [x, y, z, w, d] of [[-0.45, 0.53, 0, 0.1, 0.7], [0.25, 0.355, -0.25, 0.9, 0.06], [1.15, 0.81, 0, 0.07, 0.72]]) {
    const s = box(w, 0.015, d, mat('#f4f6f8'));
    s.position.set(x, y, z);
    snow.add(s);
  }
  snow.visible = false;
  g.add(snow);
  g.userData = { ropes, snow, t: 0, wind: 0.3, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
  u.wind = u.weather === 'rain' || u.weather === 'snow' ? 1 : 0.3;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.ropes.forEach((r, i) => { r.rotation.x = Math.sin(u.t * 1.6 + i * 1.3) * 0.08 * u.wind; });
}
