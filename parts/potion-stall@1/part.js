// Part: potion-stall (potion-stall@1)
// 2×1 cells. A market stall for potions: a wooden counter under a striped cloth awning on four poles, shelves at
// the back crowded with round and tall bottles in bright colours, and a small iron pot of something green
// bubbling on the counter. A shopkeeper works behind the counter (does 'work', jobs: shopkeeper). No signs or
// labels. The bottles and the pot glow a little after dark.
// cloth: 0 plum and cream, 1 teal and cream, 2 red and cream.
export const meta = {
  name: 'potion-stall',
  version: 1,
  footprint: [2, 1],
  maxHeight: 1.7,
  budget: 1400,
  params: {
    cloth: { type: 'number', min: 0, max: 2, default: 0 },
  },
  listens: ['dayPhase'],
  does: ['work'],
  jobs: ['shopkeeper'],
};

const CLOTHS = ['#7a3f7f', '#2c8079', '#b23a32'];

export function build(ctx, p) {
  const { THREE, mat } = ctx;
  const ci = Math.max(0, Math.min(2, Math.round((p && p.cloth) || 0)));
  const g = new THREE.Group();
  const wood = mat('#8a6440'), woodDark = mat('#6b4c30'), cloth = mat(CLOTHS[ci]), cream = mat('#efe4c8'), iron = mat('#3a3836');
  const glass = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.25, flatShading: true });
  const brew = new THREE.MeshStandardMaterial({ color: '#8cf06a', emissive: '#4fd12f', emissiveIntensity: 0.3, roughness: 0.4, flatShading: true });
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  // Counter at the front, shelves at the back
  put(box(1.7, 0.6, 0.32, wood), 0, 0.3, 0.28).receiveShadow = true;
  put(box(1.8, 0.05, 0.38, woodDark), 0, 0.62, 0.28);
  put(box(1.7, 1.0, 0.06, woodDark), 0, 0.5, -0.4);
  for (const y of [0.45, 0.75]) put(box(1.66, 0.04, 0.16, wood), 0, y, -0.3);
  // Poles and the striped awning
  for (const [x, z, hh] of [[-0.86, 0.42, 1.35], [0.86, 0.42, 1.35], [-0.86, -0.42, 1.55], [0.86, -0.42, 1.55]]) put(box(0.05, hh, 0.05, woodDark), x, hh / 2, z);
  for (let k = 0; k < 6; k++) {
    const s = put(box(0.31, 0.03, 0.96, k % 2 ? cream : cloth), -0.775 + k * 0.31, 1.47, 0);
    s.rotation.x = -0.2;
  }
  for (let k = 0; k < 6; k++) put(box(0.31, 0.1, 0.02, k % 2 ? cream : cloth), -0.775 + k * 0.31, 1.32, 0.48);
  // Bottles: one joined mesh, each bottle painted its own colour on its corners
  const cols = ['#e04a7a', '#3fb3e0', '#f0c43a', '#8a5cff', '#4fd17e', '#ff8a3a', '#e0e0f0'];
  const pieces = [];
  let n = 0;
  for (const y of [0.47, 0.77]) for (let k = 0; k < 9; k++) {
    const x = -0.72 + k * 0.18 + (y > 0.6 ? 0.06 : 0), c = cols[(n++ * 3) % cols.length];
    if (n % 2) pieces.push([new THREE.SphereGeometry(0.05, 6, 4).translate(x, y + 0.07, -0.3), c], [new THREE.CylinderGeometry(0.014, 0.014, 0.05, 4).translate(x, y + 0.14, -0.3), c]);
    else pieces.push([new THREE.CylinderGeometry(0.03, 0.035, 0.13, 6).translate(x, y + 0.085, -0.3), c], [new THREE.CylinderGeometry(0.012, 0.012, 0.04, 4).translate(x, y + 0.17, -0.3), c]);
  }
  for (const [x, c] of [[0.55, cols[3]], [0.68, cols[0]], [-0.62, cols[1]]]) pieces.push([new THREE.CylinderGeometry(0.035, 0.04, 0.12, 6).translate(x, 0.71, 0.3), c]);
  const flat = pieces.map(([geo, c]) => [geo.toNonIndexed(), new THREE.Color(c)]);
  const total = flat.reduce((s, [geo]) => s + geo.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const [geo, c] of flat) {
    const k = geo.attributes.position.count;
    pos.set(geo.attributes.position.array, o * 3);
    nor.set(geo.attributes.normal.array, o * 3);
    for (let v = 0; v < k; v++) col.set([c.r, c.g, c.b], (o + v) * 3);
    o += k;
  }
  for (const [geo] of pieces) geo.dispose();
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  bg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  put(new THREE.Mesh(bg, glass), 0, 0, 0);
  // The little pot on the counter, bubbling
  put(new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), iron), 0, 0.75, 0.28);
  put(new THREE.Mesh(new THREE.CircleGeometry(0.09, 8).rotateX(-Math.PI / 2), brew), 0, 0.74, 0.28);
  const bubble = put(new THREE.Mesh(new THREE.IcosahedronGeometry(0.025, 0), brew), 0.02, 0.76, 0.28);
  g.userData = { glass, brew, bubble };
  return g;
}

export function react(obj, s) {
  if (!s.dayPhase) return;
  const u = obj.userData;
  u.glass.emissiveIntensity = s.dayPhase === 'night' ? 0.35 : s.dayPhase === 'day' ? 0 : 0.2;
  u.brew.emissiveIntensity = s.dayPhase === 'night' ? 1.6 : s.dayPhase === 'day' ? 0.3 : 0.9;
}

export function tick(obj, dt, t) {
  const u = obj.userData;
  if (!u || !u.bubble) return;
  const k = (t * 0.8) % 1;
  u.bubble.position.y = 0.75 + k * 0.08;
  u.bubble.scale.setScalar(1 - k * 0.7);
}
