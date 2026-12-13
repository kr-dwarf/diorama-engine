// Still pieces drawn together (0.33).
// A part is built from many small meshes (a house has walls, a roof, a door, window frames, a chimney...), and the
// graphics card draws each mesh on its own, twice when it casts a shadow. On a laptop's built-in graphics the number
// of meshes costs more than their size. So after a part is built, the engine finds the pieces that never move or
// change and joins those that share a material into one mesh. A house of twenty meshes becomes a handful.
//
// A piece counts as still when nothing the part does changes it: the engine tries the part's react with every
// value of the signals it listens to (day and night, each season, each weather, a few hours) and runs its tick for
// a few seconds under each, and any mesh that moved, turned, grew, hid, showed or swapped its material stays as it is. The part's
// own code keeps working on those. Then react is called again with the real state, so the part looks as before.
// A person part's pose is tried too (standing, walking, sitting, posting, fishing, each with every thing in hand).
// Parts that listen to anything else (such as 'traffic'), and pieces with children or special flags, are left alone.
// A part can turn it off with meta.merge = false.
// 0.34: a piece that moves only because the group it hangs in moves (a sleeve and a hand in an arm that swings, the
// body of a boat that rocks) is joined with the other pieces of that group, inside the group, so it still moves with
// it. A person of fourteen meshes becomes about six.

export const PROBE = {
  dayPhase: ['dawn', 'day', 'dusk', 'night'],
  season: ['spring', 'summer', 'autumn', 'winter'],
  weather: ['clear', 'cloudy', 'rain', 'snow', 'fog'],
  time: [0, 3, 6, 9, 12, 15, 18, 21],
};
// Poses a person part can be given (arms and legs move, things in hand show and hide)
export const POSES = (() => {
  const out = [];
  for (const carry of [null, 'letter', 'bag', 'flowers', 'fish']) {
    for (const action of ['stand', 'sit', 'post', 'fish', 'wait']) out.push({ action, phase: 0, carry });
    for (let k = 0; k < 8; k++) out.push({ action: 'walk', phase: k * 0.8, carry });
  }
  return out;
})();
const MIN_GROUP = 2;

// root: what the part's react and tick are given; scope: the piece of it to join (a train's car), root by default.
export function mergeStill(THREE, root, { mod, state = {}, repaint, scope = root } = {}) {
  if (!root || !mod || !mod.meta || mod.meta.merge === false) return { merged: 0, before: 0, after: 0 };
  const listens = mod.meta.listens || [];
  if (listens.some(s => !PROBE[s])) return { merged: 0, before: 0, after: 0 };
  const inv = new THREE.Matrix4();
  const tmp = new THREE.Matrix4();
  const meshes = [];
  scope.traverse(o => { if (o.isMesh) meshes.push(o); });
  const before = meshes.length;
  if (before < MIN_GROUP) return { merged: 0, before, after: before };
  // Each mesh's groups from the scope down to its parent: the places it could be joined in (0.34)
  const chains = meshes.map(m => { const c = []; for (let p = m.parent; p && p !== scope; p = p.parent) c.unshift(p); c.unshift(scope); return c; });
  const shown = (o, top) => { for (let p = o; p; p = p.parent) { if (p === top) break; if (!p.visible) return false; } return true; };
  const snap = () => {
    root.updateMatrixWorld(true);
    return meshes.map((m, i) => {
      const at = chains[i].map(a => ({ rel: tmp.multiplyMatrices(inv.copy(a.matrixWorld).invert(), m.matrixWorld).elements.slice(), vis: shown(m, a) }));
      return { at, rel: at[0].rel, vis: at[0].vis, mat: m.material, geo: m.geometry, parent: m.parent };
    });
  };
  const base = snap();
  // Everything the trying may move is put back afterwards, so the part looks just as it was built
  const keep = [];
  root.traverse(o => keep.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone(), o.visible, o.material]));
  const putBack = () => { for (const [o, p, q, sc, v, m] of keep) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(sc); o.visible = v; if (m !== undefined) o.material = m; } };
  // still[i]: the first group in the mesh's chain it never moved, hid or showed against (0 is the scope itself);
  // a mesh whose material, shape or parent changed, or that moved against its own parent, is live everywhere
  const live = new Set();
  const still = meshes.map(() => 0);
  const compare = () => {
    const now = snap();
    for (let i = 0; i < meshes.length; i++) {
      if (live.has(i)) continue;
      const a = base[i], b = now[i];
      if (a.mat !== b.mat || a.geo !== b.geo || a.parent !== b.parent) { live.add(i); continue; }
      let j = still[i];
      while (j < chains[i].length) {
        const x = a.at[j], y = b.at[j];
        let same = x.vis === y.vis;
        for (let k = 0; same && k < 16; k++) if (Math.abs(x.rel[k] - y.rel[k]) > 1e-6) same = false;
        if (same) break;
        j++;
      }
      if (j >= chains[i].length) live.add(i); else still[i] = j;
    }
  };
  try {
    // Every value of every signal it hears, and under each a few seconds of its own ticking
    const hasTick = typeof mod.tick === 'function', hasReact = typeof mod.react === 'function' && listens.length;
    let now = 10;
    const run = () => { if (!hasTick) return; for (let k = 0; k < 12; k++) { now += 0.25; mod.tick(root, 0.25, now); compare(); } };
    if (hasReact) {
      for (const s of listens) for (const v of PROBE[s]) {
        mod.react(root, { ...state, [s]: v });
        if (repaint) repaint();
        compare();
        run();
      }
      mod.react(root, { ...state });
      if (repaint) repaint();
      compare();
    }
    run();
    if (typeof mod.pose === 'function') {
      for (const ps of POSES) { mod.pose(root, ps); compare(); }
      mod.pose(root, { action: 'stand', phase: 0, carry: null });
    }
  } catch (e) {
    putBack();
    return { merged: 0, before, after: before }; // a part that fails while being tried is left as it is
  }
  putBack();
  if (typeof mod.react === 'function' && listens.length) { try { mod.react(root, { ...state }); if (repaint) repaint(); } catch (e) { /* as before */ } }
  // A mesh added or taken away by react or tick means the part rebuilds itself: leave it alone
  let count = 0;
  scope.traverse(o => { if (o.isMesh) count++; });
  if (count !== before) return { merged: 0, before, after: before };

  const groups = new Map();
  meshes.forEach((m, i) => {
    if (live.has(i)) return;
    const j = still[i], anchor = chains[i][j];
    if (!base[i].at[j].vis || (anchor !== scope && anchor.isMesh)) return;
    if (m.children.length || m.isInstancedMesh || m.isSkinnedMesh || Array.isArray(m.material)) return;
    if (m.onBeforeRender !== THREE.Mesh.prototype.onBeforeRender) return;
    const ud = m.userData || {};
    if (ud.keep || ud.car || ud.noMerge) return;
    for (let p = m.parent; p && p !== scope; p = p.parent) if (p.userData && (p.userData.car || p.userData.keep)) return;
    const g = m.geometry;
    if (!g || !g.isBufferGeometry || !g.attributes.position || g.morphAttributes.position) return;
    if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return;
    const attrs = Object.keys(g.attributes).sort().join(',');
    const key = `${anchor.uuid}|${m.material.uuid}|${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}|${m.renderOrder}|${m.frustumCulled ? 1 : 0}|${attrs}|${g.index ? 'i' : 'n'}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ i, anchor, rel: base[i].at[j].rel });
  });
  let merged = 0;
  const done = [];
  for (const list of groups.values()) {
    if (list.length < MIN_GROUP) continue;
    const geo = joinGeometries(THREE, list.map(({ i, rel }) => ({ geo: meshes[i].geometry, rel })));
    if (!geo) continue;
    const first = meshes[list[0].i];
    const one = new THREE.Mesh(geo, first.material);
    one.castShadow = first.castShadow;
    one.receiveShadow = first.receiveShadow;
    one.renderOrder = first.renderOrder;
    one.frustumCulled = first.frustumCulled;
    one.userData.merged = list.length;
    for (const { i } of list) { meshes[i].parent.remove(meshes[i]); done.push(meshes[i]); }
    list[0].anchor.add(one);
    merged += list.length;
  }
  // Free the old pieces' buffers unless a remaining mesh still uses the same geometry
  const inUse = new Set();
  root.traverse(o => { if (o.isMesh) inUse.add(o.geometry); });
  if (scope !== root) scope.traverse(o => { if (o.isMesh) inUse.add(o.geometry); });
  for (const m of done) if (!inUse.has(m.geometry)) m.geometry.dispose();
  let after = 0;
  scope.traverse(o => { if (o.isMesh) after++; });
  return { merged, before, after };
}

// One geometry from several, each moved by its matrix (in the part's own frame)
function joinGeometries(THREE, items) {
  const names = Object.keys(items[0].geo.attributes);
  const indexed = !!items[0].geo.index;
  let verts = 0, idx = 0;
  for (const { geo } of items) {
    verts += geo.attributes.position.count;
    if (indexed) idx += geo.index.count;
  }
  const out = new THREE.BufferGeometry();
  const m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3();
  const v = new THREE.Vector3();
  for (const name of names) {
    const a0 = items[0].geo.attributes[name];
    if (a0.isInterleavedBufferAttribute) return null;
    const size = a0.itemSize;
    for (const { geo } of items) { const a = geo.attributes[name]; if (!a || a.itemSize !== size || a.isInterleavedBufferAttribute || a.normalized !== a0.normalized) return null; }
    const arr = new Float32Array(verts * size);
    let off = 0;
    for (const { geo, rel } of items) {
      const a = geo.attributes[name];
      m4.fromArray(rel);
      if (name === 'normal') n3.getNormalMatrix(m4);
      for (let i = 0; i < a.count; i++) {
        if ((name === 'position' || name === 'normal') && size === 3) {
          v.set(a.getX(i), a.getY(i), a.getZ(i));
          if (name === 'position') v.applyMatrix4(m4); else v.applyMatrix3(n3).normalize();
          arr[off++] = v.x; arr[off++] = v.y; arr[off++] = v.z;
        } else {
          for (let c = 0; c < size; c++) arr[off++] = a.getComponent(i, c);
        }
      }
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size, a0.normalized));
  }
  if (indexed) {
    const ix = verts > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
    let off = 0, base = 0;
    for (const { geo, rel } of items) {
      const src = geo.index;
      const flip = m4.fromArray(rel).determinant() < 0; // a mirrored piece keeps its faces outward
      for (let i = 0; i < src.count; i += 3) {
        const a = src.getX(i), b = src.getX(i + 1), c = src.getX(i + 2);
        ix[off++] = base + a;
        ix[off++] = base + (flip ? c : b);
        ix[off++] = base + (flip ? b : c);
      }
      base += geo.attributes.position.count;
    }
    out.setIndex(new THREE.BufferAttribute(ix, 1));
  } else {
    // Non-indexed: swap the second and third corner of each triangle of a mirrored piece
    let off = 0;
    for (const { geo, rel } of items) {
      const n = geo.attributes.position.count;
      if (m4.fromArray(rel).determinant() < 0) {
        for (const name of names) {
          const a = out.attributes[name], size = a.itemSize, arr = a.array;
          for (let t = off; t + 2 < off + n; t += 3) for (let c = 0; c < size; c++) {
            const p = (t + 1) * size + c, q = (t + 2) * size + c;
            const s = arr[p]; arr[p] = arr[q]; arr[q] = s;
          }
        }
      }
      off += n;
    }
  }
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}
