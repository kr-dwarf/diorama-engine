// Part: a Joseon-era water mill, a mulle-banga (watermill@1)
// 2×2 cells. A small mill house with a straw roof, a big wooden wheel at its side, and a wooden trough on posts
// that pours water over the top of the wheel into a stone basin. The wheel turns. In winter the water
// freezes, the wheel stops and snow lies on the roof.
export const meta = {
  name: 'watermill',
  version: 1,
  footprint: [2, 2],
  maxHeight: 2.2,
  budget: 2600,
  params: {
    speed: { type: 'number', min: 0.5, max: 1.5, default: 1 },
  },
  listens: ['season', 'weather'],
};

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wood = mat('#6b4a2e');
  const darkWood = mat('#5a3d26');
  const straw = mat('#c9ad6a');

  // Mill house: mud walls on a stone footing, a door at the front
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.12, 1.15), mat('#9d988f'));
  foot.position.set(-0.4, 0.06, 0.05);
  foot.receiveShadow = true;
  g.add(foot);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.7, 1.05), mat('#d8c7a4'));
  walls.position.set(-0.4, 0.12 + 0.35, 0.05);
  walls.castShadow = true;
  g.add(walls);
  for (const x of [-0.87, 0.07]) for (const z of [-0.47, 0.57]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), wood);
    post.position.set(x, 0.12 + 0.36, z);
    g.add(post);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.48, 0.03), darkWood);
  door.position.set(-0.4, 0.12 + 0.24, 0.59);
  g.add(door);

  // Straw gable roof: two slopes meeting at a ridge along z, with a rope ridge
  const slope = new THREE.BoxGeometry(0.66, 0.1, 1.3);
  for (const sx of [-1, 1]) {
    const s = new THREE.Mesh(slope, straw);
    s.position.set(-0.4 + sx * 0.27, 0.12 + 0.7 + 0.2, 0.05);
    s.rotation.z = -sx * 0.62;
    s.castShadow = true;
    g.add(s);
  }
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.34, 6), mat('#a88d52'));
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(-0.4, 0.12 + 0.7 + 0.42, 0.05);
  g.add(ridge);
  const snowGeo = new THREE.BoxGeometry(0.6, 0.04, 1.26);
  const snows = [];
  for (const sx of [-1, 1]) {
    const s = new THREE.Mesh(snowGeo, mat('snow'));
    s.position.set(-0.4 + sx * 0.26, 0.12 + 0.7 + 0.27, 0.05);
    s.rotation.z = -sx * 0.62;
    s.visible = false;
    g.add(s);
    snows.push(s);
  }

  // Stone basin under the wheel, with water in it
  const WX = 0.62, WY = 0.72, R = 0.62;
  const basin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 1.5), mat('#8f8b84'));
  basin.position.set(WX, 0.08, 0.1);
  basin.receiveShadow = true;
  g.add(basin);
  const pool = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 1.38), mat('water', { roughness: 0.3 }));
  pool.position.set(WX, 0.165, 0.1);
  g.add(pool);
  const ice = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 1.38), mat('#dfeef5', { roughness: 0.4 }));
  ice.position.set(WX, 0.17, 0.1);
  ice.visible = false;
  g.add(ice);

  // The wheel: two rims, spokes and paddles, on an axle into the house
  const wheel = new THREE.Group();
  wheel.position.set(WX, WY, 0.1);
  const rimGeo = new THREE.TorusGeometry(R - 0.03, 0.03, 4, 16);
  for (const dx of [-0.1, 0.1]) {
    const rim = new THREE.Mesh(rimGeo, wood);
    rim.rotation.y = Math.PI / 2;
    rim.position.x = dx;
    wheel.add(rim);
  }
  const spokeGeo = new THREE.BoxGeometry(0.03, 2 * (R - 0.05), 0.04);
  for (let i = 0; i < 4; i++) for (const dx of [-0.1, 0.1]) {
    const sp = new THREE.Mesh(spokeGeo, darkWood);
    sp.position.x = dx;
    sp.rotation.x = (i * Math.PI) / 4;
    wheel.add(sp);
  }
  const paddleGeo = new THREE.BoxGeometry(0.26, 0.12, 0.03);
  for (let i = 0; i < 12; i++) {
    const a = (i * 2 * Math.PI) / 12;
    const p = new THREE.Mesh(paddleGeo, wood);
    p.position.set(0, Math.cos(a) * (R - 0.05), Math.sin(a) * (R - 0.05));
    p.rotation.x = -a;
    wheel.add(p);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 6), darkWood);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);
  g.add(wheel);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 6), darkWood);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(WX - 0.3, WY, 0.1);
  g.add(axle);

  // Trough on two posts, coming from the back over the top of the wheel
  const TY = WY + R + 0.1;
  const trough = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.98), wood);
  trough.position.set(WX, TY, -0.48);
  g.add(trough);
  const stream = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.98), mat('water', { roughness: 0.3 }));
  stream.position.set(WX, TY + 0.045, -0.48);
  g.add(stream);
  for (const z of [-0.88, -0.45]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, TY - 0.04, 0.07), darkWood);
    post.position.set(WX + 0.15, (TY - 0.04) / 2, z);
    g.add(post);
  }
  // Water falling from the trough's end onto the wheel
  const fall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.04), mat('water', { roughness: 0.3, transparent: true, opacity: 0.75 }));
  fall.position.set(WX, TY - 0.06, 0.02);
  g.add(fall);

  const u = g.userData;
  u.wheel = wheel;
  u.speed = params.speed;
  u.water = [pool, stream, fall];
  u.ice = ice;
  u.snows = snows;
  u.season = 'summer'; u.weather = 'clear';
  u.turning = true;
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const frozen = u.season === 'winter';
  u.turning = !frozen;
  for (const w of u.water) w.visible = !frozen;
  u.ice.visible = frozen;
  const snowy = frozen || u.weather === 'snow';
  for (const s of u.snows) s.visible = snowy;
}

// The wheel turns slowly, driven by the water on its far side
export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u.turning) return;
  u.wheel.rotation.x = -t * 0.6 * u.speed;
}
