// Part: a buffer stop at the end of a track (buffer-stop@1)
// 1×1 cell. Set it just past the last rail cell, turned so its buffers face the track. A short stub of rails on
// sleepers and gravel ends in a steel frame with a red and white beam and two round buffers. A red lamp on top
// lights up after dark and in fog, and snow lies on the beam in winter.
export const meta = {
  name: 'buffer-stop',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 600,
  params: {},
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  const steel = mat('#4d5a63');

  // Gravel, sleepers and the end of the rails, coming in from the front (+z)
  put(box(0.8, 0.04, 1, mat('#8b8479')), 0, 0.02, 0);
  for (const z of [-0.25, 0.25]) put(box(0.62, 0.04, 0.12, mat('#6b5240')), 0, 0.06, z);
  for (const x of [-0.2, 0.2]) put(box(0.04, 0.05, 0.9, mat('#9aa0a6')), x, 0.105, 0.05);

  // The frame: two posts on the rails, braces back to the ground, and the beam across with its buffers
  for (const x of [-0.2, 0.2]) {
    put(box(0.07, 0.36, 0.07, steel), x, 0.13 + 0.18, -0.05);
    const brace = put(box(0.06, 0.06, 0.48, steel), x, 0.25, -0.24);
    brace.rotation.x = -0.62;
  }
  const beam = put(box(0.7, 0.14, 0.1, mat('#c8322c')), 0, 0.42, 0);
  beam.castShadow = true;
  for (const x of [-0.14, 0.14]) put(box(0.08, 0.142, 0.102, mat('#f4f2ec')), x, 0.42, 0);
  for (const x of [-0.2, 0.2]) {
    const buf = put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10).rotateX(Math.PI / 2), mat('#2e3236')), x, 0.42, 0.11);
    buf.castShadow = true;
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 10).rotateX(Math.PI / 2), mat('#c9ccce')), x, 0.42, 0.18);
  }
  const snow = put(box(0.68, 0.025, 0.1, mat('snow')), 0, 0.502, 0);
  snow.visible = false;

  // Red lamp on a short stalk
  put(box(0.04, 0.12, 0.04, steel), 0, 0.55, 0);
  put(box(0.12, 0.1, 0.08, mat('#2b2b2b')), 0, 0.66, 0);
  const lamp = new THREE.MeshStandardMaterial({ color: '#5a1b17', emissive: '#000000', roughness: 0.5, flatShading: true });
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 10).rotateX(Math.PI / 2), lamp), 0, 0.66, 0.045);

  g.userData.lamp = lamp;
  g.userData.snow = snow;
  g.userData.phase = 'day'; g.userData.season = 'summer'; g.userData.weather = 'clear';
  return g;
}

export function react(obj, state) {
  const u = obj.userData;
  if (state.dayPhase) u.phase = state.dayPhase;
  if (state.season) u.season = state.season;
  if (state.weather) u.weather = state.weather;
  const on = u.phase !== 'day' || u.weather === 'fog';
  u.lamp.color.set(on ? '#ff4a3a' : '#5a1b17');
  u.lamp.emissive.set(on ? '#ff4a3a' : '#000000');
  u.lamp.emissiveIntensity = on ? 1.6 : 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}
