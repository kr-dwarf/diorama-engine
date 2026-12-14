// Part: gulls on mooring posts (gull-post@1)
// 1×1 cells. Three weathered wooden mooring posts at the quay edge, tied together with a sagging rope, with a gull
// sitting on top of each. Their wings lie tucked at their sides; now and then a gull stretches them out and flaps. At night and in rain they sit with their
// wings folded. Snow caps on the posts in winter. wood 0 brown, 1 grey weathered.
export const meta = {
  name: 'gull-post',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 700,
  params: {
    wood: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const WOODS = ['#7a5a3e', '#8e8a80'];
const POSTS = [[-0.26, 0.42, 0.1], [0.04, 0.52, -0.12], [0.3, 0.36, 0.14]];
const REST = -0.5, TUCK = 0.35;

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  const wood = mat(WOODS[Math.max(0, Math.min(1, Math.round(p.wood)))]);
  const white = mat('#f6f6f3'), grey = mat('#9ea4aa'), beak = mat('#e9a83a'), eye = mat('#202020');
  // Stone edge of the quay
  put(box(0.96, 0.04, 0.96, mat('#bdbab1')), 0, 0.02, 0).receiveShadow = true;
  const caps = [], wings = [];
  POSTS.forEach(([x, h, z], i) => {
    const post = put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, h, 8), wood), x, 0.04 + h / 2, z);
    post.castShadow = true;
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 8), mat('#5b4634')), x, 0.04 + h * 0.7, z);
    const cap = put(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.025, 8), mat('snow')), x, 0.05 + h, z);
    cap.visible = false;
    caps.push(cap);
    // The gull, facing a little out to sea
    const bird = new THREE.Group();
    bird.position.set(x, 0.04 + h, z);
    bird.rotation.y = 0.4 - i * 0.5;
    g.add(bird);
    put(box(0.07, 0.07, 0.15, white), 0, 0.05, 0, bird);
    put(box(0.05, 0.02, 0.06, grey), 0, 0.075, -0.09, bird);
    put(box(0.06, 0.06, 0.06, white), 0, 0.11, 0.07, bird);
    put(box(0.02, 0.015, 0.04, beak), 0, 0.105, 0.115, bird);
    for (const sx of [-1, 1]) put(box(0.005, 0.012, 0.012, eye), sx * 0.031, 0.12, 0.085, bird);
    for (const sx of [-1, 1]) put(box(0.01, 0.02, 0.01, beak), sx * 0.02, 0.005, 0.01, bird);
    for (const sx of [-1, 1]) {
      const hinge = put(new THREE.Group(), sx * 0.035, 0.07, -0.01, bird);
      put(box(0.14, 0.01, 0.07, grey), sx * 0.07, 0, 0, hinge);
      hinge.rotation.z = sx * REST;
      hinge.scale.x = TUCK;
      hinge.userData = { side: sx, phase: i * 1.7 };
      wings.push(hinge);
    }
  });
  // A sagging rope from post to post
  for (let i = 0; i < 2; i++) {
    const [ax, ah, az] = POSTS[i], [bx, bh, bz] = POSTS[i + 1];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const r = put(box(0.015, 0.015, len, mat('#d9c79a')), (ax + bx) / 2, 0.04 + Math.min(ah, bh) * 0.62, (az + bz) / 2);
    r.rotation.y = Math.atan2(dx, dz);
  }
  g.userData = { caps, wings, t: 0, still: false, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  for (const c of u.caps) c.visible = u.season === 'winter' || u.weather === 'snow';
  u.still = u.phase === 'night' || u.weather === 'rain' || u.weather === 'snow';
  if (u.still) for (const w of u.wings) { w.rotation.z = w.userData.side * REST; w.scale.x = TUCK; }
}

export function tick(obj, dt) {
  const u = obj.userData;
  if (u.still) return;
  u.t += dt;
  for (const w of u.wings) {
    // Each gull flaps for about a second out of every five
    const c = (u.t + w.userData.phase) % 5;
    const up = c < 1.2;
    w.rotation.z = w.userData.side * (up ? 0.1 + Math.sin(c * Math.PI * 4) * 0.45 : REST);
    w.scale.x = up ? 1 : TUCK;
  }
}
