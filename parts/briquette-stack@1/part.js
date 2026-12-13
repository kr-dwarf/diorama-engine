// Part: coal briquette stack (briquette-stack@1)
// 1×1 cells. Round coal briquettes stacked in rows under a small lean-to roof of planks, the way homes kept their
// winter fuel. A few spent gray briquettes lie beside the stack. Snow on the roof in winter.
export const meta = {
  name: 'briquette-stack',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.9,
  budget: 1400,
  params: {
    rows: { type: 'number', min: 2, max: 4, default: 3 },
  },
  listens: ['season', 'weather'],
};

export function build(ctx, p) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const rows = Math.max(2, Math.min(4, Math.round(p.rows)));
  const R = 0.07, Hb = 0.1;
  const coal = mat('#2a2a2c');
  const ash = mat('#bdb8ae');
  const geo = new THREE.CylinderGeometry(R, R, Hb, 8);
  const base = box(0.72, 0.04, 0.4, mat('#8d8a84'));
  base.position.set(0, 0.02, -0.15);
  g.add(base);
  // Stack: columns of briquettes, `rows` high, three deep and four across
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < rows; k++) {
    const b = new THREE.Mesh(geo, coal);
    b.position.set(-0.24 + i * 0.16, 0.04 + Hb / 2 + k * Hb, -0.24 + j * 0.16);
    b.rotation.y = rng() * 0.5;
    g.add(b);
  }
  // Spent briquettes beside the stack
  for (const [x, z, k] of [[0.3, 0.22, 0], [0.16, 0.26, 0], [0.24, 0.24, 1]]) {
    const b = new THREE.Mesh(geo, ash);
    b.position.set(x, Hb / 2 + k * Hb, z);
    g.add(b);
  }
  // Lean-to roof of planks on two posts at the front and resting on the stack at the back
  const roofY = 0.04 + rows * Hb + 0.12;
  for (const sx of [-1, 1]) {
    const post = box(0.04, roofY, 0.04, mat('bark'));
    post.position.set(sx * 0.36, roofY / 2, 0.06);
    g.add(post);
    const backPost = box(0.04, roofY + 0.06, 0.04, mat('bark'));
    backPost.position.set(sx * 0.36, (roofY + 0.06) / 2, -0.36);
    g.add(backPost);
  }
  const roof = box(0.8, 0.04, 0.5, mat('#7d6a52'));
  roof.position.set(0, roofY + 0.04, -0.15);
  roof.rotation.x = 0.12;
  g.add(roof);
  const snow = box(0.76, 0.04, 0.46, mat('snow'));
  snow.position.set(0, roofY + 0.08, -0.15);
  snow.rotation.x = 0.12;
  snow.visible = false;
  g.add(snow);
  g.userData = { snow, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
