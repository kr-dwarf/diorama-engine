// Repeated parts drawn together (0.13).
// A big ground can hold thousands of copies of one part, such as a forest of trees. Drawing each copy as its own
// set of meshes costs one draw call per piece per copy, which a phone cannot keep up with. So once a scene holds
// BATCH_FROM copies of the same part with the same settings, the engine builds a few look-alike copies of that part
// once (the variants) and draws every copy from them: one InstancedMesh per piece of each variant.
// Each copy takes the variant its id picks, so the same scene always looks the same.
// The variants still get react and tick like any part, so seasons, weather, lights and swaying keep working;
// every copy of a variant shows what its variant shows.
// Parts that move, take poses or listen to 'traffic' (which depends on each copy's turn) are never batched.
import * as THREE from 'three';

export const BATCH_FROM = 32;
export const BATCH_VARIANTS = 6;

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
  const tmp = new THREE.Matrix4();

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

  function create(key, mod) {
    const b = { key, mod, variants: [], members: new Map(), dirty: true, failed: null };
    for (let i = 0; i < BATCH_VARIANTS; i++) {
      const obj = makeVariant(key, i);
      if (!obj || !obj.isObject3D) throw new Error('build did not return a 3D object');
      const root = new THREE.Group();
      root.add(obj);
      const v = { root, obj, pieces: [], base: null, ids: [] };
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

  const pickVariant = id => ((variantOf(id) % BATCH_VARIANTS) + BATCH_VARIANTS) % BATCH_VARIANTS;
  function variant(key, id) { return batches.get(key).variants[pickVariant(id)]; }
  function add(key, id, holder) {
    const b = batches.get(key);
    const v = pickVariant(id);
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

  // Before each picture: copy each variant's pieces to every copy that uses it.
  // Copies only change when a part is added, removed or seated again (dirty); pieces move when a variant's tick moves them.
  function sync() {
    for (const b of [...batches.values()]) {
      if (b.failed) continue;
      if (b.dirty) {
        for (const v of b.variants) v.ids = [];
        for (const [id, m] of b.members) { m.holder.updateMatrix(); b.variants[m.v].ids.push(id); }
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
            tmp.fromArray(p.rel);
            const rel = tmp.clone();
            for (let k = 0; k < n; k++) p.im.setMatrixAt(k, tmp.multiplyMatrices(b.members.get(v.ids[k]).holder.matrix, rel));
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
    create, variant, add, remove, react, tick, sync, dispose,
    markDirty() { for (const b of batches.values()) b.dirty = true; },
    keys: () => [...batches.keys()],
    stats() {
      let meshes = 0, copies = 0;
      for (const b of batches.values()) { copies += b.members.size; for (const v of b.variants) for (const p of v.pieces) if (p.im) meshes++; }
      return { batches: batches.size, copies, meshes };
    },
  };
}
