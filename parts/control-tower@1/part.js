// Part: control tower (control-tower@1)
// 1×1 cell. A slim airport control tower: a round concrete shaft on a low base, a wide cab of sloped green-tinted
// glass at the top under a flat roof, and a small radar on the roof that turns all the time. A red light on top
// blinks after dark and in fog or rain; the cab glows. No sign, logo or lettering. Ground crew work here
// (does 'work', jobs: ground). Snow on the roof in winter.
export const meta = {
  name: 'control-tower',
  version: 1,
  footprint: [1, 1],
  maxHeight: 3.2,
  budget: 900,
  listens: ['dayPhase', 'season', 'weather'],
  does: ['work'],
  jobs: ['ground'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const concrete = mat('#cfcac0'), dark = mat('#3a3d42'), white = mat('#eef0f1');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const cyl = (r0, r1, h, m, n = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m);
  const cabGlass = new THREE.MeshStandardMaterial({ color: '#4f7a72', emissive: '#d8f0e0', emissiveIntensity: 0, roughness: 0.2, flatShading: true });
  const beacon = new THREE.MeshStandardMaterial({ color: '#8a2a22', emissive: '#ff3a2a', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.9), concrete), 0, 0.1, 0).castShadow = true;
  put(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 0.06), dark), 0, 0.1, 0.45); // door
  put(cyl(0.2, 0.26, 2.0, concrete), 0, 1.2, 0).castShadow = true;
  put(cyl(0.38, 0.22, 0.2, concrete, 8), 0, 2.3, 0).castShadow = true; // flare under the cab
  put(cyl(0.44, 0.36, 0.34, cabGlass, 8), 0, 2.57, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * Math.PI * 2;
    put(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.36, 0.025), white), Math.sin(a) * 0.39, 2.57, Math.cos(a) * 0.39);
  }
  put(cyl(0.48, 0.48, 0.06, white, 8), 0, 2.77, 0).castShadow = true;
  const snow = put(cyl(0.47, 0.47, 0.015, mat('#f4f6f8'), 8), 0, 2.81, 0);
  snow.visible = false;
  // Radar on a short mast, turning
  put(cyl(0.025, 0.025, 0.18, dark, 6), 0, 2.89, 0);
  const radar = put(new THREE.Group(), 0, 2.98, 0);
  put(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.04), white), 0, 0, 0.03, radar);
  put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), dark), 0, 0, -0.01, radar);
  put(cyl(0.025, 0.025, 0.05, beacon, 6), 0.14, 0.06, -0.02, radar);
  put(new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), beacon), 0, 3.12, 0);
  put(cyl(0.012, 0.012, 0.12, dark, 4), 0, 3.06, 0);
  g.userData = { radar, cabGlass, beacon, snow, t: 0, on: false, phase: 'day', season: 'summer', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.season) u.season = s.season;
  if (s.weather) u.weather = s.weather;
  u.on = u.phase !== 'day' || u.weather === 'fog' || u.weather === 'rain';
  u.cabGlass.emissiveIntensity = u.on ? 0.8 : 0;
  if (!u.on) u.beacon.emissiveIntensity = 0;
  u.snow.visible = u.season === 'winter' || u.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.radar.rotation.y += dt * 1.2;
  if (u.on) u.beacon.emissiveIntensity = u.t % 1.5 < 0.4 ? 1.8 : 0.1;
}
