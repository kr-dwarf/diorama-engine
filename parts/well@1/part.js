// Part: village well (well@1)
// 1×1 cell. A round stone well with two wooden posts, a small shingle roof, a crank and a hanging bucket.
// Snow lies on the roof and the rim in winter.
export const meta = {
  name: 'well',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.4,
  budget: 700,
  params: {},
  listens: ['season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const wood = mat('#6e5038');
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.4, 12, 1, true), mat('#9c988f'));
  rim.position.y = 0.2;
  rim.material = rim.material.clone();
  rim.material.side = THREE.DoubleSide;
  rim.castShadow = true;
  g.add(rim);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 5, 12), mat('#8a867d'));
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.4;
  g.add(lip);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 12), mat('water'));
  water.position.y = 0.16;
  g.add(water);
  for (const x of [-0.3, 0.3]) {
    const post = box(0.06, 0.82, 0.06, wood);
    post.position.set(x, 0.4 + 0.41, 0);
    g.add(post);
  }
  const crank = box(0.64, 0.05, 0.05, wood);
  crank.position.y = 1.0;
  g.add(crank);
  const handle = box(0.03, 0.12, 0.03, mat('metal'));
  handle.position.set(0.34, 0.95, 0);
  g.add(handle);
  const rope = box(0.012, 0.38, 0.012, mat('#c9b48a'));
  rope.position.y = 1.0 - 0.21;
  g.add(rope);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.1, 8), wood);
  bucket.position.y = 0.55;
  g.add(bucket);
  const roof = [];
  for (const s of [-1, 1]) {
    const r = box(0.82, 0.04, 0.4, mat('#5f4a3a'));
    r.position.set(0, 1.27 - 0.05, s * 0.15);
    r.rotation.x = s * 0.62;
    r.castShadow = true;
    g.add(r);
    const sn = box(0.78, 0.03, 0.36, mat('snow'));
    sn.position.set(0, 1.27 - 0.02, s * 0.15);
    sn.rotation.x = s * 0.62;
    sn.visible = false;
    g.add(sn);
    roof.push(sn);
  }
  const ridge = box(0.82, 0.06, 0.06, wood);
  ridge.position.y = 1.25;
  g.add(ridge);
  const lipSnow = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 4, 12), mat('snow'));
  lipSnow.rotation.x = Math.PI / 2;
  lipSnow.position.y = 0.44;
  lipSnow.visible = false;
  g.add(lipSnow);
  roof.push(lipSnow);
  g.userData = { snow: roof, season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  const on = u.season === 'winter' || u.weather === 'snow';
  for (const m of u.snow) m.visible = on;
}
