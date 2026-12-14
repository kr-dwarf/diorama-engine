// Part: a Joseon-era treadle mill for husking grain, a didil-banga (treadle-mill@1)
// 2×1 cells. A long wooden beam on a pivot: treading on its forked tail lifts the pestle at its head,
// which drops into a stone mortar. A small straw shed may stand over it. The beam works by day and
// rests at night and in rain or snow. Snow lies on the shed roof in winter.
export const meta = {
  name: 'treadle-mill',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.6,
  budget: 1800,
  params: {
    shed: { type: 'number', min: 0, max: 1, default: 1 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

const PX = -0.15, PY = 0.32; // the pivot

export function build(ctx, params) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const wood = mat('#7a5534');
  const old = mat('#5a3d26');

  // Packed earth floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 0.84), mat('#a58a66'));
  floor.position.y = 0.02;
  floor.receiveShadow = true;
  g.add(floor);

  // Stone mortar with a dark hollow
  const mortar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.16, 8), mat('#8f8b84'));
  mortar.position.set(0.6, 0.04 + 0.08, 0);
  g.add(mortar);
  const hollow = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.01, 8), mat('#3a332c'));
  hollow.position.set(0.6, 0.205, 0);
  g.add(hollow);

  // Two pivot posts with a cross bar
  for (const z of [-0.13, 0.13]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, PY + 0.06, 0.07), old);
    post.position.set(PX, 0.04 + (PY + 0.02) / 2, z);
    g.add(post);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 6), old);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(PX, PY, 0);
  g.add(bar);

  // The beam, its forked tail and the pestle, turning together about the pivot
  const arm = new THREE.Group();
  arm.position.set(PX, PY, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.09), wood);
  beam.position.set(0.4, 0.04, 0);
  arm.add(beam);
  for (const s of [-1, 1]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.07), wood);
    prong.position.set(-0.36, 0.035, s * 0.11);
    prong.rotation.y = s * 0.28;
    arm.add(prong);
  }
  const pestle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.3, 6), old);
  pestle.position.set(0.75, -0.08, 0);
  arm.add(pestle);
  g.add(arm);

  // Straw shed on four posts, lower at the back
  const snows = [];
  if (Math.round(params.shed) === 1) {
    for (const x of [-0.85, 0.85]) for (const [z, h] of [[-0.36, 1.05], [0.36, 1.3]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.07), old);
      post.position.set(x, h / 2, z);
      g.add(post);
    }
    const tilt = Math.atan2(0.25, 0.72);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.12, 0.96), mat('#c9ad6a'));
    roof.position.set(0, 1.18 + 0.06, 0);
    roof.rotation.x = -tilt;
    roof.castShadow = true;
    g.add(roof);
    const snow = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 0.9), mat('snow'));
    snow.position.set(0, 1.18 + 0.14, 0);
    snow.rotation.x = -tilt;
    snow.visible = false;
    g.add(snow);
    snows.push(snow);
  }

  const u = g.userData;
  u.arm = arm;
  u.snows = snows;
  u.phase = 'day'; u.season = 'summer'; u.weather = 'clear';
  u.working = true;
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.working = u.phase !== 'night' && u.weather !== 'rain' && u.weather !== 'snow';
  if (!u.working) u.arm.rotation.z = 0;
  for (const s of u.snows) s.visible = u.season === 'winter' || u.weather === 'snow';
}

// Tread: the head rises slowly, then drops into the mortar
export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u.working) return;
  const k = (t / 1.6) % 1;
  const up = k < 0.7 ? k / 0.7 : 1 - (k - 0.7) / 0.3 * 1;
  u.arm.rotation.z = 0.22 * Math.sin(up * Math.PI / 2);
}
