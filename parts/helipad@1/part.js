// Part: helipad (helipad@1)
// 3×3 cells. A square concrete landing pad raised a little off the ground, a painted circle and a big plain cross
// mark in the middle (a shape only, no letter), a ring of edge lights, a windsock on a short mast at one corner and
// a fire cart beside the steps. The edge lights glow green after dark; snow covers the pad in winter.
export const meta = {
  name: 'helipad',
  version: 1,
  footprint: [3, 3],
  maxHeight: 1.0,
  budget: 900,
  sizeAs: 'free',
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const concrete = mat('#b9b6ae'), paint = mat('#f1efe8'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  put(box(2.6, 0.1, 2.6, concrete), 0, 0.05, 0).receiveShadow = true;
  const ring = put(new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 24).rotateX(-Math.PI / 2), mat('#e2b23c')), 0, 0.102, 0);
  for (const r of [0, Math.PI / 2]) put(box(1.0, 0.005, 0.18, paint), 0, 0.103, 0).rotation.y = r;
  // Steps on the front
  put(box(0.5, 0.05, 0.16, concrete), 0, 0.025, 1.38);
  // Edge lights all round
  const lights = [];
  for (let i = 0; i < 12; i++) {
    const side = Math.floor(i / 3), k = (i % 3) - 1;
    const [x, z] = [[k * 0.8, -1.25], [1.25, k * 0.8], [k * 0.8, 1.25], [-1.25, k * 0.8]][side];
    lights.push(put(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 6), mat('#4f8a5b')), x, 0.125, z));
  }
  // Windsock mast at the back-left corner
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.8, 6), dark), -1.15, 0.5, -1.15).castShadow = true;
  const sock = put(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.25, 8).rotateZ(Math.PI / 2), mat('#f07a2a')), -1.03, 0.85, -1.15);
  // Fire cart: a red tank on two wheels
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 8).rotateZ(Math.PI / 2), mat('#c8463b')), 1.0, 0.2, 1.38).castShadow = true;
  for (const sx of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 8).rotateZ(Math.PI / 2), dark), 1.0 + sx * 0.17, 0.06, 1.38);
  const snow = put(box(2.5, 0.02, 2.5, mat('snow')), 0, 0.11, 0);
  snow.castShadow = false;
  snow.visible = false;
  g.userData = {
    lights, sock, snow, ring, t: 0, wind: 0.5,
    off: mat('#4f8a5b'), on: mat('#7fe08a', { emissive: new THREE.Color('#40ff70'), emissiveIntensity: 1.2 }),
  };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) for (const l of u.lights) l.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.on : u.off;
  if (s.season !== undefined || s.weather !== undefined) { const c = s.season === 'winter' || s.weather === 'snow'; u.snow.visible = c; u.ring.visible = !c; }
  if (s.weather !== undefined) u.wind = s.weather === 'rain' || s.weather === 'snow' ? 1 : s.weather === 'fog' ? 0.1 : 0.5;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.sock.rotation.z = -(1 - u.wind) * 0.9 + Math.sin(u.t * 3) * 0.05 * u.wind;
}
