// Repeated parts drawn together (0.13).
// A big ground can hold thousands of copies of one part, such as a forest of trees. Drawing each copy as its own
// set of meshes costs one draw call per piece per copy, which a phone cannot keep up with. So once a scene holds
// BATCH_FROM copies of the same part with the same settings, the engine builds a few look-alike copies of that part
// once (the variants) and draws every copy from them: one InstancedMesh per piece of each variant.
// Each copy takes the variant its id picks, so the same scene always looks the same.
// The variants still get react and tick like any part, so seasons, weather, lights and swaying keep working;
// every copy of a variant shows what its variant shows.
// Parts that move, take poses or listen to 'traffic' (which depends on each copy's turn) are never batched.
//
// Exact copies (0.37). Many parts do not use their random numbers at all (a villa, a utility pole, a bench), so every
// copy with the same settings comes out the same. From EXACT_FROM such copies the engine draws them from one variant
// built like the copies themselves, so the picture does not change at all. A copy joins only if its own build has
// the same shape as that variant (shapeOf); a copy that comes out different is drawn by itself as before.
import * as THREE from 'three';

export const BATCH_FROM = 32;
export const BATCH_VARIANTS = 6;
export const EXACT_FROM = 2;

// A short text that is the same for two builds exactly when they draw the same: the tree of objects, where each one
// sits, what shows, the shape of every mesh (all its numbers), its material and the part's own notes in userData.
// isShared(material) says the material is the palette's (one object for every copy).
// Most of the text is the same from copy to copy (names, flags, materials), so each piece of text is hashed once and
// remembered; the shape mixes in the two numbers it gives (0.38, about half the time of 0.37's shapes).
const textMemo = new Map();
function textHash(t) {
  let a = 0x811c9dc5 >>> 0, b = 0x01000193 >>> 0;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 16777619) >>> 0; b = Math.imul(b ^ c, 2246822519) >>> 0; }
  if (textMemo.size > 20000) textMemo.clear();
  const v = [a, b ^ t.length];
  textMemo.set(t, v);
  return v;
}
export function shapeOf(obj, isShared) {
  let h1 = 0x811c9dc5 >>> 0, h2 = 0x01000193 >>> 0;
  const text = t => {
    const v = textMemo.get(t) || textHash(t);
    h1 = Math.imul(h1 ^ v[0], 16777619) >>> 0; h2 = Math.imul(h2 ^ v[1], 2246822519) >>> 0;
    h1 = (h1 ^ (h2 >>> 15)) >>> 0;
  };
  const nums = a => {
    const u = new Uint32Array(a.buffer, a.byteOffset, a.byteLength >> 2);
    for (let i = 0; i < u.length; i++) { h1 = Math.imul(h1 ^ u[i], 16777619) >>> 0; h2 = Math.imul(h2 ^ u[i], 2246822519) >>> 0; }
    text('#' + a.length);
  };
  const seenGeo = new Map(), seenMat = new Map();
  const note = (v, d) => {
    if (d > 4) return '~';
    if (v === null || typeof v !== 'object') return typeof v === 'function' ? 'fn' : JSON.stringify(v) ?? 'u';
    if (v.isObject3D) return 'obj:' + v.name;
    if (v.isMaterial) return 'mat';
    if (v.isColor) return v.getHexString();
    if (v.isVector2 || v.isVector3 || v.isVector4 || v.isEuler || v.isQuaternion) return v.toArray().join(',');
    if (ArrayBuffer.isView(v)) return 'arr' + v.length;
    if (Array.isArray(v)) return '[' + v.map(x => note(x, d + 1)).join(',') + ']';
    return '{' + Object.keys(v).sort().map(k => k + ':' + note(v[k], d + 1)).join(',') + '}';
  };
  const matText = m => {
    if (!m) return '-';
    if (Array.isArray(m)) return '[' + m.map(matText).join(',') + ']';
    if (isShared && isShared(m)) return 'p:' + m.uuid;
    if (!seenMat.has(m)) {
      const keys = Object.keys(m).filter(k => !/^(uuid|id|version|_.*)$/.test(k)).sort();
      seenMat.set(m, `m${seenMat.size}:` + keys.map(k => k + '=' + note(m[k], 1)).join(';'));
    }
    return seenMat.get(m);
  };
  obj.traverse(o => {
    text(`|${o.type}|${o.name}|${o.visible}|${o.castShadow}|${o.receiveShadow}|${o.renderOrder}|${o.frustumCulled}|`);
    o.updateMatrix();
    nums(new Float32Array(o.matrix.elements));
    text(note(o.userData, 0));
    if (o.geometry) {
      const g = o.geometry;
      if (seenGeo.has(g)) text('g' + seenGeo.get(g));
      else {
        seenGeo.set(g, seenGeo.size);
        for (const name of Object.keys(g.attributes).sort()) { const a = g.attributes[name]; text(name + a.itemSize + (a.normalized ? 'n' : '')); nums(a.array); }
        if (g.index) nums(g.index.array);
        text(JSON.stringify(g.groups) + g.drawRange.start + ',' + g.drawRange.count);
      }
    }
    if (o.material) text(matText(o.material));
    text(o.children.length + ';');
  });
  return h1.toString(16) + h2.toString(16);
}

export function batchable(mod) {
  if (!mod || !mod.meta) return false;
  if (mod.meta.kind === 'mover' || typeof mod.pose === 'function') return false;
  return !(mod.meta.listens || []).includes('traffic');
}

// group: where the instanced meshes go (the parts group, so picking finds them).
// makeVariant(batchKey, i) -> Object3D, or throws. variantOf(id) -> whole number.
// state(name) -> the current value of a signal. onFail(key, why): a variant broke; the engine draws the copies one by one again.
export function createBatcher({ group, makeVariant, variantOf, state, onFail }) {
  const batches = new Map();

  function relMatrices(v) {
    v.root.updateMatrixWorld(true);
    for (const p of v.pieces) {
      let shown = true;
      for (let o = p.mesh; o && o !== v.root; o = o.parent) if (!o.visible) { shown = false; break; }
      p.shown = shown;
      const e = p.mesh.matrixWorld.elements;
      let same = true;
      for (let k = 0; k < 16; k++) if (p.rel[k] !== e[k]) { same = false; p.rel[k] = e[k]; }
      p.moved = !same;
    }
  }

  function call(b, what, fn) {
    if (b.failed) return;
    try { fn(); } catch (e) {
      b.failed = `${what}: ${e.message || e}`;
      onFail(b.key, b.failed);
    }
  }

  // exact: null for look-alike variants, or { seed, shape }: one variant built from the copy named seed, whose
  // shape every copy that joins must have.
  function create(key, mod, exact = null) {
    const b = { key, mod, variants: [], members: new Map(), dirty: true, failed: null, exact };
    for (let i = 0; i < (exact ? 1 : BATCH_VARIANTS); i++) {
      const obj = makeVariant(key, i, exact);
      if (!obj || !obj.isObject3D) throw new Error('build did not return a 3D object');
      const root = new THREE.Group();
      root.add(obj);
      const v = { root, obj, pieces: [], base: null, ids: [], places: new Float32Array(0) };
      root.updateMatrixWorld(true);
      obj.traverse(o => {
        if (!o.isMesh || !o.geometry) return;
        v.pieces.push({ mesh: o, rel: new Float32Array(16).fill(NaN), im: null, cap: 0, shown: true, moved: true });
      });
      b.variants.push(v);
    }
    const listens = mod.meta.listens || [];
    if (typeof mod.react === 'function' && listens.length) {
      const st = {};
      for (const s of listens) st[s] = state(s);
      for (const v of b.variants) call(b, 'react', () => mod.react(v.obj, st));
    }
    batches.set(key, b);
    return b;
  }

  function dropMeshes(b) {
    for (const v of b.variants) for (const p of v.pieces) if (p.im) { group.remove(p.im); p.im.dispose(); p.im = null; p.cap = 0; }
  }

  function dispose(key) {
    const b = batches.get(key);
    if (!b) return;
    dropMeshes(b);
    for (const v of b.variants) v.root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    batches.delete(key);
  }

  const pickVariant = (b, id) => { const n = b.variants.length; return ((variantOf(id) % n) + n) % n; };
  function variant(key, id) { const b = batches.get(key); return b.variants[pickVariant(b, id)]; }
  function add(key, id, holder) {
    const b = batches.get(key);
    const v = pickVariant(b, id);
    b.members.set(id, { holder, v });
    b.dirty = true;
    return b.variants[v];
  }

  function remove(key, id) {
    const b = batches.get(key);
    if (!b || !b.members.delete(id)) return false;
    b.dirty = true;
    if (!b.members.size) dispose(key);
    return true;
  }

  function react(name, value) {
    for (const b of batches.values()) {
      if (typeof b.mod.react !== 'function' || !(b.mod.meta.listens || []).includes(name)) continue;
      for (const v of b.variants) call(b, 'react', () => b.mod.react(v.obj, { [name]: value }));
    }
  }

  function tick(dt, now) {
    for (const b of batches.values()) {
      if (typeof b.mod.tick !== 'function') continue;
      for (const v of b.variants) call(b, 'tick', () => b.mod.tick(v.obj, dt, now));
    }
  }

  // out[k] = places[k] × rel for n copies, written straight into the instance buffer. Big grounds hold thousands of
  // copies of a swaying tree, and this runs for every swaying piece before every picture, so it avoids Matrix4 calls.
  // The parts' matrices are affine (last row 0 0 0 1), as Object3D matrices always are.
  function placeAll(places, r, out, n) {
    const r0 = r[0], r1 = r[1], r2 = r[2], r4 = r[4], r5 = r[5], r6 = r[6], r8 = r[8], r9 = r[9], r10 = r[10], r12 = r[12], r13 = r[13], r14 = r[14];
    for (let k = 0, o = 0; k < n; k++, o += 16) {
      const a0 = places[o], a1 = places[o + 1], a2 = places[o + 2], a4 = places[o + 4], a5 = places[o + 5], a6 = places[o + 6];
      const a8 = places[o + 8], a9 = places[o + 9], a10 = places[o + 10], a12 = places[o + 12], a13 = places[o + 13], a14 = places[o + 14];
      out[o] = a0 * r0 + a4 * r1 + a8 * r2;
      out[o + 1] = a1 * r0 + a5 * r1 + a9 * r2;
      out[o + 2] = a2 * r0 + a6 * r1 + a10 * r2;
      out[o + 3] = 0;
      out[o + 4] = a0 * r4 + a4 * r5 + a8 * r6;
      out[o + 5] = a1 * r4 + a5 * r5 + a9 * r6;
      out[o + 6] = a2 * r4 + a6 * r5 + a10 * r6;
      out[o + 7] = 0;
      out[o + 8] = a0 * r8 + a4 * r9 + a8 * r10;
      out[o + 9] = a1 * r8 + a5 * r9 + a9 * r10;
      out[o + 10] = a2 * r8 + a6 * r9 + a10 * r10;
      out[o + 11] = 0;
      out[o + 12] = a0 * r12 + a4 * r13 + a8 * r14 + a12;
      out[o + 13] = a1 * r12 + a5 * r13 + a9 * r14 + a13;
      out[o + 14] = a2 * r12 + a6 * r13 + a10 * r14 + a14;
      out[o + 15] = 1;
    }
  }

  // Before each picture: copy each variant's pieces to every copy that uses it.
  // Copies only change when a part is added, removed or seated again (dirty); pieces move when a variant's tick moves them.
  function sync() {
    for (const b of [...batches.values()]) {
      if (b.failed) continue;
      if (b.dirty) {
        for (const v of b.variants) v.ids = [];
        for (const [id, m] of b.members) { m.holder.updateMatrix(); b.variants[m.v].ids.push(id); }
        // Each copy's place, kept side by side so a swaying piece can be copied fast (0.28)
        for (const v of b.variants) {
          if (v.places.length < v.ids.length * 16) v.places = new Float32Array(Math.max(16, v.ids.length) * 16);
          for (let k = 0; k < v.ids.length; k++) v.places.set(b.members.get(v.ids[k]).holder.matrix.elements, k * 16);
        }
      }
      for (const v of b.variants) {
        relMatrices(v);
        const n = v.ids.length;
        for (const p of v.pieces) {
          if (!n) { if (p.im) { group.remove(p.im); p.im.dispose(); p.im = null; p.cap = 0; } continue; }
          let fresh = false;
          if (!p.im || p.cap < n) {
            if (p.im) { group.remove(p.im); p.im.dispose(); }
            p.cap = Math.max(16, 1 << Math.ceil(Math.log2(n)));
            p.im = new THREE.InstancedMesh(p.mesh.geometry, p.mesh.material, p.cap);
            p.im.name = `batch:${b.key}`;
            p.im.castShadow = p.mesh.castShadow;
            p.im.receiveShadow = p.mesh.receiveShadow;
            p.im.renderOrder = p.mesh.renderOrder;
            p.im.userData.batch = b.key;
            group.add(p.im);
            fresh = true;
          }
          p.im.material = p.mesh.material;
          p.im.visible = p.shown;
          if (b.dirty || p.moved || fresh) {
            p.im.count = n;
            placeAll(v.places, p.rel, p.im.instanceMatrix.array, n);
            p.im.instanceMatrix.needsUpdate = true;
            p.im.userData.ids = v.ids;
            p.im.boundingSphere = null;
            p.im.boundingBox = null;
          }
        }
      }
      b.dirty = false;
    }
  }

  return {
    has: key => batches.has(key),
    exactOf: key => (batches.has(key) ? batches.get(key).exact : null),
    create, variant, add, remove, react, tick, sync, dispose,
    markDirty() { for (const b of batches.values()) b.dirty = true; },
    keys: () => [...batches.keys()],
    stats() {
      let meshes = 0, copies = 0, exact = 0;
      for (const b of batches.values()) { copies += b.members.size; if (b.exact) exact += b.members.size; for (const v of b.variants) for (const p of v.pieces) if (p.im) meshes++; }
      return { batches: batches.size, copies, meshes, exact };
    },
  };
}
