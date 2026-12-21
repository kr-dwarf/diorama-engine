// Copy and paste (0.21): one more of a placed thing, with the same settings and turn, somewhere else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';

const flat = () => ({ engine: '0.8', seed: 5, ground: { width: 14, depth: 14 }, parts: [], movers: [] });

test('a copy keeps the part, its settings and its turn', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const a = await e.place('villa@1', { gx: 3, gz: 3 }, { floors: 3 }, 90);
  const c = e.copyOf({ kind: 'part', id: a.id });
  assert.deepEqual({ kind: c.kind, part: c.part, rotate: c.rotate }, { kind: 'part', part: 'villa@1', rotate: 90 });
  assert.equal(c.params.floors, 3);
  const b = await e.paste(c, { gx: 10, gz: 10 });
  assert.equal(b.ok, true);
  assert.notEqual(b.id, a.id, 'the copy gets its own id');
  const db = e.describe({ kind: 'part', id: b.id });
  assert.equal(db.params.floors, 3);
  assert.equal(db.rotate, 90);
  assert.equal(e.serialize().parts.length, 2);
});

test('the copy stays the same when the first one changes later', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const a = await e.place('villa@1', { gx: 3, gz: 3 }, { floors: 2 });
  const c = e.copyOf({ kind: 'part', id: a.id });
  await e.edit({ kind: 'part', id: a.id }, { params: { floors: 4 } });
  const b = await e.paste(c, { gx: 10, gz: 10 });
  assert.equal(e.describe({ kind: 'part', id: b.id }).params.floors, 2);
});

test('pasting many times makes many copies', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const a = await e.place('pine-tree@1', { gx: 2.5, gz: 2.5 });
  const c = e.copyOf({ kind: 'part', id: a.id });
  for (const x of [5.5, 8.5, 11.5]) assert.equal((await e.paste(c, { gx: x, gz: 2.5 })).ok, true);
  const ids = e.serialize().parts.map(p => p.id);
  assert.equal(ids.length, 4);
  assert.equal(new Set(ids).size, 4);
});

test('a copy cannot go where something already stands', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const a = await e.place('villa@1', { gx: 4, gz: 4 });
  const r = await e.paste(e.copyOf({ kind: 'part', id: a.id }), { gx: 4, gz: 4 });
  assert.equal(r.ok, false);
  assert.equal(e.serialize().parts.length, 1);
});

test('nothing to copy, nothing to paste', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.equal(e.copyOf({ kind: 'part', id: 'nope' }), null);
  assert.equal(e.copyOf(null), null);
  const r = await e.paste(null, { gx: 2, gz: 2 });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'nothingCopied');
});

test('a vehicle copy keeps its color and finds a road', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  const n0 = e.serialize().movers.length;
  const car = await e.place('car-basic@1', { gx: 10, gz: 12 }, { color: 4 });
  assert.equal(car.ok, true);
  const c = e.copyOf({ kind: 'mover', id: car.id });
  assert.equal(c.kind, 'mover');
  const b = await e.paste(c, { gx: 10, gz: 12 });
  assert.equal(b.ok, true);
  assert.notEqual(b.id, car.id);
  assert.equal(e.serialize().movers.length, n0 + 2);
  assert.equal(e.describe({ kind: 'mover', id: b.id }).params.color, 4);
});

test('undo takes a pasted copy away, and redo brings it back', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const a = await e.place('villa@1', { gx: 3, gz: 3 }, { floors: 3 }, 180);
  const b = await e.paste(e.copyOf({ kind: 'part', id: a.id }), { gx: 10, gz: 10 });
  assert.equal(e.history.nextUndo, 'place');
  assert.equal((await e.undo()).ok, true);
  assert.deepEqual(e.serialize().parts.map(p => p.id), [a.id]);
  assert.equal((await e.redo()).ok, true);
  const db = e.describe({ kind: 'part', id: b.id });
  assert.equal(db.params.floors, 3);
  assert.equal(db.rotate, 180);
});

test('pastes go in the edit log, and a replay gives the same world', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  const h = await e.place('house-basic@1', { gx: 2, gz: 15 }, { floors: 2 }, 90);
  e.step(10);
  const c = e.copyOf({ kind: 'part', id: h.id });
  await e.paste(c, { gx: 5, gz: 15 });
  e.step(10);
  await e.paste(c, { gx: 8, gz: 15 });
  await e.undo();
  e.step(20);
  const log = JSON.parse(JSON.stringify(e.replayLog()));
  const f = makeEngine();
  const res = await f.replay(log);
  assert.equal(res.ok, true);
  assert.equal(res.failed, 0);
  assert.deepEqual(f.serialize(), e.serialize());
});
