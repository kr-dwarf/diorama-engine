// Part: highway sign (highway-sign@1)
// 2×1 cells. A big roadside direction board on two steel posts: a green panel with a white border and two white
// arrows (straight on, and bearing right to an exit), with a row of small lamps under the panel that light it at
// night. Only arrows, no words, numbers or symbols. color 0 green, 1 blue.
export const meta = {
  name: 'highway-sign',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.3,
  budget: 600,
  params: {
    color: { type: 'number', min: 0, max: 1, default: 0 },
  },
  listens: ['dayPhase', 'weather'],
};

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const panel = mat(Math.round(p.color || 0) === 1 ? '#2a5a9a' : '#2f6e4a', { roughness: 0.5 });
  const white = mat('#f4f4f0', { roughness: 0.4 }), steel = mat('#8d9398', { roughness: 0.5, metalness: 0.4 });
  const add = (geo, m, x, y, z, rz = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.z = rz; me.castShadow = true; me.receiveShadow = true; g.add(me); return me; };
  for (const x of [-0.7, 0.7]) {
    add(new THREE.BoxGeometry(0.14, 0.04, 0.14), mat('#a9a49b'), x, 0.02, 0);
    add(new THREE.CylinderGeometry(0.035, 0.04, 1.28, 8), steel, x, 0.64, 0);
  }
  // The panel and its border, facing +z
  add(new THREE.BoxGeometry(1.8, 0.62, 0.05), panel, 0, 0.95, 0.06);
  for (const [w, h, x, y] of [[1.74, 0.025, 0, 1.235], [1.74, 0.025, 0, 0.665], [0.025, 0.55, -0.87, 0.95], [0.025, 0.55, 0.87, 0.95]]) add(new THREE.BoxGeometry(w, h, 0.01), white, x, y, 0.09);
  // Arrow straight on (left) and arrow bearing right (right)
  add(new THREE.BoxGeometry(0.06, 0.26, 0.01), white, -0.45, 0.9, 0.09);
  add(new THREE.ConeGeometry(0.09, 0.12, 3), white, -0.45, 1.09, 0.09);
  add(new THREE.BoxGeometry(0.06, 0.16, 0.01), white, 0.35, 0.84, 0.09);
  add(new THREE.BoxGeometry(0.06, 0.18, 0.01), white, 0.42, 1.0, 0.09, -0.7);
  add(new THREE.ConeGeometry(0.09, 0.12, 3), white, 0.51, 1.1, 0.09, -0.7);
  // Lamps under the panel on short arms
  const lampMat = new THREE.MeshStandardMaterial({ color: '#e9e3cf', emissive: '#fff1c4', emissiveIntensity: 0, roughness: 0.4, flatShading: true });
  for (const x of [-0.5, 0, 0.5]) {
    add(new THREE.BoxGeometry(0.03, 0.03, 0.18), steel, x, 0.64, 0.17);
    add(new THREE.BoxGeometry(0.14, 0.03, 0.05), lampMat, x, 0.62, 0.26);
  }
  g.userData = { lampMat, phase: 'day', weather: 'clear' };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase) u.phase = s.dayPhase;
  if (s.weather) u.weather = s.weather;
  u.lampMat.emissiveIntensity = u.phase !== 'day' || u.weather === 'fog' ? 1.6 : 0;
}
