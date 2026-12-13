// Part: a jangdokdae, the stone stand for crocks of soy sauce, bean paste and pepper paste (jangdokdae@1)
// 2×1 cells. A low stone stand with 3 to 6 brown earthenware crocks, big ones at the back.
// Each crock has a lid. Snow settles on the lids in winter.
export const meta = {
  name: 'jangdokdae',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1,
  budget: 2400,
  params: {
    jars: { type: 'number', min: 3, max: 6, default: 5 },
  },
  listens: ['season', 'weather'],
};

// Where each crock stands: x, z, size. The first ones are filled first.
const SPOTS = [[-0.5, -0.12, 1], [0.05, -0.12, 1], [0.6, -0.12, 0.95], [-0.25, 0.25, 0.7], [0.3, 0.25, 0.72], [0.75, 0.27, 0.6]];

function crockGeometry(THREE) {
  // Narrow foot, wide belly, narrow neck, a small lip
  const pts = [[0.001, 0], [0.11, 0], [0.16, 0.08], [0.2, 0.2], [0.19, 0.3], [0.14, 0.38], [0.11, 0.41], [0.12, 0.43], [0.001, 0.43]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 9);
}

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.9), mat('#a49e93'));
  stand.position.y = 0.06;
  stand.receiveShadow = true;
  g.add(stand);
  // Edge stones along the front
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.1), mat(i % 2 ? '#8f8b84' : '#9d988f'));
    s.position.set(-0.76 + i * 0.38, 0.04, 0.42);
    g.add(s);
  }
  const body = mat('#6b3f26', { roughness: 0.55 });
  const lidMat = mat('#5a3420', { roughness: 0.6 });
  const crock = crockGeometry(THREE);
  const lidGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.04, 9);
  const knobGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.04, 6);
  const snowGeo = new THREE.CylinderGeometry(0.12, 0.13, 0.03, 9);
  const snows = [];
  const n = Math.round(params.jars);
  for (let i = 0; i < n; i++) {
    const [x, z, s0] = SPOTS[i];
    const s = s0 * (0.93 + rng() * 0.07);
    const jar = new THREE.Group();
    jar.position.set(x, 0.12, z);
    jar.scale.set(s, s, s);
    jar.rotation.y = rng() * Math.PI;
    const m = new THREE.Mesh(crock, body);
    m.castShadow = true;
    jar.add(m);
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.position.y = 0.45;
    jar.add(lid);
    const knob = new THREE.Mesh(knobGeo, lidMat);
    knob.position.y = 0.49;
    jar.add(knob);
    const snow = new THREE.Mesh(snowGeo, mat('snow'));
    snow.position.y = 0.48;
    snow.visible = false;
    jar.add(snow);
    snows.push(snow);
    g.add(jar);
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
