// Undo and redo (0.19): placing, erasing, changing and moving, one step at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';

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

test('roads: undo takes a new road away, redo draws it again', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.equal(e.addRoad({ gx: 8.5, gz: 1.5 }, { gx: 8.5, gz: 12.5 }, 2).ok, true);
  const roads = e.serialize().ground.roads;
  assert.equal(roads.length, 1);
  assert.equal(e.history.nextUndo, 'land');
  assert.equal((await e.undo()).ok, true);
  assert.equal(e.serialize().ground.roads.length, 0);
  assert.equal((await e.redo()).ok, true);
  assert.deepEqual(e.serialize().ground.roads, roads);
});

test('hills: raise, raise, flatten, then undo each one', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  e.shapeHill({ gx: 5, gz: 5 }, 1);
  const one = e.serialize().ground.heights;
  e.shapeHill({ gx: 5, gz: 5 }, 1);
  const two = e.serialize().ground.heights;
  e.flatten();
  assert.equal(e.serialize().ground.heights, 'flat');
  await e.undo();
  assert.deepEqual(e.serialize().ground.heights, two);
  await e.undo();
  assert.deepEqual(e.serialize().ground.heights, one);
  await e.undo();
  assert.equal(e.serialize().ground.heights, 'flat');
  assert.equal(e.history.canUndo, false);
});

test('mountains and the sea: undo puts the old terrain back', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  e.addMountain({ gx: 7, gz: 7 }, { peaks: 2, height: 4, spread: 4 });
  const withMountain = e.serialize().ground.terrain;
  assert.equal(withMountain.mountains.length, 1);
  e.setSea({ side: 'south', size: 3 });
  assert.equal(e.serialize().ground.terrain.sea.side, 'south');
  await e.undo();
  assert.deepEqual(e.serialize().ground.terrain, withMountain);
  await e.undo();
  assert.equal(e.serialize().ground.terrain, undefined);
  await e.redo(); await e.redo();
  assert.equal(e.serialize().ground.terrain.sea.side, 'south');
});

test('a part the sea swallowed comes back when the sea is undone', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const t = await e.place('pine-tree@1', { gx: 6.5, gz: 12.5 });
  assert.equal(t.ok, true);
  const r = e.setSea({ side: 'south', size: 4 });
  assert.equal(r.removedParts, 1);
  assert.equal(e.serialize().parts.length, 0);
  assert.equal((await e.undo()).ok, true);
  assert.deepEqual(e.serialize().parts.map(p => p.id), [t.id]);
  assert.equal(e.history.nextUndo, 'place', 'the tree coming back is part of the sea undo, not a step of its own');
  await e.redo();
  assert.equal(e.serialize().parts.length, 0);
});

test('painted water and a cut road undo too', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  e.paintWater({ gx: 2.5, gz: 2.5 }, true, 2);
  assert.equal(e.serialize().ground.terrain.water.length, 4);
  e.addRoad({ gx: 8.5, gz: 1.5 }, { gx: 8.5, gz: 12.5 }, 2);
  const road = e.serialize().ground.roads;
  assert.equal(e.removeRoadAt({ gx: 8.5, gz: 6.5 }, 'cell'), true);
  assert.notDeepEqual(e.serialize().ground.roads, road);
  await e.undo();
  assert.deepEqual(e.serialize().ground.roads, road);
  await e.undo(); await e.undo();
  assert.equal(e.serialize().ground.terrain, undefined, 'back to land with no water at all');
});

test('a car left without a road comes back with it', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  e.addRoad({ gx: 1.5, gz: 7.5 }, { gx: 12.5, gz: 7.5 }, 2);
  const car = await e.place('car-basic@1', { gx: 6, gz: 7.5 }, { color: 2 });
  assert.equal(car.ok, true);
  e.removeRoadAt({ gx: 6, gz: 7.5 }, 'segment');
  assert.equal(e.serialize().ground.roads.length, 0);
  assert.equal(e.serialize().movers.length, 0, 'no road, no car');
  await e.undo();
  assert.equal(e.serialize().ground.roads.length, 1);
  const m = e.serialize().movers;
  assert.equal(m.length, 1);
  assert.equal(m[0].id, car.id);
  assert.equal(m[0].params.color, 2);
});

test('parts and land share one history, in order', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.place('pine-tree@1', { gx: 2.5, gz: 2.5 });
  e.addRoad({ gx: 8.5, gz: 1.5 }, { gx: 8.5, gz: 12.5 }, 2);
  await e.place('pine-tree@1', { gx: 2.5, gz: 6.5 });
  assert.deepEqual([e.history.nextUndo, e.history.size.undo], ['place', 3]);
  await e.undo();
  assert.equal(e.history.nextUndo, 'land');
  await e.undo();
  assert.equal(e.serialize().ground.roads.length, 0);
  assert.equal(e.serialize().parts.length, 1);
  await e.undo();
  assert.equal(e.serialize().parts.length, 0);
});

test('setLand sets hills, terrain and roads at once and is logged', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const state = { hills: [{ at: [4, 4], radius: 3, height: 1.5 }], terrain: { seed: 1, mountains: [], sea: { side: 'none', size: 4 }, water: [[10, 10]] }, roads: [{ from: [1, 8], to: [12, 8], width: 2 }] };
  assert.equal(e.setLand(state).ok, true);
  const g = e.serialize().ground;
  assert.equal(g.heights.hills.length, 1);
  assert.equal(g.terrain.water.length, 1);
  assert.equal(g.roads.length, 1);
  assert.equal(e.replayLog().events.at(-1).op, 'land');
  assert.equal(e.setLand(null).ok, false);
});

test('land undo goes in the edit log, and a replay gives the same world', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  e.step(10);
  e.shapeHill({ gx: 3, gz: 3 }, 1);
  e.step(10);
  e.setSea({ side: 'north', size: 3 });
  e.step(10);
  await e.undo();
  e.step(10);
  await e.redo();
  await e.undo();
  await e.undo();
  e.step(30);
  const log = JSON.parse(JSON.stringify(e.replayLog()));
  const f = makeEngine();
  const res = await f.replay(log);
  assert.equal(res.ok, true);
  assert.equal(res.failed, 0);
  assert.deepEqual(f.serialize(), e.serialize());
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
