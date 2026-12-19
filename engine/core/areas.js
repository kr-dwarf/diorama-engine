// Still pieces drawn by area (0.89).
// merge.js already joins the still pieces of one part that share a material, so a house is a handful of meshes. But
// most parts in a town stand only once (one city hall, one school), so a town of two hundred parts is still several
// hundred meshes, each a draw call, twice with its shadow; a phone feels that more than anything else.
// So the board is cut into squares of AREA cells, and in each square the still pieces of every part that stands alone
// (not drawn from copies, see batch.js) are joined again, across parts, one mesh for each material. The pieces
// themselves stay where they were, hidden, so picking a part, painting it and its own code work as before; the area
// mesh is built again when a part in its square is added, moved, taken away, repainted or changes in any way it was
// not expected to (checked now and then). Big grounds (engine/ground/ground.js) are left as they are; their parts
// are mostly drawn from copies, and their far parts get rough shapes.
import { joinGeometries } from './merge.js';

export const AREA = 16;
// Exact copies of a part are drawn as a batch only from this many on, where areas are on (see engine.js)
export const AREA_EXACT_FROM = 2;
const CHECK_EVERY = 30;

export function createAreas(THREE, { group, size = AREA }) {
  const squares = new Map(); // key -> { members: Set(inst), meshes: [Mesh], pieces: [{ m, mat, ver, matrix }], dirty }
  let on = true, ticks = 0;
  const keyOf = inst => `${Math.floor((inst.entry.at[0] + inst.fw / 2) / size)},${Math.floor((inst.entry.at[1] + inst.fd / 2) / size)}`;
  const sq = key => { let s = squares.get(key); if (!s) { s = { members: new Set(), meshes: [], pieces: [], dirty: true }; squares.set(key, s); } return s; };
  // A part joins (or leaves) the square it stands in
  function add(inst) {
    if (inst.areaKey) remove(inst);
    inst.areaKey = keyOf(inst);
    const s = sq(inst.areaKey);
    s.members.add(inst);
    s.dirty = true;
  }
  function remove(inst) {
    const s = inst.areaKey && squares.get(inst.areaKey);
    if (s) { s.members.delete(inst); s.dirty = true; for (const p of s.pieces) if (p.inst === inst) p.m.visible = true; }
    inst.areaKey = null;
    inst.inArea = false;
  }
  function dirty(inst) { const s = inst.areaKey && squares.get(inst.areaKey); if (s) s.dirty = true; }
  function drop(s) {
    for (const m of s.meshes) { group.remove(m); m.geometry.dispose(); }
    for (const p of s.pieces) p.m.visible = true;
    for (const inst of s.members) inst.inArea = false;
    s.meshes = []; s.pieces = [];
  }
  const attached = (m, root) => { for (let o = m; o; o = o.parent) if (o === root) return true; return false; };
  function build(key, s) {
    drop(s);
    s.dirty = false;
    if (!on || !s.members.size) { if (!s.members.size) squares.delete(key); return; }
    const byMat = new Map();
    for (const inst of s.members) {
      if (inst.broken || inst.batch || !inst.obj || !inst.holder || !inst.holder.parent) continue;
      inst.holder.updateMatrixWorld(true);
      let n = 0;
      inst.obj.traverse(m => {
        if (!m.isMesh || !m.userData.areaOk || !m.visible || Array.isArray(m.material)) return;
        for (let o = m.parent; o && o !== inst.holder; o = o.parent) if (!o.visible) return;
        const g = m.geometry;
        const attrs = Object.keys(g.attributes).sort().join(',');
        const k = `${m.material.uuid}|${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}|${m.renderOrder}|${attrs}|${g.index ? 'i' : 'n'}`;
        if (!byMat.has(k)) byMat.set(k, { material: m.material, cast: m.castShadow, receive: m.receiveShadow, order: m.renderOrder, items: [] });
        byMat.get(k).items.push(m);
        s.pieces.push({ m, inst, mat: m.material, ver: g.attributes.color ? g.attributes.color.version : -1, matrix: m.matrixWorld.clone() });
        n++;
      });
      inst.inArea = n > 0;
    }
    for (const b of byMat.values()) {
      if (b.items.length < 2) continue; // one piece alone is drawn as it is
      const geo = joinGeometries(THREE, b.items.map(m => ({ geo: m.geometry, rel: m.matrixWorld.elements })));
      if (!geo) continue;
      geo.computeBoundingSphere();
      const one = new THREE.Mesh(geo, b.material);
      one.castShadow = b.cast; one.receiveShadow = b.receive; one.renderOrder = b.order;
      one.name = `area:${key}`;
      one.userData.area = key;
      one.matrixAutoUpdate = false;
      one.updateMatrix();
      group.add(one);
      s.meshes.push(one);
      for (const m of b.items) m.visible = false;
    }
    // Pieces left alone stay shown and are not watched
    s.pieces = s.pieces.filter(p => !p.m.visible);
    for (const inst of s.members) inst.inArea = s.pieces.some(p => p.inst === inst);
  }
  // Rebuild the squares that need it (all of them, or as many as fit in BUDGET ms, at least one); a piece that swapped
  // its material (the season or the weather changed) is seen at once, other changes now and then
  const BUDGET = 6;
  function sync(all = true) {
    for (const s of squares.values()) if (!s.dirty) for (const p of s.pieces) if (p.m.material !== p.mat) { s.dirty = true; break; }
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    for (const [key, s] of squares) {
      if (!s.dirty) continue;
      build(key, s);
      if (!all && typeof performance !== 'undefined' && performance.now() - t0 > BUDGET) break;
    }
    if (++ticks % CHECK_EVERY) return;
    for (const s of squares.values()) {
      for (const p of s.pieces) {
        const g = p.m.geometry;
        if ((g.attributes.color ? g.attributes.color.version : -1) !== p.ver || !p.inst.holder || !p.inst.obj || !attached(p.m, p.inst.holder)) { s.dirty = true; break; }
        p.m.updateWorldMatrix(true, false);
        const a = p.m.matrixWorld.elements, b = p.matrix.elements;
        let same = true;
        for (let k = 0; k < 16; k++) if (Math.abs(a[k] - b[k]) > 1e-6) { same = false; break; }
        if (!same) { s.dirty = true; break; }
      }
    }
  }
  function clear() { for (const s of squares.values()) drop(s); squares.clear(); }
  function setOn(v) { on = !!v; for (const s of squares.values()) s.dirty = true; sync(); }
  const count = () => { let n = 0; for (const s of squares.values()) n += s.meshes.length; return n; };
  const pieces = () => { let n = 0; for (const s of squares.values()) n += s.pieces.length; return n; };
  return { add, remove, dirty, sync, clear, setOn, get on() { return on; }, count, pieces, squares: () => squares.size };
}
