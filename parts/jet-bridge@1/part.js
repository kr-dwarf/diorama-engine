// Part: jet bridge (jet-bridge@1)
// 1×3 cells. The covered walkway that reaches from a terminal gate to a plane's door: a boxy grey tunnel with a
// glass strip along each side, a rotunda at the terminal end, a cab with a rubber hood at the far end, and a
// wheeled leg that holds it up. It swings slowly a little to meet the door. The inside lights glow at dusk and night.
// No lettering, numbers, logos or emblems.
export const meta = {
  name: 'jet-bridge',
  version: 1,
  footprint: [1, 3],
  maxHeight: 1.6,
  budget: 700,
  sizeAs: 'free',
  listens: ['dayPhase', 'season', 'weather'],
};

export function build(ctx) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const grey = mat('#b7bcc1'), dark = mat('metal'), hood = mat('#2b2f33');
  const put = (o, x, y, z, to = g) => { o.position.set(x, y, z); to.add(o); return o; };
  const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; return b; };
  // Rotunda at the back (-z): a round room on a column
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.9, 8), dark), 0, 0.45, -1.14);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.6, 12), grey), 0, 1.2, -1.14).castShadow = true;
  // The tunnel swings from the rotunda
  const arm = put(new THREE.Group(), 0, 0, -1.14);
  put(box(0.42, 0.5, 2.0, grey), 0, 1.18, 1.05, arm);
  const panes = [];
  for (const sx of [-1, 1]) panes.push(put(box(0.01, 0.16, 1.8, mat('glass')), sx * 0.215, 1.26, 1.05, arm));
  // Cab and rubber hood at the plane's end
  put(box(0.5, 0.56, 0.3, grey), 0, 1.18, 2.15, arm);
  put(box(0.44, 0.48, 0.06, hood), 0, 1.18, 2.33, arm);
  // Leg on two wheels under the far end
  for (const sx of [-1, 1]) {
    put(box(0.05, 0.86, 0.05, dark), sx * 0.14, 0.5, 1.7, arm);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10).rotateZ(Math.PI / 2), hood), sx * 0.14, 0.08, 1.7, arm);
  }
  put(box(0.34, 0.05, 0.08, dark), 0, 0.14, 1.7, arm);
  const snow = put(box(0.4, 0.02, 2.0, mat('snow')), 0, 1.44, 1.05, arm);
  snow.castShadow = false;
  snow.visible = false;
  g.userData = { arm, panes, snow, t: 0, glass: mat('glass'), lit: mat('glassLit', { emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.5 }) };
  return g;
}

export function react(obj, s) {
  const u = obj.userData;
  if (s.dayPhase !== undefined) for (const w of u.panes) w.material = s.dayPhase === 'dusk' || s.dayPhase === 'night' ? u.lit : u.glass;
  if (s.season !== undefined || s.weather !== undefined) u.snow.visible = s.season === 'winter' || s.weather === 'snow';
}

export function tick(obj, dt) {
  const u = obj.userData;
  u.t += dt;
  u.arm.rotation.y = Math.sin(u.t * 0.15) * 0.06;
}
