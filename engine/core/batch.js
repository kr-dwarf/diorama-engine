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
// On a big ground (0.65: more than 16 squares, see engine/ground/ground.js) a kind joins look-alikes from fewer copies:
// a big land holds many kinds, a few dozen of each, and every copy drawn alone costs a handful of draw calls.
// Small grounds (every example scene) keep BATCH_FROM, so they look as before.
export const BIG_BATCH_FROM = 12;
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

// A rough copy of a piece for copies far away (0.39): corners that fall in the same small cube (cell wide) become one
// corner at their middle, and triangles that fold away are dropped. Each triangle keeps its own corner colors, so a
// piece joined from several colors keeps them. Returns null when that would not save much, or for a piece drawn
// with a picture on it.
export function roughShape(geo, cell, material) {
  const pos = geo.attributes.position;
  if (!pos || !(cell > 0) || (material && (material.map || Array.isArray(material)))) return null;
  const idx = geo.index, col = geo.attributes.color;
  const tris = idx ? idx.count / 3 : pos.count / 3;
  if (tris < 8) return null;
  const at = new Map(), sum = [], of = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
    let c = at.get(k);
    if (c === undefined) { c = sum.length / 4; at.set(k, c); sum.push(0, 0, 0, 0); }
    sum[c * 4] += x; sum[c * 4 + 1] += y; sum[c * 4 + 2] += z; sum[c * 4 + 3]++;
    of[i] = c;
  }
  const seen = new Set(), outP = [], outC = [];
  const corner = i => idx ? idx.getX(i) : i;
  for (let t = 0; t < tris; t++) {
    const a = corner(t * 3), b = corner(t * 3 + 1), c = corner(t * 3 + 2);
    const ca = of[a], cb = of[b], cc = of[c];
    if (ca === cb || cb === cc || ca === cc) continue;
    // the same three corners the same way round once; turned the other way it faces elsewhere and stays
    const m = Math.min(ca, cb, cc), key = m === ca ? `${ca},${cb},${cc}` : m === cb ? `${cb},${cc},${ca}` : `${cc},${ca},${cb}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const [v, cl] of [[a, ca], [b, cb], [c, cc]]) {
      const n = sum[cl * 4 + 3];
      outP.push(sum[cl * 4] / n, sum[cl * 4 + 1] / n, sum[cl * 4 + 2] / n);
      if (col) outC.push(col.getX(v), col.getY(v), col.getZ(v));
    }
  }
  if (outP.length / 9 > tris * 0.6) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(outP, 3));
  if (col) out.setAttribute('color', new THREE.Float32BufferAttribute(outC, 3));
  if (geo.attributes.normal) out.computeVertexNormals();
  out.computeBoundingSphere();
  return out;
}

// group: where the instanced meshes go (the parts group, so picking finds them).
// makeVariant(batchKey, i) -> Object3D, or throws. variantOf(id) -> whole number.
// state(name) -> the current value of a signal. onFail(key, why): a variant broke; the engine draws the copies one by one again.
// Copies grouped by squares of the ground, BUCKET cells a side (0.41), each with a ball around their places
// The squares are made big enough to hold about BUCKET_COPIES copies each, and at least BUCKET cells a side.
export const BUCKET = 16, BUCKET_COPIES = 48;
export function bucketsOf(places, n) {
  const map = new Map(), of = new Uint32Array(n);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let k = 0; k < n; k++) {
    const x = places[k * 16 + 12], z = places[k * 16 + 14];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  const side = Math.max(BUCKET, Math.sqrt(((x1 - x0 + 1) * (z1 - z0 + 1) * BUCKET_COPIES) / Math.max(1, n)));
  for (let k = 0; k < n; k++) {
    const x = places[k * 16 + 12], z = places[k * 16 + 14];
    const key = Math.floor((x - x0) / side) * 65536 + Math.floor((z - z0) / side);
    let q = map.get(key);
    if (!q) map.set(key, (q = { i: map.size, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity }));
    of[k] = q.i;
    const y = places[k * 16 + 13];
    if (x < q.x0) q.x0 = x; if (x > q.x1) q.x1 = x;
    if (y < q.y0) q.y0 = y; if (y > q.y1) q.y1 = y;
    if (z < q.z0) q.z0 = z; if (z > q.z1) q.z1 = z;
  }
  const list = [];
  for (const q of map.values()) {
    q.x = (q.x0 + q.x1) / 2; q.y = (q.y0 + q.y1) / 2; q.z = (q.z0 + q.z1) / 2;
    q.r = Math.hypot(q.x1 - q.x, q.y1 - q.y, q.z1 - q.z);
    list.push(q);
  }
  return { list, of, ok: new Uint8Array(list.length) };
}

export function createBatcher({ group, makeVariant, variantOf, state, onFail, free = o => o.traverse(x => { if (x.geometry) x.geometry.dispose(); }) }) {
  const batches = new Map();
  // What the camera can see (0.39): keep(x, y, z, reach) says whether a copy at that place, reaching that far
  // from it, is drawn. Copies it turns down are left out of the instance buffers, so neither the picture nor the
  // shadows draw them. null draws every copy.
  let keep = null, viewChanged = false;
  // Far copies throw no shadow (0.40): their shadow would cover a few pixels at most
  let farShade = false;
  const box = new THREE.Box3(), corner = new THREE.Vector3();
  function reachOf(root) {
    root.updateMatrixWorld(true);
    box.setFromObject(root);
    if (box.isEmpty()) return 0;
    let r = 0;
    for (let k = 0; k < 8; k++) {
      corner.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z);
      r = Math.max(r, corner.length());
    }
    return r;
  }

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
    const b = { key, mod, variants: [], members: new Map(), dirty: true, failed: null, exact, reach: 0 };
    for (let i = 0; i < (exact ? 1 : BATCH_VARIANTS); i++) {
      const obj = makeVariant(key, i, exact);
      if (!obj || !obj.isObject3D) throw new Error('build did not return a 3D object');
      const root = new THREE.Group();
      root.add(obj);
      const v = { root, obj, pieces: [], base: null, ids: [], places: new Float32Array(0), show: null, packed: new Float32Array(0), far: [], packedFar: new Float32Array(0), farIds: [], mid: [], packedMid: new Float32Array(0), midIds: [] };
      b.reach = Math.max(b.reach, reachOf(root));
      root.updateMatrixWorld(true);
      obj.traverse(o => {
        if (!o.isMesh || !o.geometry) return;
        v.pieces.push({ mesh: o, rel: new Float32Array(16).fill(NaN), im: null, cap: 0, shown: true, moved: true, far: null, fim: null, fcap: 0, mim: null, sim: null, mcap: 0 });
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
    for (const v of b.variants) for (const p of v.pieces) dropPiece(p);
  }
  function dropPiece(p) {
    if (p.im) { group.remove(p.im); p.im.dispose(); p.im = null; p.cap = 0; }
    if (p.fim) { group.remove(p.fim); p.fim.dispose(); p.fim = null; p.fcap = 0; }
    dropMid(p);
  }
  function dropMid(p) {
    if (p.mim) { group.remove(p.mim); p.mim.dispose(); p.mim = null; }
    if (p.sim) { group.remove(p.sim); p.sim.dispose(); p.sim = null; }
    p.mcap = 0;
  }

  function dispose(key) {
    const b = batches.get(key);
    if (!b) return;
    dropMeshes(b);
    for (const v of b.variants) {
      free(v.root);
      for (const p of v.pieces) if (p.far && p.far !== p.mesh.geometry) p.far.dispose();
    }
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
  // Which copies of a variant the camera draws in full (v.show, null for all of them) and which as a rough copy
  // (v.far), and which in full with a shadow cast from the rough copy (v.mid, 0.40). keep() answers 0 (not drawn),
  // 1 (rough, no shadow), 2 (in full, rough shadow) or 3 (in full); true counts as 3. Returns true when that changed.
  const same = (x, y) => x.length === y.length && x.every((k, i) => k === y[i]);
  function pickShown(b, v) {
    const oldShow = v.show, oldFar = v.far, oldMid = v.mid;
    if (!keep) { v.show = null; v.far = []; v.mid = []; return (oldShow !== null ? 1 : 0) | (oldFar.length ? 2 : 0) | (oldMid.length ? 4 : 0); }
    const n = v.ids.length, pl = v.places, near = [], far = [], mid = [];
    // Copies are asked in squares of the ground (0.41): a square that keep.region() says holds nothing to draw is
    // passed over whole. The answers are the same as asking each copy, only quicker when much is off screen.
    const qs = keep.region && v.buckets && v.buckets.list.length > 1 ? v.buckets : null;
    if (qs) {
      const ok = qs.ok, of = qs.of, list = qs.list;
      for (let i = 0; i < list.length; i++) { const q = list[i]; ok[i] = keep.region(q.x, q.y, q.z, q.r + b.reach, b.reach) ? 1 : 0; }
      for (let k = 0; k < n; k++) {
        if (!ok[of[k]]) continue;
        const c = keep(pl[k * 16 + 12], pl[k * 16 + 13], pl[k * 16 + 14], b.reach);
        if (c === 1) far.push(k); else if (c === 2) mid.push(k); else if (c) near.push(k);
      }
    } else for (let k = 0; k < n; k++) {
      const c = keep(pl[k * 16 + 12], pl[k * 16 + 13], pl[k * 16 + 14], b.reach);
      if (c === 1) far.push(k); else if (c === 2) mid.push(k); else if (c) near.push(k);
    }
    v.show = near.length === n ? null : near;
    v.far = far;
    v.mid = mid;
    // Which lists changed (0.41): 1 the copies in full, 2 the rough ones, 4 those with a rough shadow; only those are filled again
    const nearChanged = oldShow === null || v.show === null ? oldShow !== v.show : !same(oldShow, v.show);
    return (nearChanged ? 1 : 0) | (same(oldFar, far) ? 0 : 2) | (same(oldMid, mid) ? 0 : 4);
  }
  function pack(v, list, key) {
    const buf = key === 'far' ? 'packedFar' : key === 'mid' ? 'packedMid' : 'packed';
    if (v[buf].length < list.length * 16) v[buf] = new Float32Array(Math.max(16, list.length) * 16);
    for (let k = 0; k < list.length; k++) v[buf].set(v.places.subarray(list[k] * 16, list[k] * 16 + 16), k * 16);
    return v[buf];
  }
  function instanced(b, p, geo, cap) {
    const im = new THREE.InstancedMesh(geo, p.mesh.material, cap);
    im.name = `batch:${b.key}`;
    im.castShadow = p.mesh.castShadow;
    im.receiveShadow = p.mesh.receiveShadow;
    im.renderOrder = p.mesh.renderOrder;
    im.userData.batch = b.key;
    group.add(im);
    return im;
  }
  function fill(im, places, rel, ids, n) {
    im.count = n;
    placeAll(places, rel, im.instanceMatrix.array, n);
    im.instanceMatrix.needsUpdate = true;
    im.userData.ids = ids;
    im.boundingSphere = null;
    im.boundingBox = null;
  }

  // Before each picture: copy each variant's pieces to every copy that uses it.
  // Copies only change when a part is added, removed or seated again (dirty); pieces move when a variant's tick moves them.
  function sync() {
    const looked = viewChanged;
    viewChanged = false;
    for (const b of [...batches.values()]) {
      if (b.failed) continue;
      if (b.dirty) {
        for (const v of b.variants) v.ids = [];
        for (const [id, m] of b.members) { m.holder.updateMatrix(); b.variants[m.v].ids.push(id); }
        // Each copy's place, kept side by side so a swaying piece can be copied fast (0.28)
        for (const v of b.variants) {
          if (v.places.length < v.ids.length * 16) v.places = new Float32Array(Math.max(16, v.ids.length) * 16);
          for (let k = 0; k < v.ids.length; k++) v.places.set(b.members.get(v.ids[k]).holder.matrix.elements, k * 16);
          v.buckets = bucketsOf(v.places, v.ids.length);
        }
      }
      for (const v of b.variants) {
        relMatrices(v);
        const total = v.ids.length;
        const shownNow = (b.dirty || looked) ? pickShown(b, v) : 0;
        const reshown = shownNow & 1, refar = shownNow & 2, remid = shownNow & 4;
        // The copies drawn, packed side by side, and their ids in the same order (picking reads them)
        let places = v.places, ids = v.ids;
        if (v.show) {
          if (b.dirty || reshown || !v.shownIds) { pack(v, v.show, 'near'); v.shownIds = v.show.map(k => v.ids[k]); }
          places = v.packed; ids = v.shownIds;
        } else v.shownIds = null;
        if (b.dirty || refar || !v.farIds) {
          if (v.far.length) pack(v, v.far, 'far');
          v.farIds = v.far.map(k => v.ids[k]);
        }
        if (b.dirty || remid || !v.midIds) {
          if (v.mid.length) pack(v, v.mid, 'mid');
          v.midIds = v.mid.map(k => v.ids[k]);
        }
        const n = ids.length, nf = v.far.length, nm = v.mid.length;
        for (const p of v.pieces) {
          if (!total) { dropPiece(p); continue; }
          let fresh = false;
          if (!p.im || p.cap < total) {
            if (p.im) { group.remove(p.im); p.im.dispose(); }
            p.cap = Math.max(16, 1 << Math.ceil(Math.log2(total)));
            p.im = instanced(b, p, p.mesh.geometry, p.cap);
            fresh = true;
          }
          p.im.material = p.mesh.material;
          p.im.visible = p.shown && n > 0;
          if (b.dirty || p.moved || fresh || reshown) fill(p.im, places, p.rel, ids, n);
          // Rough copies far away (0.39), made the first time a copy is that far
          if ((nf || nm) && !p.far) p.far = roughShape(p.mesh.geometry, b.reach / 5, p.mesh.material) || p.mesh.geometry;
          if (nf || p.fim) {
            let ffresh = false;
            if (nf && (!p.fim || p.fcap < total)) {
              if (p.fim) { group.remove(p.fim); p.fim.dispose(); }
              p.fcap = Math.max(16, 1 << Math.ceil(Math.log2(total)));
              p.fim = instanced(b, p, p.far, p.fcap);
              ffresh = true;
            }
            p.fim.material = p.mesh.material;
            p.fim.visible = p.shown && nf > 0;
            p.fim.castShadow = farShade && p.mesh.castShadow;
            if (b.dirty || p.moved || ffresh || refar) fill(p.fim, v.packedFar, p.rel, v.farIds, nf);
          }
          // Copies in full whose shadow is drawn from the rough copy (0.40): one mesh for the picture, with no shadow,
          // and one the picture never draws (layer 1, which only the sun's shadow camera sees) for the shadow.
          // A piece with no rough copy keeps its own shadow and needs no second mesh.
          if (nm || p.mim) {
            const rough = !!(p.far && p.far !== p.mesh.geometry && p.mesh.castShadow);
            let mfresh = false;
            if (nm && (!p.mim || p.mcap < total || !!p.sim !== rough)) {
              dropMid(p);
              p.mcap = Math.max(16, 1 << Math.ceil(Math.log2(total)));
              p.mim = instanced(b, p, p.mesh.geometry, p.mcap);
              if (rough) {
                p.sim = instanced(b, p, p.far, p.mcap);
                p.sim.layers.set(1);
                p.sim.receiveShadow = false;
              }
              mfresh = true;
            }
            if (p.mim) {
              p.mim.material = p.mesh.material;
              p.mim.visible = p.shown && nm > 0;
              p.mim.castShadow = p.mesh.castShadow && !p.sim;
              if (b.dirty || p.moved || mfresh || remid) fill(p.mim, v.packedMid, p.rel, v.midIds, nm);
            }
            if (p.sim) {
              p.sim.material = p.mesh.material;
              p.sim.visible = p.shown && nm > 0;
              if (b.dirty || p.moved || mfresh || remid) fill(p.sim, v.packedMid, p.rel, v.midIds, nm);
            }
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
    // How many batches hold a part that moves by itself (0.41: the engine rests when none do)
    ticking() { let n = 0; for (const b of batches.values()) if (!b.failed && b.members.size && typeof b.mod.tick === 'function') n++; return n; },
    setView(fn) { keep = fn || null; viewChanged = true; },
    setFarShadow(on) { farShade = !!on; },
    reachOf: key => (batches.has(key) ? batches.get(key).reach : 0),
    keys: () => [...batches.keys()],
    stats() {
      let meshes = 0, copies = 0, exact = 0, hidden = 0, far = 0, roughShadow = 0;
      for (const b of batches.values()) {
        copies += b.members.size; if (b.exact) exact += b.members.size;
        for (const v of b.variants) {
          far += v.far.length; roughShadow += v.mid.length;
          if (v.show) hidden += v.ids.length - v.show.length - v.far.length - v.mid.length;
          for (const p of v.pieces) { if (p.im) meshes++; if (p.fim) meshes++; if (p.mim) meshes++; if (p.sim) meshes++; }
        }
      }
      return { batches: batches.size, copies, meshes, exact, hidden, far, roughShadow };
    },
  };
}
