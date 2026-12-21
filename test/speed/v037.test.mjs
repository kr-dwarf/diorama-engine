// 0.37: copies of a part that come out exactly the same are drawn together from 2 copies on (not only from 32), the
// picture stays the same to the last triangle, joining walls and fences take part by their sides, parts that use
// their random numbers stay as they were, and a sixth set, the country farmstead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { shapeOf, EXACT_FROM } = await import(pathToFileURL(join(root, 'engine/core/batch.js')).href);
const empty = (w = 24, d = 24) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d }, parts: [], movers: [] });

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

test('copies that come out the same are drawn together, and the picture does not change at all', async () => {
  for (const name of ['demo', 'city-1980s', 'steam-valley', 'medieval-village', 'harbor']) {
    const a = makeEngine({ batch: false }); await a.loadScene(readScene(name));
    const b = makeEngine(); await b.loadScene(readScene(name));
    const old = makeEngine({ exact: false }); await old.loadScene(readScene(name));
    let fewer = 0;
    for (const set of [() => {}, e => { e.clock.set(22); e.setSeason('winter'); e.setWeather('snow'); }, e => { e.clock.set(6); e.setSeason('autumn'); e.setWeather('rain'); }]) {
      set(a); set(b); a.step(40); b.step(40);
      const pa = picture(a), pb = picture(b);
      assert.equal(differences(pa, pb), 0, `${name}: the same triangles in the same places and colors`);
      fewer = Math.max(fewer, pa.meshes - pb.meshes);
    }
    assert.ok(b.drawStats().exact >= 6, `${name}: ${b.drawStats().exact} copies drawn together exactly`);
    assert.ok(fewer >= 20, `${name}: ${fewer} fewer meshes`);
    assert.equal(old.drawStats().exact, 0, 'exact: false turns it off');
  }
});

test('the shape of a build tells copies apart', () => {
  const pal = { isShared: () => false };
  const box = (y, color = 0xff0000) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color }));
    m.position.y = y; g.add(m); return g;
  };
  assert.equal(shapeOf(box(1), pal.isShared), shapeOf(box(1), pal.isShared));
  assert.notEqual(shapeOf(box(1), pal.isShared), shapeOf(box(1.01), pal.isShared));
  assert.notEqual(shapeOf(box(1), pal.isShared), shapeOf(box(1, 0x00ff00), pal.isShared));
  const hidden = box(1); hidden.children[0].visible = false;
  assert.notEqual(shapeOf(box(1), pal.isShared), shapeOf(hidden, pal.isShared));
  const lit = box(1); lit.userData.lightsOn = true;
  const dark = box(1); dark.userData.lightsOn = false;
  assert.notEqual(shapeOf(lit, pal.isShared), shapeOf(dark, pal.isShared));
  assert.equal(EXACT_FROM, 2);
});

test('parts that use their random numbers are still drawn one by one below 32 copies', async () => {
  const e = makeEngine();
  const parts = [];
  for (let i = 0; i < 8; i++) parts.push({ id: `t${i}`, part: 'tree-basic@1', at: [i * 3, 2] });
  for (let i = 0; i < 4; i++) parts.push({ id: `l${i}`, part: 'streetlamp@1', at: [i * 3, 8] });
  await e.loadScene({ ...empty(), parts });
  const ids = e.batchedIds().sort();
  assert.deepEqual(ids, ['l0', 'l1', 'l2', 'l3'], 'the lamps come out the same, the trees do not');
});

test('fences and walls are drawn together by the sides they join, and stay right when a neighbor comes and goes', async () => {
  const scene = { ...empty(), parts: [] };
  for (let x = 2; x < 12; x++) scene.parts.push({ id: `f${x}`, part: 'fence@1', at: [x, 5] });
  for (let z = 10; z < 16; z++) scene.parts.push({ id: `w${z}`, part: 'stone-wall@1', at: [4, z] });
  const a = makeEngine({ batch: false }); await a.loadScene(scene);
  const b = makeEngine(); await b.loadScene(scene);
  assert.equal(differences(picture(a), picture(b)), 0);
  assert.ok(b.batchedIds().filter(id => id.startsWith('f')).length >= 8, 'the middle of the fence is drawn together');
  for (const e of [a, b]) {
    assert.equal((await e.place('fence@1', { gx: 12, gz: 5 })).ok, true);
    assert.equal((await e.place('fence@1', { gx: 6, gz: 6 })).ok, true);
  }
  assert.equal(differences(picture(a), picture(b)), 0, 'after two more fences');
  for (const e of [a, b]) { await e.undo(); await e.undo(); }
  assert.equal(differences(picture(a), picture(b)), 0, 'after taking them away');
  for (const e of [a, b]) await e.edit({ kind: 'part', id: 'f6' }, { params: { paint: 1 } });
  assert.equal(differences(picture(a), picture(b)), 0, 'after painting one fence white');
});

test('editing, painting, moving and removing a copy drawn together', async () => {
  const scene = { ...empty(), parts: [] };
  for (let i = 0; i < 5; i++) scene.parts.push({ id: `v${i}`, part: 'villa@1', at: [i * 4, 2], params: { floors: 2, brick: 1 } });
  const a = makeEngine({ batch: false }); await a.loadScene(scene);
  const b = makeEngine(); await b.loadScene(scene);
  const [x, y, z] = b.batchedIds().sort();
  assert.ok(z, 'at least three villas come out the same (some keep their lights off at night, which is drawn apart)');
  const steps = [
    e => e.edit({ kind: 'part', id: x }, { params: { floors: 3 } }),
    e => e.edit({ kind: 'part', id: y }, { params: { colors: { [e.paintSlots({ kind: 'part', id: y })[0]]: '#3366ff' } } }),
    e => e.edit({ kind: 'part', id: z }, { at: [8, 12] }),
    e => e.undo(),
    e => e.undo(),
    e => { e.clock.set(22); e.setSeason('winter'); e.setWeather('snow'); e.step(30); },
  ];
  for (const s of steps) {
    await s(a); await s(b);
    assert.equal(differences(picture(a), picture(b)), 0);
  }
  assert.ok(!b.batchedIds().includes(x), 'a copy with other settings leaves');
});

test('the country farmstead set is named, frozen, goes down in every turn and away in one undo', async () => {
  const idx = JSON.parse(readFileSync(join(root, 'sets/index.json'), 'utf8'));
  assert.ok(idx.sets.includes('farmstead'));
  const set = JSON.parse(readFileSync(join(root, 'sets/farmstead/set.json'), 'utf8'));
  assert.ok(set.title.en && set.title.ko && set.about.en && set.about.ko);
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  for (const it of set.items) assert.ok(frozen[it.ref], `${it.ref} is frozen`);
  const e = makeEngine();
  await e.loadScene(empty(40, 40));
  for (const rot of [0, 90, 180, 270]) {
    const res = await e.placeSet('farmstead', { gx: 20, gz: 20 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(res.placed, 18);
    assert.equal(res.missed, 0);
    assert.ok(e.batchedIds().length >= 8, 'its fence is drawn together');
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, 0);
  }
});
