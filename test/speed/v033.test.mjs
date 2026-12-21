// 0.33: a profiler for the engine's own steps, still pieces drawn together (fewer meshes, the same picture),
// and architecture sets placed whole on empty land as one undo step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const { normalizeSet } = await import(pathToFileURL(join(root, 'engine/core/set.js')).href);
const empty = (w = 40, d = 40) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d }, parts: [], movers: [] });

// What is drawn: meshes, triangles, and triangles per color
function drawn(e) {
  e.drawStats();
  e.scene.updateMatrixWorld(true);
  let meshes = 0, tris = 0;
  const byColor = new Map();
  e.scene.traverseVisible(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    meshes++;
    const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3;
    tris += t;
    const C = o.material.vertexColors && g.attributes.color;
    if (!C || !o.material.color) {
      const c = o.material.color ? o.material.color.getHexString() : '-';
      byColor.set(c, (byColor.get(c) || 0) + t);
    } else {
      // 0.36: pieces of several colors joined with their colors in the corners
      for (let k = 0; k < t; k++) {
        const v = g.index ? g.index.getX(k * 3) : k * 3;
        const c = o.material.color.clone().multiply(o.material.color.clone().setRGB(C.getX(v), C.getY(v), C.getZ(v))).getHexString();
        byColor.set(c, (byColor.get(c) || 0) + 1);
      }
    }
  });
  return { meshes, tris, byColor };
}

test('the profiler is off until asked, then gives time per section for steps and frames', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('small-town'));
  assert.equal(e.profile(), null);
  assert.equal(e.setProfile(true), true);
  e.step(60);
  const p = e.profile();
  assert.equal(p.steps, 60);
  for (const k of ['clock', 'movers', 'partTicks']) assert.ok(p.sections[k] && p.sections[k].ms >= 0, `${k} is timed`);
  assert.equal(e.setProfile(false), false);
  assert.equal(e.profile(), null);
});

test('still pieces drawn together: fewer meshes, the same triangles in the same colors', async () => {
  for (const name of ['joseon-village', 'railway-town', 'seaside-town']) {
    const a = makeEngine({ merge: false }); await a.loadScene(readScene(name)); a.step(30);
    const b = makeEngine(); await b.loadScene(readScene(name)); b.step(30);
    const A = drawn(a), B = drawn(b);
    assert.ok(B.meshes < A.meshes * 0.8, `${name}: ${A.meshes} -> ${B.meshes} meshes`);
    assert.equal(B.tris, A.tris, `${name}: same triangles`);
    for (const [c, t] of A.byColor) assert.ok(Math.abs((B.byColor.get(c) || 0) - t) < 0.5, `${name}: color ${c} keeps its triangles`);
  }
});

test('pieces a part changes over time stay apart, and the part still reacts to the weather after joining', async () => {
  const e = makeEngine();
  await e.loadScene({ ...empty(20, 20), parts: [{ id: 'm', part: 'windmill@1', at: [5, 5] }, { id: 'w', part: 'stone-wall@2', at: [12, 12] }] });
  const before = drawn(e).tris;
  e.step(120);
  e.setWeather('snow');
  e.step(60);
  assert.ok(drawn(e).tris >= before, 'nothing went missing');
  const s = e.serialize();
  assert.equal(s.parts.length, 2);
});

test('the hanok yard and bus corner sets are named in both languages and use only frozen parts', () => {
  const idx = JSON.parse(readFileSync(join(root, 'sets/index.json'), 'utf8'));
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  assert.deepEqual(idx.sets.slice(0, 2), ['hanok-yard', 'bus-corner'], 'later versions add sets after these');
  for (const n of idx.sets) {
    const set = normalizeSet(JSON.parse(readFileSync(join(root, `sets/${n}/set.json`), 'utf8')));
    assert.ok(set.title.en && set.title.ko && set.about.en && set.about.ko, `${n} is named`);
    for (const it of set.items) assert.ok(frozen[it.ref], `${it.ref} in ${n} is frozen`);
  }
});

test('a set goes down whole in any turn, refuses land that is not empty, and goes away in one undo', async () => {
  const e = makeEngine();
  await e.loadScene(empty());
  for (const rot of [0, 90, 180, 270]) {
    const res = await e.placeSet('bus-corner', { gx: 20, gz: 20 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(res.placed, 9);
    assert.equal(res.roads, 1);
    assert.deepEqual(res.size, rot % 180 ? [6, 9] : [9, 6]);
    assert.equal(e.history.nextUndo, 'set');
    assert.equal((await e.undo()).ok, true);
    const s = e.serialize();
    assert.equal(s.parts.length + s.ground.roads.length, 0, 'one undo takes it all');
  }
  const yard = await e.placeSet('hanok-yard', { gx: 12, gz: 12 });
  assert.equal(yard.placed, 35);
  const again = await e.placeSet('hanok-yard', { gx: 14, gz: 14 });
  assert.equal(again.ok, false);
  assert.equal(again.code, 'setNotEmpty');
  assert.equal((await e.placeSet('hanok-yard', { gx: 1, gz: 1 })).code, 'setOffGround');
  assert.equal((await e.undo()).ok, true);
  assert.equal((await e.redo()).ok, true);
  assert.equal(e.serialize().parts.length, 35);
});

test('a set file that is wrong is refused with a plain reason', async () => {
  assert.throws(() => normalizeSet({ format: 'diorama-set', version: 1, name: 'x', size: [3, 3], items: [] }), /items/);
  assert.throws(() => normalizeSet({ format: 'diorama-set', version: 1, name: 'x', size: [3, 3], items: [{ ref: 'well@1', at: [5, 0] }] }), /inside/);
  const e = makeEngine();
  await e.loadScene(empty(20, 20));
  const overlap = { format: 'diorama-set', version: 1, name: 'x', size: [4, 4], items: [{ ref: 'choga@1', at: [0, 0] }, { ref: 'well@1', at: [1, 1] }] };
  assert.equal((await e.setPlan(overlap, { gx: 10, gz: 10 })).code, 'badSet');
  const mover = { format: 'diorama-set', version: 1, name: 'x', size: [4, 4], items: [{ ref: 'car-basic@1', at: [0, 0] }] };
  assert.equal((await e.setPlan(mover, { gx: 10, gz: 10 })).code, 'setHasMover');
  assert.equal((await e.placeSet('no-such-set', { gx: 10, gz: 10 })).code, 'noSet');
});
