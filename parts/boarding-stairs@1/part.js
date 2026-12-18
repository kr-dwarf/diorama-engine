// Part: boarding stairs (boarding-stairs@1)
// 1×1 cell. A set of mobile boarding stairs on a small wheeled base: a steep flight of steps with hand rails, a
// little platform with a canopy at the top for the plane's door, and a low cab at the back. No logo, number or
// lettering. color 0 white, 1 yellow, 2 grey blue.
export const meta = {
  name: 'boarding-stairs',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.8,
  budget: 600,
  params: {
    color: { type: 'number', min: 0, max: 2, default: 0 },
  },
};

const COLORS = ['#eef0f1', '#e8c040', '#7f97ad'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const paint = mat(COLORS[Math.max(0, Math.min(2, Math.round(p.color || 0)))]);
  const steel = mat('#8c9196'), tyre = mat('#25282b'), dark = mat('#34404c');
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); o.castShadow = true; return o; };
  // Wheeled base along z, the stairs climbing toward +z
  put(box(0.36, 0.08, 0.86, paint), 0, 0.13, 0);
  for (const sx of [-1, 1]) for (const z of [-0.3, 0.3]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10).rotateZ(Math.PI / 2), tyre), sx * 0.2, 0.07, z);
  // Low cab at the back
  put(box(0.34, 0.16, 0.18, paint), 0, 0.25, -0.33);
  put(box(0.3, 0.07, 0.01, dark), 0, 0.28, -0.425);
  // Steps: eight treads rising from the back to the platform
  for (let i = 0; i < 8; i++) put(box(0.26, 0.02, 0.07, steel), 0, 0.2 + i * 0.055, -0.18 + i * 0.065);
  // Side stringers under the steps and the posts holding the platform
  for (const sx of [-1, 1]) {
    const s = box(0.02, 0.06, 0.66, paint);
    s.rotation.x = -0.7;
    put(s, sx * 0.14, 0.38, 0.05);
    put(box(0.025, 0.42, 0.025, steel), sx * 0.12, 0.38, 0.33);
  }
  // Platform, its rails and a small canopy
  put(box(0.3, 0.03, 0.16, steel), 0, 0.6, 0.35);
  for (const sx of [-1, 1]) {
    const r = box(0.015, 0.015, 0.7, steel);
    r.rotation.x = -0.7;
    put(r, sx * 0.14, 0.55, 0.05);
    put(box(0.015, 0.16, 0.015, steel), sx * 0.14, 0.69, 0.42);
  }
  put(box(0.32, 0.02, 0.2, paint), 0, 0.78, 0.36);
  return g;
}
