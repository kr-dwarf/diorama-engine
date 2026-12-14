// Part: a village bird pole of the Joseon era, a sotdae (sotdae@1)
// 1×1 cell. A tall thin wooden pole in a small heap of stones, with one to three carved wooden birds on top,
// all looking the same way. Snow settles on the birds' backs in winter.
export const meta = {
  name: 'sotdae',
  version: 1,
  footprint: [1, 1],
  maxHeight: 2.6,
  budget: 1200,
  params: {
    birds: { type: 'number', min: 1, max: 3, default: 1 },
    height: { type: 'number', min: 1.6, max: 2.2, default: 2 },
  },
  listens: ['season', 'weather'],
};

function bird(THREE, wood, beakMat, snowMat, snows) {
  const b = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 6), wood);
  body.rotation.z = Math.PI / 2; // tail to the back (-x), chest to the front (+x)
  body.scale.set(1, 1, 0.8);
  body.position.y = 0.06;
  b.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.1, 5), wood);
  neck.position.set(-0.12, 0.1, 0);
  neck.rotation.z = 0.5;
  b.add(neck);
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), wood);
  head.position.set(-0.15, 0.16, 0);
  b.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 4), beakMat);
  beak.rotation.z = Math.PI / 2;
  beak.position.set(-0.21, 0.155, 0);
  b.add(beak);
  const snow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.06), snowMat);
  snow.position.set(0.02, 0.115, 0);
  snow.visible = false;
  b.add(snow);
  snows.push(snow);
  return b;
}

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const wood = mat('#8a7560');
  const beakMat = mat('#5a3d26');
  const H = params.height;

  // A small heap of stones holding the pole
  const heap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 0.16, 7), mat('#a49e93'));
  heap.position.y = 0.08;
  g.add(heap);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng() * 0.5;
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05 + rng() * 0.02, 0), mat('rock'));
    s.position.set(Math.cos(a) * 0.22, 0.06, Math.sin(a) * 0.22);
    g.add(s);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, H, 6), mat('#7d6b58'));
  pole.position.y = H / 2;
  pole.castShadow = true;
  g.add(pole);

  // Birds: one on the tip, or a short forked branch for two or three
  const snows = [];
  const snowMat = mat('snow');
  const n = Math.round(params.birds);
  const spots = n === 1 ? [[0, 0]] : n === 2 ? [[-0.13, 0], [0.13, 0]] : [[-0.16, 0], [0, 0.04], [0.16, 0]];
  if (n > 1) {
    for (const [z] of spots) {
      if (z === 0) continue;
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 5), mat('#7d6b58'));
      fork.position.set(0, H + 0.06, z / 2);
      fork.rotation.x = Math.atan2(z, 0.12);
      g.add(fork);
    }
  }
  for (const [z, dy] of spots) {
    const b = bird(THREE, wood, beakMat, snowMat, snows);
    b.position.set(0, H + (n > 1 && z !== 0 ? 0.13 : 0) + dy, z);
    b.rotation.y = (rng() - 0.5) * 0.15;
    b.scale.setScalar(1.3);
    g.add(b);
  }

  g.userData.snows = snows;
  g.userData.season = 'summer';
  g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const on = u.season === 'winter' || u.weather === 'snow';
  for (const s of u.snows) s.visible = on;
}
