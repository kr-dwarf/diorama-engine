// Part: delivery drone pad (drone-pad@1)
// 1×1 cell. A round landing pad on a short post with a ring of edge lights, and a small four-rotor delivery drone
// with a parcel box under it. In clear, cloudy or snowy weather the drone lifts off now and then, hovers with its
// rotors spinning and lands again; in rain and fog it stays on the pad. The edge lights glow after dark.
export const meta = {
  name: 'drone-pad',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.4,
  budget: 900,
  params: {},
  listens: ['dayPhase', 'weather'],
};

const PAD = 0.46;

export function build(ctx) {
  const { THREE, mat, rng } = ctx;
  const g = new THREE.Group();
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (o, x, y, z, parent = g) => { o.position.set(x, y, z); parent.add(o); return o; };
  // Post and pad with a painted ring
  at(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.06, 10), mat('metal')), 0, 0.03, 0);
  at(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, PAD - 0.1, 8), mat('#b9bdc2')), 0, 0.06 + (PAD - 0.1) / 2, 0);
  const pad = at(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.4, 0.06, 16), mat('#3a3f45')), 0, PAD - 0.03, 0);
  pad.castShadow = true;
  pad.receiveShadow = true;
  at(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.02, 4, 20).rotateX(Math.PI / 2), mat('#f2c94c')), 0, PAD + 0.005, 0);
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#cfe6ff', emissive: '#7fd6ff', emissiveIntensity: 0, roughness: 0.3, flatShading: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    at(box(0.04, 0.025, 0.04, edgeMat), Math.cos(a) * 0.4, PAD + 0.01, Math.sin(a) * 0.4);
  }
  // The drone: a body, four arms with rotors, landing legs and a parcel box
  const drone = new THREE.Group();
  drone.position.set(0, PAD, 0);
  g.add(drone);
  const LEG = 0.1;
  for (const sx of [-1, 1]) at(box(0.02, LEG, 0.2, mat('#2b2f33')), sx * 0.09, LEG / 2, 0, drone);
  at(box(0.16, 0.08, 0.14, mat('#d9a441')), 0, LEG + 0.04 - 0.02, 0, drone);
  const bodyY = LEG + 0.08 + 0.03;
  at(box(0.2, 0.06, 0.2, mat('#eef0ee')), 0, bodyY, 0, drone).castShadow = true;
  const rotors = [];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const arm = at(box(0.2, 0.025, 0.025, mat('#2b2f33')), sx * 0.13, bodyY, sz * 0.13, drone);
    arm.rotation.y = sx * sz > 0 ? -Math.PI / 4 : Math.PI / 4;
    at(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 6), mat('#2b2f33')), sx * 0.2, bodyY + 0.03, sz * 0.2, drone);
    const rotor = at(box(0.18, 0.008, 0.025, mat('#8e9296')), sx * 0.2, bodyY + 0.058, sz * 0.2, drone);
    rotors.push(rotor);
  }
  g.userData = { drone, rotors, edgeMat, base: PAD, lift: 0, t: rng() * 20, grounded: false, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  u.grounded = u.weather === 'rain' || u.weather === 'fog';
  u.edgeMat.emissiveIntensity = u.phase !== 'day' || u.grounded ? 1.2 : 0;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  // A 20-second cycle: rest, rise, hover, come down
  const c = u.t % 20;
  let want = 0;
  if (!u.grounded) want = c < 6 ? 0 : c < 9 ? (c - 6) / 3 : c < 16 ? 1 : c < 19 ? (19 - c) / 3 : 0;
  u.lift += (want - u.lift) * Math.min(1, dt * 3);
  const h = u.lift * 0.6 + (u.lift > 0.05 ? Math.sin(u.t * 2.4) * 0.03 * u.lift : 0);
  u.drone.position.y = u.base + h;
  const spin = u.lift > 0.02 || want > 0 ? 30 : 0;
  for (const r of u.rotors) r.rotation.y += dt * spin;
}
