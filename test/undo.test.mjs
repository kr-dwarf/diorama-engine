// Undo and redo (0.19): placing, erasing, changing and moving, one step at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from './headless.mjs';

const flat = () => ({ engine: '0.8', seed: 5, ground: { width: 14, depth: 14 }, parts: [], movers: [] });
const parts = e => e.serialize().parts.map(p => ({ id: p.id, part: p.part, at: p.at, rotate: p.rotate }));

test('nothing to undo on a fresh scene', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.equal(e.history.canUndo, false);
  assert.equal(e.history.canRedo, false);
  const r = await e.undo();
  assert.equal(r.ok, false);
  assert.equal(r.code, 'nothing');
});

test('undo takes a placed part away and redo puts it back with the same id', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const a = await e.place('villa@1', { gx: 4, gz: 4 }, { floors: 3 }, 90);
  assert.equal(a.ok, true);
  const before = parts(e);
  assert.equal(e.history.nextUndo, 'place');
  assert.equal((await e.undo()).ok, true);
  assert.equal(e.serialize().parts.length, 0);
  assert.equal(e.history.canUndo, false);
  assert.equal(e.history.nextRedo, 'place');
  assert.equal((await e.redo()).ok, true);
  assert.deepEqual(parts(e), before);
  assert.equal(e.describe({ kind: 'part', id: a.id }).params.floors, 3);
});

test('undo brings an erased part back in its spot, turned the same way', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const s = await e.place('corner-store@1', { gx: 6, gz: 6 }, {}, 90);
  const before = parts(e);
  assert.equal(e.remove({ kind: 'part', id: s.id }), true);
  assert.equal(e.serialize().parts.length, 0);
  assert.equal(e.history.nextUndo, 'remove');
  assert.equal((await e.undo()).ok, true);
  assert.deepEqual(parts(e), before);
  assert.equal((await e.redo()).ok, true);
  assert.equal(e.serialize().parts.length, 0);
});

test('undo of a change puts the old settings, turn and spot back', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const v = await e.place('villa@1', { gx: 4, gz: 4 }, { floors: 1 });
  const p0 = e.describe({ kind: 'part', id: v.id });
  const at0 = e.serialize().parts[0].at;
  await e.edit({ kind: 'part', id: v.id }, { params: { floors: 3, brick: 2 } });
  await e.edit({ kind: 'part', id: v.id }, { rotate: 90 });
  const atTurned = e.serialize().parts[0].at;
  await e.edit({ kind: 'part', id: v.id }, { to: { gx: 10, gz: 10 } });
  assert.deepEqual(e.serialize().parts[0].at, [9, 9]);
  assert.equal(e.history.size.undo, 4);
  await e.undo(); // the move
  assert.deepEqual(e.serialize().parts[0].at, atTurned);
  assert.equal(e.describe({ kind: 'part', id: v.id }).rotate, 90);
  await e.undo(); // the turn
  assert.equal(e.describe({ kind: 'part', id: v.id }).rotate, 0);
  assert.deepEqual(e.serialize().parts[0].at, at0);
  await e.undo(); // the settings
  const p1 = e.describe({ kind: 'part', id: v.id });
  assert.deepEqual(p1.params, p0.params);
  assert.equal(e.history.nextUndo, 'place');
  // and forward again, all three
  await e.redo(); await e.redo(); await e.redo();
  assert.deepEqual(e.serialize().parts[0].at, [9, 9]);
  assert.equal(e.describe({ kind: 'part', id: v.id }).rotate, 90);
  assert.equal(e.describe({ kind: 'part', id: v.id }).params.floors, 3);
  assert.equal(e.history.canRedo, false);
});

test('a new action after undo clears what could be redone', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.place('pine-tree@1', { gx: 2.5, gz: 2.5 });
  await e.place('pine-tree@1', { gx: 5.5, gz: 5.5 });
  await e.undo();
  assert.equal(e.history.canRedo, true);
  await e.place('pine-tree@1', { gx: 8.5, gz: 8.5 });
  assert.equal(e.history.canRedo, false);
  assert.equal(e.history.size.undo, 2);
});

test('movers: undo of placing, erasing and recoloring', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  const n0 = e.serialize().movers.length;
  const car = await e.place('car-basic@1', { gx: 10, gz: 12 }, { color: 1 });
  assert.equal(car.ok, true);
  e.step(20);
  await e.edit({ kind: 'mover', id: car.id }, { params: { color: 4 } });
  await e.undo();
  assert.equal(e.describe({ kind: 'mover', id: car.id }).params.color, 1);
  e.step(20);
  assert.equal(e.remove({ kind: 'mover', id: car.id }), true);
  assert.equal(e.serialize().movers.length, n0);
  assert.equal((await e.undo()).ok, true);
  assert.equal(e.serialize().movers.length, n0 + 1);
  assert.ok(e.serialize().movers.some(m => m.id === car.id));
  await e.undo(); // the recolor was undone already, so this is the place
  assert.equal(e.serialize().movers.length, n0);
});

test('changing the land, roads or water starts the history over', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.place('pine-tree@1', { gx: 2.5, gz: 2.5 });
  assert.equal(e.history.canUndo, true);
  e.addRoad({ gx: 8.5, gz: 1.5 }, { gx: 8.5, gz: 12.5 }, 2);
  assert.equal(e.history.canUndo, false);
  await e.place('pine-tree@1', { gx: 2.5, gz: 6.5 });
  assert.equal(e.history.canUndo, true);
  e.paintWater({ gx: 12.5, gz: 12.5 }, true, 1);
  assert.equal(e.history.canUndo, false);
});

test('opening a scene clears the history, and the listener hears about it', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  let heard = 0;
  const off = e.history.onChange(() => heard++);
  await e.place('pine-tree@1', { gx: 2.5, gz: 2.5 });
  assert.ok(heard >= 1);
  await e.loadScene(flat());
  assert.equal(e.history.canUndo, false);
  off();
});

test('undo and redo go in the edit log, and a replay gives the same world', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  const h = await e.place('house-basic@1', { gx: 2, gz: 15 }, { floors: 1 });
  e.step(10);
  await e.edit({ kind: 'part', id: h.id }, { params: { floors: 3 } });
  e.step(10);
  await e.undo();
  e.step(10);
  e.remove({ kind: 'part', id: h.id });
  e.step(10);
  await e.undo();
  await e.redo();
  await e.undo();
  e.step(20);
  const log = JSON.parse(JSON.stringify(e.replayLog()));
  const f = makeEngine();
  const res = await f.replay(log);
  assert.equal(res.ok, true);
  assert.equal(res.failed, 0);
  assert.deepEqual(f.serialize(), e.serialize());
});

test('quick presses run one after another', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  for (const x of [2.5, 5.5, 8.5]) await e.place('pine-tree@1', { gx: x, gz: 2.5 });
  const all = await Promise.all([e.undo(), e.undo(), e.undo(), e.undo()]);
  assert.deepEqual(all.map(r => r.ok), [true, true, true, false]);
  assert.equal(e.serialize().parts.length, 0);
  assert.equal(e.history.size.redo, 3);
});
