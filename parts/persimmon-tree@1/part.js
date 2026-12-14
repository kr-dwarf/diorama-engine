// Part: persimmon tree (persimmon-tree@1)
// 2×2 cells, 2.8-4.2 tall. A dark, crooked trunk with spreading branches. Green in spring and summer, orange leaves
// in autumn with ripe persimmons, and in winter bare twigs with the last orange persimmons still hanging and snow
// on top.
export const meta = {
  name: 'persimmon-tree',
  version: 1,
  footprint: [2, 2],
  maxHeight: 4.8,
  budget: 1300,
  params: {
    height: { type: 'number', min: 2.8, max: 4.2, default: 3.4 },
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
  const bark = '#3f322c';
  const fork = h * 0.4;
  // A crooked trunk in two pieces
  limb(THREE, k, 'trunk', bark, [0, 0, 0], [0.1, fork * 0.55, 0.04], 0.12, 0.16);
  limb(THREE, k, 'trunk', bark, [0.1, fork * 0.55 - 0.05, 0.04], [0, fork + 0.08, 0], 0.1, 0.12);
  const cy = h - 0.5;
  const spots = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + rng() * 0.5;
    const x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, y = cy - 0.2 + rng() * 0.15;
    limb(THREE, k, 'wood', bark, [0, fork, 0], [x, y, z], 0.03, 0.07);
    k.blob('leaf', 0.4, shade(rng), x, y, z, 0.85, 0, rng() * 3);
    spots.push([x, y, z, 0.4]);
  }
  k.blob('leaf', 0.5, shade(rng), 0, cy + 0.05, 0, 0.85, 1, rng() * 3);
  k.blob('snow', 0.36, '#ffffff', 0, cy + 0.4, 0, 0.3, 0, rng() * 3);
  // Persimmons on the outside of each clump
  for (const [x, y, z, r] of spots) for (let j = 0; j < 3; j++) {
    const a = rng() * Math.PI * 2, v = (rng() - 0.3) * 0.6;
    const fx = x + Math.cos(a) * r * 0.95, fz = z + Math.sin(a) * r * 0.95;
    k.blob('fruit', 0.09, '#ff7a1c', Math.max(-0.92, Math.min(0.92, fx)), y + v * r * 0.7, Math.max(-0.92, Math.min(0.92, fz)), 0.85);
  }
  return finish(ctx, k, g, crown, { spring: '#86bd4e', summer: '#4a7f35', autumn: '#d98a2e', winter: '#9a887a' }, { swayBy: 0.012, fruitIn: ['autumn', 'winter'] });
}
