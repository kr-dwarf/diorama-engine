// Part: palm tree (palm-tree@1)
// 2×2 cells, 3-4.8 tall. A ringed trunk that leans and curves, with a crown of long drooping fronds and a few
// coconuts. Green all year; falling snow whitens the fronds a little. The fronds sway in the sea breeze.
export const meta = {
  name: 'palm-tree',
  version: 1,
  footprint: [2, 2],
  maxHeight: 5.2,
  budget: 1100,
  params: {
    height: { type: 'number', min: 3, max: 4.8, default: 3.8 },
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
  const bark = '#8b6b46', ring = '#6e5236';
  // A trunk of five pieces, each leaning a little more
  const lean = rng() * Math.PI * 2, top = h - 0.3;
  let prev = [0, 0, 0];
  for (let i = 1; i <= 5; i++) {
    const u = i / 5, d = 0.16 * u * u;
    const p = [Math.cos(lean) * d, top * u, Math.sin(lean) * d];
    limb(THREE, k, 'trunk', i % 2 ? bark : ring, prev, p, 0.1 - u * 0.025, 0.13 - (u - 0.2) * 0.025);
    prev = [p[0], p[1] - 0.03, p[2]];
  }
  const [tx, , tz] = prev;
  // Fronds: an inner piece rising from the top, an outer piece drooping
  const fronds = 8;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + rng() * 0.2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const x1 = tx + ca * 0.32, z1 = tz + sa * 0.32, x2 = tx + ca * 0.58, z2 = tz + sa * 0.58;
    k.add('leaf', new THREE.BoxGeometry(0.5, 0.03, 0.16), shade(rng), x1, top + 0.08, z1, 0, -a, 0.25);
    k.add('leaf', new THREE.BoxGeometry(0.34, 0.03, 0.13), shade(rng), x2, top - 0.08, z2, 0, -a, -0.5);
  }
  k.blob('leaf', 0.14, '#ffffff', tx, top + 0.03, tz, 0.8);
  for (let i = 0; i < 3; i++) { const a = i * 2.1; k.blob('fruit', 0.075, '#5b4126', tx + Math.cos(a) * 0.1, top - 0.12, tz + Math.sin(a) * 0.1); }
  return finish(ctx, k, g, crown, { spring: '#5aa646', summer: '#4c9a3c', autumn: '#5c9a3e', winter: '#4f8a3c' }, { swayBy: 0.012, fruitIn: ['spring', 'summer', 'autumn', 'winter'] });
}
