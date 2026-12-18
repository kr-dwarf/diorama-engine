// Letting go of a built object (0.41): its geometries, and the materials the part made for it. Materials from the
// shared palette and the engine's corner-color materials are used by many parts and stay. Before 0.41 only the
// geometries were let go, so the materials a part made itself stayed in memory after it was removed.
export const ownMaterial = (m, palette) => !!m && !(palette && palette.isShared(m)) && !(m.userData && m.userData.cornerColors);

export function freeObject(obj, palette) {
  if (!obj) return 0;
  const mats = new Set();
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    // A far part's own shape while it is drawn rough, and its rough shape (0.64)
    if (o.userData && o.userData.fullGeo) o.userData.fullGeo.dispose();
    if (o.userData && o.userData.roughGeo) o.userData.roughGeo.dispose();
    const m = o.material;
    if (m) for (const x of Array.isArray(m) ? m : [m]) mats.add(x);
    const clones = o.userData && o.userData.paintClones;
    if (clones) for (const c of clones.values()) mats.add(c);
  });
  let n = 0;
  for (const m of mats) if (ownMaterial(m, palette)) { m.dispose(); n++; }
  return n;
}
