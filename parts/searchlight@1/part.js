// Part: searchlight (searchlight@1)
// 1×1 cells. A big searchlight drum on a turning stand inside a low ring of sandbags. By day it points up and still;
// at dusk and night its lens glows and a pale beam sweeps slowly back and forth across the sky. Snow lies on the
// sandbags in winter.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'searchlight',
  version: 1,
  footprint: [1, 1],
  maxHeight: 2.4,
  budget: 1600,
  sizeAs: 'free',
  listens: ['dayPhase', 'season'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const olive = mat('#5f6b4a'), bag = mat('#b8a678'), dark = mat('metal');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  // Sandbag ring: short rounded bags laid in a circle
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    const b = put(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.16, 2, 6).rotateZ(Math.PI / 2), bag), Math.cos(a) * 0.38, 0.06, Math.sin(a) * 0.38);
    b.rotation.y = -a + Math.PI / 2;
    b.castShadow = true;
  }
  const snow = put(new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.05, 4, 12).rotateX(Math.PI / 2), mat('snow')), 0, 0.12, 0);
  snow.visible = false;
  // Stand and the turning yoke
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.3, 8), olive), 0, 0.15, 0).castShadow = true;
  const yoke = put(new THREE.Group(), 0, 0.3, 0);
  for (const sx of [-1, 1]) put(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.06), olive), sx * 0.17, 0.15, 0, yoke).castShadow = true;
  const head = put(new THREE.Group(), 0, 0.28, 0, yoke);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.28, 12), olive), 0, 0, 0, head).castShadow = true;
  const lens = put(new THREE.Mesh(new THREE.CircleGeometry(0.13, 12).rotateX(-Math.PI / 2), mat('#d9dcdf')), 0, 0.141, 0, head);
  put(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.015, 4, 12).rotateX(Math.PI / 2), dark), 0, 0.14, 0, head);
  const beamM = new THREE.MeshBasicMaterial({ color: '#fff8dc', transparent: true, opacity: 0.18, depthWrite: false });
  const beam = put(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.13, 1.6, 10, 1, true), beamM), 0, 0.94, 0, head);
  beam.visible = false;
  g.userData = { yoke, head, lens, beam, snow, t: 0, on: false, glass: mat('#d9dcdf'), lit: mat('#ffffff', { emissive: new THREE.Color('#fff6d8'), emissiveIntensity: 1.6 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) {
    u.on = s.dayPhase === 'dusk' || s.dayPhase === 'night';
    u.lens.material = u.on ? u.lit : u.glass;
    u.beam.visible = u.on;
    if (!u.on) { u.yoke.rotation.y = 0; u.head.rotation.x = 0; }
  }
  if (s.season !== undefined) u.snow.visible = s.season === 'winter';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  if (!u.on) return;
  u.yoke.rotation.y = Math.sin(u.t * 0.25) * 1.2;
  u.head.rotation.x = 0.35 + Math.sin(u.t * 0.4) * 0.15;
}
