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

// Point every mesh at its painted (or, when a color was taken away, its original) material
export function applyColors(obj, colors, palette) {
  if (!obj) return 0;
  const want = colors || {};
  const clones = obj.userData.paintClones || (obj.userData.paintClones = new Map());
  let n = 0;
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
