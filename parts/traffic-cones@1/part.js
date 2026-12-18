// Part: traffic cones (traffic-cones@1)
// 1×1 cell. Orange road cones with white reflective bands on square black bases, set out in a slanting line, with a
// small striped warning board on legs at the front. Nothing written on them. count 3 to 5 cones.
export const meta = {
  name: 'traffic-cones',
  version: 1,
  footprint: [1, 1],
  maxHeight: 0.25,
  budget: 900,
  params: {
    count: { type: 'number', min: 3, max: 5, default: 4 },
  },
};

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const g = new THREE.Group();
  const orange = mat('#ec6a22', { roughness: 0.6 }), white = mat('#f4f2ec', { roughness: 0.4 }), black = mat('#26282a');
  const add = (geo, m, x, y, z, ry = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.y = ry; me.castShadow = true; g.add(me); return me; };
  const n = Math.max(3, Math.min(5, Math.round(p.count || 4)));
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1), x = -0.36 + u * 0.66, z = -0.34 + u * 0.38;
    add(new THREE.BoxGeometry(0.12, 0.02, 0.12), black, x, 0.01, z);
    add(new THREE.CylinderGeometry(0.012, 0.05, 0.18, 10), orange, x, 0.11, z);
    add(new THREE.CylinderGeometry(0.034, 0.04, 0.03, 10), white, x, 0.1, z);
    add(new THREE.CylinderGeometry(0.022, 0.027, 0.02, 10), white, x, 0.15, z);
  }
  // Warning board: red and white stripes on two legs
  for (const x of [-0.18, 0.18]) add(new THREE.BoxGeometry(0.025, 0.2, 0.025), black, x, 0.1, 0.3);
  for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.07, 0.07, 0.015), k % 2 ? white : mat('#d6382f', { roughness: 0.5 }), -0.175 + k * 0.07, 0.17, 0.32);
  return g;
}
