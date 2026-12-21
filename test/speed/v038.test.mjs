// 0.38: big scenes open as fast as in 0.36 again. A kind that uses its random numbers and comes 32 times or more is
// drawn from look-alikes while the scene loads, and each copy then takes its own exact shape over the next pictures
// (or at the first step), so the picture ends up the same as 0.37's. Shapes are worked out with remembered text. And a
// seventh set, the fishing quay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { shapeOf } = await import(pathToFileURL(join(root, 'engine/core/batch.js')).href);
const empty = (w = 24, d = 24) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d }, parts: [], movers: [] });
function town(ref, n, params = {}) {
  const s = empty(60, 60);
  for (let i = 0; i < n; i++) s.parts.push({ id: `h${i}`, part: ref, at: [2 + (i % 12) * 4, 2 + Math.floor(i / 12) * 4], rotate: 0, params: { ...params } });
  return s;
}

// Every triangle drawn, by its color and where its middle is in the world, copies of an InstancedMesh included.
// Places are rounded to a millimetre, and a triangle that is one millimetre step off in the other picture still
// counts as the same one: a point sitting right on a rounding edge (3.0485) can tip either way by float noise alone.
const q = v => { const r = Math.round(v * 1000); return r === 0 ? 0 : r; };
function picture(e) {
  e.drawStats(); // brings the copies drawn together up to date, as a picture would
  e.scene.updateMatrixWorld(true);
  const out = new Map();
  let meshes = 0;
  const m = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  e.scene.traverseVisible(o => {
    if (!o.isMesh) return;
    meshes++;
    const g = o.geometry, P = g.attributes.position, C = o.material.vertexColors && g.attributes.color;
    const T = (g.index ? g.index.count : P.count) / 3;
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      if (o.isInstancedMesh) { o.getMatrixAt(k, m); m.premultiply(o.matrixWorld); } else m.copy(o.matrixWorld);
      for (let t = 0; t < T; t++) {
        const i = [0, 1, 2].map(j => (g.index ? g.index.getX(t * 3 + j) : t * 3 + j));
        a.fromBufferAttribute(P, i[0]).applyMatrix4(m); b.fromBufferAttribute(P, i[1]).applyMatrix4(m); c.fromBufferAttribute(P, i[2]).applyMatrix4(m);
        const col = o.material.color.clone();
        if (C) col.multiply(new THREE.Color().setRGB(C.getX(i[0]), C.getY(i[0]), C.getZ(i[0])));
        const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3, hex = col.getHexString();
        const key = `${hex}|${q(x)},${q(y)},${q(z)}`;
        out.set(key, (out.get(key) || 0) + 1);
      }
    }
  });
  return { out, meshes };
}
function differences(A, B) {
  const left = new Map(), right = new Map(); // triangles one picture has more of than the other
  for (const k of new Set([...A.out.keys(), ...B.out.keys()])) {
    const d = (A.out.get(k) || 0) - (B.out.get(k) || 0);
    if (d > 0) left.set(k, d); else if (d < 0) right.set(k, -d);
  }
  let n = 0;
  for (const [k, count] of left) {
    let c = count;
    const [hex, at] = k.split('|'), [x, y, z] = at.split(',').map(Number);
    for (let dx = -1; dx <= 1 && c; dx++) for (let dy = -1; dy <= 1 && c; dy++) for (let dz = -1; dz <= 1 && c; dz++) {
      const near = `${hex}|${q((x + dx) / 1000)},${q((y + dy) / 1000)},${q((z + dz) / 1000)}`, r = right.get(near) || 0;
      const take = Math.min(r, c);
      if (take) { c -= take; if (r === take) right.delete(near); else right.set(near, r - take); }
    }
    n += c;
  }
  for (const r of right.values()) n += r;
  return n;
}


test('many copies of a random kind open as look-alikes and end up drawn exactly', async () => {
  const s = town('house-basic@1', 40);
  const a = makeEngine({ batch: false }); await a.loadScene(s);
  const b = makeEngine(); await b.loadScene(s);
  let st = b.drawStats();
  assert.equal(st.copies, 40, 'all drawn together at once');
  assert.ok(st.refining >= 39, `copies still to refine: ${st.refining}`);
  assert.equal(st.exact, 0);
  b.step(1); a.step(1);
  st = b.drawStats();
  assert.equal(st.refining, 0);
  assert.equal(st.exact + st.alone, 40, 'every copy has its own shape now');
  assert.equal(differences(picture(a), picture(b)), 0, 'the same picture as copies drawn one by one');
  for (const set of [e => { e.clock.set(22); e.setSeason('winter'); e.setWeather('snow'); }]) {
    set(a); set(b); a.step(20); b.step(20);
    assert.equal(differences(picture(a), picture(b)), 0, 'and at night in snow');
  }
});

test('a kind whose copies all differ stays with the look-alikes, with nothing left alone', async () => {
  const e = makeEngine(); await e.loadScene(town('tree-basic@1', 48, { height: 3.2 }));
  e.step(1);
  const st = e.drawStats();
  assert.equal(st.copies, 48);
  assert.equal(st.alone, 0);
  assert.equal(st.exact, 0);
  assert.equal(st.batches, 1);
  assert.equal(st.refining, 0);
});

test('editing, removing and loading again while copies wait to be refined', async () => {
  const e = makeEngine(); await e.loadScene(town('house-basic@1', 40));
  assert.ok(e.drawStats().refining > 0);
  assert.notEqual(e.remove({ kind: 'part', id: 'h3' }), false);
  assert.equal((await e.edit({ kind: 'part', id: 'h5' }, { at: [50, 54] })).ok, true);
  e.step(1);
  const st = e.drawStats();
  assert.equal(st.parts, 39);
  assert.equal(st.refining, 0);
  assert.equal(st.exact + st.alone, 39);
  assert.deepEqual(e.serialize().parts.find(p => p.id === 'h5').at, [50, 54]);
  await e.loadScene(town('house-basic@1', 40));
  await e.loadScene(empty());
  assert.equal(e.drawStats().refining, 0, 'a new scene drops the old queue');
  const off = makeEngine({ exact: false }); await off.loadScene(town('house-basic@1', 40));
  off.step(1);
  assert.equal(off.drawStats().exact, 0, 'exact: false keeps 0.36 look-alikes');
});

test('shapes worked out with remembered text still tell builds apart', () => {
  const box = (c, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: c })); m.position.y = y; const g = new THREE.Group(); g.add(m); return g; };
  assert.equal(shapeOf(box('#ff0000', 0)), shapeOf(box('#ff0000', 0)));
  assert.notEqual(shapeOf(box('#ff0000', 0)), shapeOf(box('#00ff00', 0)));
  assert.notEqual(shapeOf(box('#ff0000', 0)), shapeOf(box('#ff0000', 0.5)));
  const lit = box('#ff0000', 0); lit.userData.lightsOn = true;
  const dark = box('#ff0000', 0); dark.userData.lightsOn = false;
  assert.notEqual(shapeOf(lit), shapeOf(dark));
});

test('the fishing quay set is named, frozen, goes down in every turn and away in one undo', async () => {
  const idx = JSON.parse(readFileSync(join(root, 'sets/index.json'), 'utf8'));
  assert.ok(idx.sets.includes('fishing-quay'));
  assert.ok(idx.sets.length >= 7);
  const set = JSON.parse(readFileSync(join(root, 'sets/fishing-quay/set.json'), 'utf8'));
  assert.ok(set.title.en && set.title.ko && set.about.en && set.about.ko);
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  for (const it of set.items) assert.ok(frozen[it.ref], `${it.ref} is frozen`);
  const e = makeEngine();
  await e.loadScene(empty(40, 40));
  for (const rot of [0, 90, 180, 270]) {
    const res = await e.placeSet('fishing-quay', { gx: 20, gz: 20 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(res.placed, 14);
    assert.equal(res.missed, 0);
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, 0);
  }
});
