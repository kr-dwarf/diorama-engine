// Part: drinking fountain (drinking-fountain@1)
// 1×1 cells. A park drinking fountain: a short cast-iron pillar on a round stone pad, a bowl on top with a small arc
// of water that sparkles, a lower bowl for dogs at its foot, and a lamp on a post beside it that glows after dark.
// The water stops in winter, when a little snow sits in the bowl.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'drinking-fountain',
  version: 1,
  footprint: [1, 1],
  maxHeight: 1.2,
  budget: 500,
  sizeAs: 'free',
  listens: ['dayPhase', 'season'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const iron = mat('#3f5a4c'), stone = mat('#c9c4ba');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 10), stone), 0, 0.025, 0).receiveShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.32, 8), iron), 0, 0.21, 0).castShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.07, 0.07, 10), iron), 0, 0.4, 0).castShadow = true;
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.05, 10), iron), 0.18, 0.075, 0.08).castShadow = true;
  const water = put(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 4, 8, Math.PI), mat('#bfe3f2', { emissive: new THREE.Color('#5fa3c8'), emissiveIntensity: 0.3 })), 0, 0.44, 0);
  const snow = put(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 10), mat('snow')), 0, 0.44, 0);
  snow.visible = false;
  // Lamp on a post
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.0, 6), mat('metal')), -0.3, 0.5, -0.25).castShadow = true;
  const lamp = put(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat('lampGlow')), -0.3, 1.04, -0.25);
  g.userData = { water, snow, lamp, t: 0, off: mat('lampGlow'), on: mat('#fff4c8', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 1.2 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) u.lamp.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.on : u.off;
  if (s.season !== undefined) { u.water.visible = s.season !== 'winter'; u.snow.visible = s.season === 'winter'; }
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.water.scale.y = 1 + Math.sin(u.t * 9) * 0.08;
}
