// Part: windsock (windsock@1)
// 1×1 cell. A tall thin mast with a cone-shaped sock in orange and white bands on a swivel at the top, on a small
// round base. The sock sways and turns in the wind: it stands out straight in rain and snow, flaps gently in clear
// weather and hangs nearly limp in fog. A small red light on top glows after dark.
export const meta = {
  name: 'windsock',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.0,
  budget: 400,
  listens: ['dayPhase', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const steel = mat('#8c9196'), orange = mat('#f07a2a'), white = mat('#f1efe8');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const light = new THREE.MeshStandardMaterial({ color: '#8a2a22', emissive: '#ff3a2a', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 10), mat('#bdb9b0')), 0, 0.02, 0).receiveShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.86, 6), steel), 0, 0.47, 0).castShadow = true;
  put(new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), light), 0, 0.915, 0);
  // The swivel turns the sock to the wind; the sock itself droops from it
  const swivel = put(new THREE.Group(), 0, 0.86, 0);
  const sock = put(new THREE.Group(), 0, 0, 0, swivel);
  put(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 4, 10).rotateY(Math.PI / 2), steel), 0.01, 0, 0, sock);
  // Five bands from the mouth to the tail, narrowing
  for (let i = 0; i < 5; i++) {
    const r0 = 0.045 - i * 0.006, r1 = r0 - 0.006;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 0.07, 8, 1, true).rotateZ(Math.PI / 2), i % 2 ? white : orange);
    band.material = band.material.clone(); band.material.side = THREE.DoubleSide;
    put(band, 0.045 + i * 0.07, 0, 0, sock).castShadow = true;
  }
  g.userData = { swivel, sock, light, t: 0, wind: 0.6, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  u.wind = u.weather === 'rain' || u.weather === 'snow' ? 1 : u.weather === 'fog' ? 0.1 : 0.6;
  u.light.emissiveIntensity = u.phase !== 'day' ? 1.4 : 0;
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  // Droops more in a light wind; swings gently about the wind's way
  u.sock.rotation.z = -(1 - u.wind) * 1.2 + Math.sin(u.t * 3.1) * 0.06 * u.wind;
  u.swivel.rotation.y = 0.6 + Math.sin(u.t * 0.4) * 0.3 * u.wind;
}
