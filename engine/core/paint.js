// Painting placed things (0.30). A placed part or vehicle may carry params.colors: { "#from": "#to" }, with the
// colors as six-digit hex. Every mesh whose material came from the shared palette and has the "from" color is
// drawn with the "to" color instead. The part's own code never sees it: the engine repaints after build and
// after each react, so a part that swaps its materials (snow, lit windows) keeps its new colors.
// Only shared palette materials are painted. A part that makes its own material keeps it as it is.

export const MAX_COLORS = 12; // keys kept in params.colors
export const MAX_SLOTS = 6; // colors offered for painting, biggest surfaces first
const HEX = /^#[0-9a-f]{6}$/;

// A clean copy of params.colors, or null when there is nothing to paint
export function cleanColors(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out = {};
  let n = 0;
  for (const [k, val] of Object.entries(v)) {
    if (n >= MAX_COLORS) break;
    const a = String(k).toLowerCase(), b = typeof val === 'string' ? val.toLowerCase() : '';
    if (HEX.test(a) && HEX.test(b) && a !== b) { out[a] = b; n++; }
  }
  return n ? out : null;
}

// params with colors cleaned: a bad or empty colors value is dropped
export function withColors(params) {
  const p = params && typeof params === 'object' ? { ...params } : {};
  if ('colors' in p) {
    const c = cleanColors(p.colors);
    if (c) p.colors = c; else delete p.colors;
  }
  return p;
}

const sourceOf = m => (m && m.userData && m.userData.paintSource) || m;
const hexOf = m => '#' + m.color.getHexString();

// Pieces drawn with a color in each corner (0.35 people, 0.36 joined pieces of several colors): painting changes
// the corner colors, not the material. The colors as first built are kept with the shape, so a color taken away
// comes back. Only white materials from the palette, or the engine's own corner-color materials, count.
function cornered(o, palette) {
  const m = o.material, g = o.geometry;
  if (!m || Array.isArray(m) || !m.vertexColors || !m.color || !g || !g.attributes.color || g.attributes.color.itemSize < 3) return false;
  if (m.color.getHex() !== 0xffffff || m.transparent) return false;
  return !!(m.userData && m.userData.cornerColors) || palette.isShared(m);
}
function cornerBase(g, Color) {
  if (g.userData.cornerBase) return g.userData.cornerBase;
  const a = g.attributes.color, c = new Color();
  const base = new Float32Array(a.count * 3), hex = new Array(a.count);
  for (let i = 0; i < a.count; i++) {
    base[i * 3] = a.getX(i); base[i * 3 + 1] = a.getY(i); base[i * 3 + 2] = a.getZ(i);
    hex[i] = '#' + c.setRGB(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]).getHexString();
  }
  return (g.userData.cornerBase = { base, hex });
}
function paintCorners(o, want, anyWanted) {
  const g = o.geometry;
  if (!anyWanted && !g.userData.cornerBase) return 0; // never painted: nothing to put back
  const Color = o.material.color.constructor;
  const { base, hex } = cornerBase(g, Color);
  const a = g.attributes.color, c = new Color();
  let n = 0;
  for (let i = 0; i < a.count; i++) {
    const to = want[hex[i]];
    if (to) { c.set(to); a.setXYZ(i, c.r, c.g, c.b); n++; } else a.setXYZ(i, base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
  }
  a.needsUpdate = true;
  return n ? 1 : 0;
}

// Point every mesh at its painted (or, when a color was taken away, its original) material
export function applyColors(obj, colors, palette) {
  if (!obj) return 0;
  const want = colors || {};
  const clones = obj.userData.paintClones || (obj.userData.paintClones = new Map());
  let n = 0;
  const anyWanted = Object.keys(want).length > 0;
  const swap = m => {
    const src = sourceOf(m);
    if (!src || !src.color || !palette.isShared(src)) return m;
    const to = want[hexOf(src)];
    if (!to) return src;
    let c = clones.get(src);
    if (!c) {
      c = src.clone();
      c.userData = { paintSource: src };
      clones.set(src, c);
    }
    if (hexOf(c) !== to) c.color.set(to);
    n++;
    return c;
  };
  obj.traverse(o => {
    if (!o.isMesh || !o.material) return;
    if (cornered(o, palette)) { n += paintCorners(o, want, anyWanted); return; }
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
  return n;
}

// The colors a thing can be painted: its shared palette colors, biggest surfaces first. Glowing, see-through and
// snow materials are left out, since they belong to the lights and the season.
export function paintSlots(obj, palette, skip = []) {
  if (!obj) return [];
  const weight = new Map();
  obj.updateMatrixWorld(true);
  obj.traverse(o => {
    if (!o.isMesh || !o.material || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    const s = o.getWorldScale ? o.getWorldScale(new o.position.constructor()) : { x: 1, y: 1, z: 1 };
    const dx = (b.max.x - b.min.x) * Math.abs(s.x), dy = (b.max.y - b.min.y) * Math.abs(s.y), dz = (b.max.z - b.min.z) * Math.abs(s.z);
    const area = dx * dy + dy * dz + dx * dz + 1e-4;
    if (cornered(o, palette)) {
      // Each corner color, weighed by the surface its triangles cover (half of it, as a box's measure above is)
      const { hex } = cornerBase(o.geometry, o.material.color.constructor);
      const g = o.geometry, P = g.attributes.position, tris = g.index ? g.index.count / 3 : P.count / 3;
      const V = o.position.constructor, A = new V(), B = new V(), C = new V();
      for (let t = 0; t < tris; t++) {
        const i0 = g.index ? g.index.getX(t * 3) : t * 3, i1 = g.index ? g.index.getX(t * 3 + 1) : t * 3 + 1, i2 = g.index ? g.index.getX(t * 3 + 2) : t * 3 + 2;
        const h = hex[i0];
        if (skip.includes(h)) continue;
        A.fromBufferAttribute(P, i0).applyMatrix4(o.matrixWorld);
        B.fromBufferAttribute(P, i1).applyMatrix4(o.matrixWorld).sub(A);
        C.fromBufferAttribute(P, i2).applyMatrix4(o.matrixWorld).sub(A);
        weight.set(h, (weight.get(h) || 0) + B.cross(C).length() / 4);
      }
      return;
    }
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const src = sourceOf(m);
      if (!src || !src.color || !palette.isShared(src) || src.transparent) continue;
      if (src.emissive && (src.emissive.r + src.emissive.g + src.emissive.b) * (src.emissiveIntensity ?? 1) > 0.05) continue;
      const hex = hexOf(src);
      if (skip.includes(hex)) continue;
      weight.set(hex, (weight.get(hex) || 0) + area);
    }
  });
  return [...weight.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_SLOTS).map(([hex]) => hex);
}
