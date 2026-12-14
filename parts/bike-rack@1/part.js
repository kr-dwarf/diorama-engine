// Part: a covered bicycle rack by a station (bike-rack@1)
// 2×1 cells. A concrete pad, a low steel rack rail, a light sloping roof on two posts at the back and a row of
// parked bicycles. 'bikes' says how many of the six places are taken; which places, and the frame colors, vary
// from copy to copy. Snow lies on the roof in winter.
export const meta = {
  name: 'bike-rack',
  version: 1,
  footprint: [2, 1],
  maxHeight: 0.8,
  budget: 1800,
  params: {
    bikes: { type: 'number', min: 2, max: 6, default: 4 },
  },
  listens: ['season', 'weather'],
};

const FRAMES = ['#c8322c', '#2f6d8f', '#2b2b2b', '#e8e4da', '#4b7a4a', '#d29a2b'];

function bike(ctx, color) {
  const { THREE, mat } = ctx;
  const b = new THREE.Group();
  const tyre = mat('#2a2a2a');
  const wheelGeo = new THREE.TorusGeometry(0.085, 0.012, 4, 10).rotateY(Math.PI / 2);
  for (const z of [-0.13, 0.13]) {
    const w = new THREE.Mesh(wheelGeo, tyre);
    w.position.set(0, 0.098, z);
    b.add(w);
  }
  const frame = mat(color);
  const tube = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.24), frame);
  tube.position.set(0, 0.17, 0);
  b.add(tube);
  const seatPost = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.02), frame);
  seatPost.position.set(0, 0.22, -0.07);
  b.add(seatPost);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.015, 0.07), tyre);
  seat.position.set(0, 0.275, -0.075);
  b.add(seat);
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.02), frame);
  stem.position.set(0, 0.225, 0.1);
  b.add(stem);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.015, 0.015), mat('#9aa0a6'));
  bar.position.set(0, 0.29, 0.1);
  b.add(bar);
  return b;
}

export function build(ctx, params) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const steel = mat('#6f777c');

  const pad = put(box(2, 0.04, 1, mat('#bdb8ad')), 0, 0.02, 0);
  pad.receiveShadow = true;
  for (const x of [-0.85, 0, 0.85]) put(box(0.04, 0.16, 0.04, steel), x, 0.12, -0.2);
  put(box(1.76, 0.03, 0.03, steel), 0, 0.2, -0.2);

  // Roof on two posts at the back, sloping down to the front
  for (const x of [-0.85, 0.85]) put(box(0.05, 0.66, 0.05, steel), x, 0.04 + 0.33, -0.44);
  const roof = put(box(1.96, 0.03, 0.72, mat('#9cc4c8')), 0, 0.68, -0.14);
  roof.rotation.x = 0.16;
  roof.castShadow = true;
  const snow = put(box(1.92, 0.025, 0.7, mat('snow')), 0, 0.705, -0.14);
  snow.rotation.x = 0.16;
  snow.visible = false;

  // Bicycles in some of the six places
  const places = [0, 1, 2, 3, 4, 5];
  for (let i = places.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [places[i], places[j]] = [places[j], places[i]]; }
  const n = Math.max(2, Math.min(6, Math.round(params.bikes)));
  for (const k of places.slice(0, n)) {
    const b = bike(ctx, FRAMES[Math.floor(rng() * FRAMES.length)]);
    b.position.set(-0.75 + k * 0.3, 0.04, 0.0);
    g.add(b);
  }

  g.userData.snow = snow;
  g.userData.season = 'summer'; g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
