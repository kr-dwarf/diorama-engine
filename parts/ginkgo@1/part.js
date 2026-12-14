// Part: ginkgo tree (ginkgo@1)
// 2×2 cells, 3.5-5.5 tall. A straight gray trunk under a tall, narrow crown with branches that climb.
// Fresh green in spring, deep green in summer, bright yellow in autumn with a yellow carpet of fallen leaves,
// bare gray twigs in winter with snow on top. The crown sways a little.
export const meta = {
  name: 'ginkgo',
  version: 1,
  footprint: [2, 2],
  maxHeight: 6,
  budget: 1200,
  params: {
    height: { type: 'number', min: 3.5, max: 5.5, default: 4.5 },
  },
  listens: ['dayPhase', 'season', 'weather'],
};

// Trees (0.52) are joined into a few meshes: the trunk, the crown's wood, the leaves, the snow and any fruit.
// The leaves of each tree have a material of their own, painted by season; the rest is painted on the corners
// and shares one material. The crown sways as one piece.
function kit(THREE) {
  const lists = new Map();
  const e = new THREE.Euler(), q = new THREE.Quaternion(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function add(key, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    if (sx !== 1 || sy !== 1 || sz !== 1) geo.scale(sx, sy, sz);
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    g.applyMatrix4(new THREE.Matrix4().compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    if (!lists.has(key)) lists.set(key, []);
    lists.get(key).push([g, color]);
  }
  function mesh(key, material) {
    const list = lists.get(key) || [];
    const painted = !!material.vertexColors;
    const n = list.reduce((s, [g]) => s + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = painted ? new Float32Array(n * 3) : null;
    const c = new THREE.Color();
    let o = 0;
    for (const [g, color] of list) {
      const k = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (col) { c.set(color); for (let v = 0; v < k; v++) col.set([c.r, c.g, c.b], (o + v) * 3); }
      o += k;
      g.dispose();
    }
    lists.delete(key);
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(out, material);
    m.castShadow = true;
    return m;
  }
  const has = key => lists.has(key) && lists.get(key).length > 0;
  return {
    add, mesh, has,
    blob: (key, r, color, x, y, z, sy = 1, detail = 0, rot = 0) => add(key, new THREE.IcosahedronGeometry(r, detail), color, x, y, z, rot, rot * 1.7, rot * 0.6, 1, sy, 1),
    cyl: (key, r1, r2, h, seg, color, ...p) => add(key, new THREE.CylinderGeometry(r1, r2, h, seg), color, ...p),
    box: (key, w, h, d, color, ...p) => add(key, new THREE.BoxGeometry(w, h, d), color, ...p),
  };
}
// Leaf shades: the season's color is the material's, these only darken it a little from piece to piece
const SHADES = ['#ffffff', '#e4e4e4', '#cbcbcb'];
const shade = rng => SHADES[Math.floor(rng() * SHADES.length)];
// A branch from a to b (two points), as a cylinder
function limb(THREE, k, key, color, a, b, r1, r0) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const geo = new THREE.CylinderGeometry(r1, r0, len, 5);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  k.add(key, geo, color, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}
// The finished tree: leaves get their own material, colored by season; snow, fruit and the ground under it are
// shown by season. colors: { spring, summer, autumn, winter } as '#rrggbb'.
function finish(ctx, k, g, crown, colors, extra = {}) {
  const { THREE, mat, rng } = ctx;
  const painted = mat('#ffffff', { vertexColors: true });
  if (k.has('trunk')) g.add(k.mesh('trunk', painted));
  if (k.has('wood')) crown.add(k.mesh('wood', painted));
  const leafMat = painted.clone();
  leafMat.color.set(colors.summer);
  const leaves = k.mesh('leaf', leafMat);
  crown.add(leaves);
  const u = g.userData;
  u.crown = crown; u.leafMat = leafMat; u.colors = colors; u.white = new THREE.Color('#f2f5f7');
  u.phase = rng() * Math.PI * 2; u.sway = 1; u.windy = 1; u.season = 'summer'; u.weather = 'clear';
  u.swayBy = extra.swayBy || 0.03;
  if (k.has('snow')) { u.snow = k.mesh('snow', mat('snow')); u.snow.visible = false; crown.add(u.snow); }
  if (k.has('fruit')) { u.fruit = k.mesh('fruit', painted); u.fruit.visible = false; crown.add(u.fruit); }
  if (k.has('carpet')) { u.carpet = k.mesh('carpet', painted); u.carpet.castShadow = false; u.carpet.visible = false; g.add(u.carpet); }
  u.fruitIn = extra.fruitIn || [];
  u.carpetIn = extra.carpetIn || [];
  g.add(crown);
  return g;
}
export function react(obj, s) {
  const u = obj.userData;
  if (s.season) u.season = s.season;
  if (s.weather) { u.weather = s.weather; u.windy = s.weather === 'rain' ? 1.8 : s.weather === 'snow' ? 1.3 : 1; }
  if (s.dayPhase) u.sway = s.dayPhase === 'night' ? 0.4 : 1;
  u.leafMat.color.set(u.colors[u.season] || u.colors.summer);
  // Falling snow whitens the leaves a little outside winter
  if (u.weather === 'snow' && u.season !== 'winter') u.leafMat.color.lerp(u.white, 0.45);
  if (u.snow) u.snow.visible = u.season === 'winter' || u.weather === 'snow';
  if (u.fruit) u.fruit.visible = u.fruitIn.includes(u.season);
  if (u.carpet) u.carpet.visible = u.carpetIn.includes(u.season) && u.weather !== 'snow';
}
export function tick(obj, dt, t) {
  const u = obj.userData;
  const a = u.sway * u.windy * u.swayBy;
  u.crown.rotation.z = Math.sin(t * 1.2 + u.phase) * a;
  u.crown.rotation.x = Math.cos(t * 1.0 + u.phase) * a * 0.6;
}


export function build(ctx, params) {
  const { THREE, rng } = ctx;
  const h = params.height;
  const k = kit(THREE);
  const g = new THREE.Group(), crown = new THREE.Group();
  const bark = '#7b6e60';
  const base = h * 0.28;
  k.cyl('trunk', 0.11, 0.17, base + 0.2, 6, bark, 0, (base + 0.2) / 2, 0);
  k.cyl('wood', 0.06, 0.11, h - base - 0.3, 5, bark, 0, base + (h - base - 0.3) / 2, 0);
  // Five clumps, widest low, narrowing to the top: a tall oval
  const n = 5, top = h - 0.42;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const r = 0.78 - u * 0.36;
    const y = base + 0.45 + (top - base - 0.45) * u;
    const x = (rng() - 0.5) * 0.18, z = (rng() - 0.5) * 0.18;
    k.blob('leaf', r, shade(rng), x, y, z, 1.05, 0, rng() * 3);
    if (i < n - 1) limb(THREE, k, 'wood', bark, [0, y - 0.25, 0], [x + (i % 2 ? 0.35 : -0.35), y + 0.1, z], 0.025, 0.04);
    k.blob('snow', r * 0.62, '#ffffff', x, y + r * 0.72, z, 0.32, 0, rng() * 3);
  }
  // Fallen leaves: a thin carpet on the ground, shown in autumn
  k.cyl('carpet', 0.92, 0.92, 0.02, 10, '#f0c43a', 0, 0.01, 0);
  return finish(ctx, k, g, crown, { spring: '#a8d672', summer: '#5f9e3f', autumn: '#f2c230', winter: '#a3968a' }, { swayBy: 0.012, carpetIn: ['autumn'] });
}
