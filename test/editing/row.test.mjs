// Rows (0.22): one part again and again along a line, undone as one step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';

const flat = () => ({ engine: '0.8', seed: 5, ground: { width: 20, depth: 20 }, parts: [], movers: [] });
const ats = e => e.serialize().parts.map(p => p.at.join(',')).sort();

test('a row of 1×1 parts fills every cell along the line', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const r = await e.placeRow('stone-wall@1', { gx: 2.5, gz: 5.5 }, { gx: 9.5, gz: 5.5 });
  assert.equal(r.ok, true);
  assert.equal(r.placed, 8);
  assert.equal(r.skipped, 0);
  assert.deepEqual(ats(e), ['2,5', '3,5', '4,5', '5,5', '6,5', '7,5', '8,5', '9,5'].sort());
});

test('a gap leaves empty cells between the copies', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const r = await e.placeRow('stone-wall@1', { gx: 2.5, gz: 3.5 }, { gx: 2.5, gz: 11.5 }, {}, 0, { gap: 1 });
  assert.equal(r.placed, 5);
  assert.deepEqual(ats(e), ['2,3', '2,5', '2,7', '2,9', '2,11'].sort());
});

test('bigger parts sit side by side, with their settings and turn', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const fp = (await e.rowPlan('villa@1', { gx: 3, gz: 3 }, { gx: 3, gz: 3 })).spots[0];
  const r = await e.placeRow('villa@1', { gx: 3, gz: 3 }, { gx: 18, gz: 3 }, { floors: 3 }, 0);
  assert.equal(r.ok, true);
  assert.ok(r.placed >= 2);
  const ps = e.serialize().parts.sort((a, b) => a.at[0] - b.at[0]);
  for (let i = 1; i < ps.length; i++) assert.equal(ps[i].at[0] - ps[i - 1].at[0], fp.fw, 'no overlap and no gap');
  for (const p of ps) {
    const d = e.describe({ kind: 'part', id: p.id });
    assert.equal(d.params.floors, 3);
    assert.equal(d.rotate, 0);
  }
  const t = makeEngine(); await t.loadScene(flat());
  const r2 = await t.placeRow('villa@1', { gx: 3, gz: 3 }, { gx: 3, gz: 18 }, {}, 90);
  assert.ok(r2.placed >= 2);
  assert.ok(t.serialize().parts.every(p => p.rotate === 90));
});

test('taken spots are skipped and counted', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.place('stone-wall@1', { gx: 5.5, gz: 5.5 });
  const r = await e.placeRow('stone-wall@1', { gx: 2.5, gz: 5.5 }, { gx: 7.5, gz: 5.5 });
  assert.equal(r.placed, 5);
  assert.equal(r.skipped, 1);
  assert.equal(e.serialize().parts.length, 6);
});

test('a row across a road skips the road cells', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.equal(e.addRoad({ gx: 10.5, gz: 1.5 }, { gx: 10.5, gz: 18.5 }, 2).ok, true);
  const plan = await e.rowPlan('pine-tree@1', { gx: 6.5, gz: 8.5 }, { gx: 14.5, gz: 8.5 });
  const blocked = plan.spots.filter(s => !s.free).length;
  assert.ok(blocked >= 1);
  const r = await e.placeRow('pine-tree@1', { gx: 6.5, gz: 8.5 }, { gx: 14.5, gz: 8.5 });
  assert.equal(r.skipped, blocked);
  assert.equal(r.placed, plan.spots.length - blocked);
});

test('one undo takes the whole row away, and redo brings it back with the same ids', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.place('villa@1', { gx: 15, gz: 15 });
  const r = await e.placeRow('pine-tree@1', { gx: 2.5, gz: 2.5 }, { gx: 6.5, gz: 2.5 });
  const after = ats(e);
  assert.equal(e.history.nextUndo, 'row');
  const u = await e.undo();
  assert.equal(u.ok, true);
  assert.equal(u.op, 'row');
  assert.equal(e.serialize().parts.length, 1, 'the villa stays');
  assert.equal((await e.redo()).ok, true);
  assert.deepEqual(ats(e), after);
  assert.deepEqual(e.serialize().parts.filter(p => p.part === 'pine-tree@1').map(p => p.id).sort(), [...r.ids].sort());
  assert.equal(e.history.nextUndo, 'row');
});

test('vehicles and people are not placed in rows', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  const r = await e.placeRow('car-basic@1', { gx: 2, gz: 2 }, { gx: 8, gz: 2 });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'rowNotForMovers');
});

test('a row with no free spot fails and leaves no undo step', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.place('pine-tree@1', { gx: 3.5, gz: 3.5 });
  const before = e.history.size.undo;
  const r = await e.placeRow('pine-tree@1', { gx: 3.5, gz: 3.5 }, { gx: 3.5, gz: 3.5 });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'nothingFits');
  assert.equal(e.history.size.undo, before);
});

test('a long row stops at 200 copies', async () => {
  const e = makeEngine(); await e.loadScene({ engine: '0.8', seed: 5, ground: { width: 200, depth: 200 }, parts: [], movers: [] });
  const plan = await e.rowPlan('stone-wall@1', { gx: 0.5, gz: 0.5 }, { gx: 199.5, gz: 199.5 }, 0, 0);
  assert.equal(plan.spots.length, 200);
});

test('rows go in the edit log, and a replay gives the same world', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  await e.placeRow('pine-tree@1', { gx: 1.5, gz: 1.5 }, { gx: 1.5, gz: 8.5 }, {}, 0, { gap: 1 });
  e.step(10);
  await e.placeRow('house-basic@1', { gx: 2, gz: 15 }, { gx: 12, gz: 15 }, { floors: 2 }, 90);
  e.step(10);
  await e.undo();
  e.step(5);
  await e.redo();
  e.step(20);
  const log = JSON.parse(JSON.stringify(e.replayLog()));
  const f = makeEngine();
  const res = await f.replay(log);
  assert.equal(res.ok, true);
  assert.equal(res.failed, 0);
  assert.deepEqual(f.serialize(), e.serialize());
});
