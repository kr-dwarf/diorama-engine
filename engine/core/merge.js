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
// 0.36: pieces whose materials differ only in color are joined too. Their colors go into the corners of the joined
// mesh (a color for each vertex) and it is drawn with one white material that uses them, so it looks the same. This
// is only done for the shared palette's plain materials (not see-through, not glowing, no pictures) whose color the
// part never changed while it was tried. A car of seven colors becomes one or two meshes. Painting still works: it
// changes the corner colors (see paint.js).

export const PROBE = {
  dayPhase: ['dawn', 'day', 'dusk', 'night'],
  season: ['spring', 'summer', 'autumn', 'winter'],
  weather: ['clear', 'cloudy', 'rain', 'snow', 'fog'],
  time: [0, 3, 6, 9, 12, 15, 18, 21],
  inside: [false, true], // 0.85: roofs lifted to show the insides
  festival: [false, true], // 0.87: stalls and lights open for a festival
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
export function mergeStill(THREE, root, { mod, state = {}, repaint, scope = root, palette = null } = {}) {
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
  // The look of each material at the start; one that the part changes in place is never baked into corner colors
  const looks = new Map();
  const lookOf = m => {
    const e = m.emissive || m.color;
    return [m.color.r, m.color.g, m.color.b, e.r, e.g, e.b, m.emissiveIntensity, m.opacity, m.transparent ? 1 : 0, m.visible ? 1 : 0];
  };
  const sameLook = (m, l) => {
    const e = m.emissive || m.color;
    return l[0] === m.color.r && l[1] === m.color.g && l[2] === m.color.b && l[3] === e.r && l[4] === e.g && l[5] === e.b &&
      l[6] === m.emissiveIntensity && l[7] === m.opacity && l[8] === (m.transparent ? 1 : 0) && l[9] === (m.visible ? 1 : 0);
  };
  if (palette) for (const m of meshes) if (!Array.isArray(m.material) && m.material.color && palette.isShared(m.material) && !looks.has(m.material)) looks.set(m.material, lookOf(m.material));
  const changedMats = new Set();
  // Everything the trying may move is put back afterwards, so the part looks just as it was built
  const keep = [];
  root.traverse(o => keep.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone(), o.visible, o.material]));
  const putBack = () => { for (const [o, p, q, sc, v, m] of keep) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(sc); o.visible = v; if (m !== undefined) o.material = m; } };
  // still[i]: the first group in the mesh's chain it never moved, hid or showed against (0 is the scope itself);
  // a mesh whose material, shape or parent changed, or that moved against its own parent, is live everywhere
  const live = new Set();
  // 0.89: a mesh that only swaps its material (snow on a roof in winter, a wet look in the rain) but never moves or
  // hides is live here too, but may be drawn with other parts' pieces by area (areas.js rebuilds when it swaps)
  const swapped = new Set();
  const still = meshes.map(() => 0);
  const compare = () => {
    for (const [m, l] of looks) if (!changedMats.has(m) && !sameLook(m, l)) changedMats.add(m);
    const now = snap();
    for (let i = 0; i < meshes.length; i++) {
      if (live.has(i)) continue;
      const a = base[i], b = now[i];
      if (a.geo !== b.geo || a.parent !== b.parent) { live.add(i); continue; }
      if (a.mat !== b.mat) swapped.add(i);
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
  const swapOnly = new Set();
  for (const i of swapped) if (!live.has(i)) { swapOnly.add(i); live.add(i); }
  if (typeof mod.react === 'function' && listens.length) { try { mod.react(root, { ...state }); if (repaint) repaint(); } catch (e) { /* as before */ } }
  // A mesh added or taken away by react or tick means the part rebuilds itself: leave it alone
  let count = 0;
  scope.traverse(o => { if (o.isMesh) count++; });
  if (count !== before) return { merged: 0, before, after: before };

  const groups = new Map();
  const bakeGroups = new Set();
  const plain = m => !m.children.length && !m.isInstancedMesh && !m.isSkinnedMesh && !Array.isArray(m.material) && m.onBeforeRender === THREE.Mesh.prototype.onBeforeRender &&
    !(m.userData && (m.userData.keep || m.userData.car || m.userData.noMerge)) && m.geometry && m.geometry.isBufferGeometry && m.geometry.attributes.position && !m.geometry.morphAttributes.position &&
    m.geometry.drawRange.start === 0 && m.geometry.drawRange.count === Infinity;
  meshes.forEach((m, i) => {
    if (live.has(i)) {
      if (swapOnly.has(i) && scope === root && still[i] === 0 && base[i].at[0].vis && plain(m)) m.userData.areaOk = true;
      return;
    }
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
    let sig = palette ? bakeSig(m.material, palette, changedMats) : null;
    const plainAttrs = Object.keys(g.attributes).filter(a => a !== 'color' && a !== 'uv').sort().join(',');
    if (plainAttrs !== 'normal,position' || g.attributes.position.itemSize !== 3) sig = null;
    const attrs = sig ? 'plain' : Object.keys(g.attributes).sort().join(',');
    const key = `${anchor.uuid}|${sig ? 'bake:' + sig : m.material.uuid}|${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}|${m.renderOrder}|${m.frustumCulled ? 1 : 0}|${attrs}|${g.index ? 'i' : 'n'}`;
    if (!groups.has(key)) { groups.set(key, []); if (sig) bakeGroups.add(groups.get(key)); }
    groups.get(key).push({ i, anchor, rel: base[i].at[j].rel });
  });
  let merged = 0;
  const done = [];
  // Pieces fixed to the part itself (not to a group that moves) may also be drawn with other parts' pieces (0.89)
  const fixed = list => scope === root && list.every(({ anchor }) => anchor === root);
  for (const list of groups.values()) {
    if (list.length < MIN_GROUP) { if (fixed(list)) meshes[list[0].i].userData.areaOk = true; continue; }
    const first = meshes[list[0].i];
    const mats = new Set(list.map(({ i }) => meshes[i].material));
    let material = first.material, geo;
    const bake = bakeGroups.has(list);
    if (bake && mats.size > 1) {
      // Several colors: each piece's color goes into its corners, drawn with one white material
      geo = joinGeometries(THREE, list.map(({ i, rel }) => ({ geo: cornerColored(THREE, meshes[i]), rel })));
      material = bakedMaterial(first.material);
    } else if (bake && first.material.vertexColors) {
      geo = joinGeometries(THREE, list.map(({ i, rel }) => ({ geo: cornerColored(THREE, meshes[i]), rel })));
    } else if (bake) {
      geo = joinGeometries(THREE, list.map(({ i, rel }) => ({ geo: plainOf(THREE, meshes[i].geometry), rel })));
    } else {
      geo = joinGeometries(THREE, list.map(({ i, rel }) => ({ geo: meshes[i].geometry, rel })));
    }
    if (!geo) continue;
    const one = new THREE.Mesh(geo, material);
    one.castShadow = first.castShadow;
    one.receiveShadow = first.receiveShadow;
    one.renderOrder = first.renderOrder;
    one.frustumCulled = first.frustumCulled;
    one.userData.merged = list.length;
    if (fixed(list)) one.userData.areaOk = true;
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
  if (merged && repaint) { try { repaint(); } catch (e) { /* as before */ } }
  return { merged, before, after };
}

// What a material looks like apart from its color (0.36), or null when its color must not go into corners: only the
// shared palette's plain materials qualify, and only while nothing changed them
const sigs = new WeakMap();
const SKIP_KEYS = new Set(['uuid', 'name', 'color', 'vertexColors', 'userData', 'version']);
function bakeSig(m, palette, changedMats) {
  if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || !palette.isShared(m) || changedMats.has(m)) return null;
  if (sigs.has(m)) return sigs.get(m);
  let sig = null;
  const plain = !m.transparent && m.opacity === 1 && m.visible && !m.wireframe && m.alphaTest === 0 &&
    (!m.emissive || m.emissive.getHex() === 0 || m.emissiveIntensity === 0) &&
    (!m.vertexColors || m.color.getHex() === 0xffffff) &&
    !Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') && !Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') &&
    !Object.keys(m).some(k => /map$/i.test(k) && m[k]) && !(m.clippingPlanes && m.clippingPlanes.length) &&
    !(m.defines && Object.keys(m.defines).some(k => k !== 'STANDARD'));
  if (plain) {
    const parts = [];
    for (const k of Object.keys(m).sort()) {
      if (SKIP_KEYS.has(k) || k.startsWith('_')) continue;
      const v = m[k];
      if (v === null || ['number', 'string', 'boolean'].includes(typeof v)) parts.push(`${k}=${v}`);
      else if (v && v.isColor) parts.push(`${k}=${v.getHexString()}`);
    }
    sig = parts.join(';');
  }
  sigs.set(m, sig);
  return sig;
}
// The piece's shape alone (position, normal and its triangles), for joining pieces of one plain material
function plainOf(THREE, g) {
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.attributes.position);
  out.setAttribute('normal', g.attributes.normal);
  if (g.index) out.setIndex(g.index);
  return out;
}
// One white material, using corner colors, for each kind of plain material
const baked = new Map();
function bakedMaterial(like) {
  const sig = sigs.get(like) || '';
  let m = baked.get(sig);
  if (!m) {
    m = like.clone();
    m.color.setRGB(1, 1, 1);
    m.vertexColors = true;
    m.userData = { cornerColors: true };
    baked.set(sig, m);
  }
  return m;
}
// A stand-in geometry with the piece's color in its corners: the material's color, times the corner colors it
// already had (as first built, before any painting)
function cornerColored(THREE, mesh) {
  const g = mesh.geometry, m = mesh.material;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.attributes.position);
  out.setAttribute('normal', g.attributes.normal);
  if (g.index) out.setIndex(g.index);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const own = g.attributes.color;
  const base = g.userData && g.userData.cornerBase ? g.userData.cornerBase.base : null;
  const tint = m.color;
  for (let i = 0; i < n; i++) {
    let r = 1, gg = 1, b = 1;
    if (own && m.vertexColors) {
      if (base) { r = base[i * 3]; gg = base[i * 3 + 1]; b = base[i * 3 + 2]; } else { r = own.getX(i); gg = own.getY(i); b = own.getZ(i); }
    }
    arr[i * 3] = r * tint.r; arr[i * 3 + 1] = gg * tint.g; arr[i * 3 + 2] = b * tint.b;
  }
  out.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return out;
}

// One geometry from several, each moved by its matrix (in the part's own frame)
export function joinGeometries(THREE, items) {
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
