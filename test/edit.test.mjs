// Editing what is already placed (0.17): settings, turning, movers, the edit log, saving.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from './headless.mjs';

const flat = () => ({ engine: '0.8', seed: 5, ground: { width: 14, depth: 14 }, parts: [], movers: [] });

test('describe shows a part\'s settings, values and turn', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const r = await e.place('villa@1', { gx: 4, gz: 4 }, { floors: 3 });
  assert.equal(r.ok, true);
  const d = e.describe({ kind: 'part', id: r.id });
  assert.equal(d.kind, 'part');
  assert.equal(d.part, 'villa@1');
  assert.equal(d.params.floors, 3);
  assert.equal(d.params.brick, 0, 'missing values come back as their defaults');
  assert.equal(d.settings.floors.max, 3);
  assert.equal(d.rotate, 0);
  assert.deepEqual(d.footprint, [2, 2]);
  assert.equal(e.describe({ kind: 'part', id: 'nothing-1' }), null);
});

test('edit changes a part\'s settings in place and keeps its id', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const r = await e.place('villa@1', { gx: 4, gz: 4 }, { floors: 2 });
  const before = e.serialize().parts[0];
  const res = await e.edit({ kind: 'part', id: r.id }, { params: { floors: 3, brick: 2 } });
  assert.equal(res.ok, true);
  const after = e.serialize().parts;
  assert.equal(after.length, 1);
  assert.equal(after[0].id, r.id);
  assert.deepEqual(after[0].at, before.at);
  assert.equal(after[0].params.floors, 3);
  assert.equal(after[0].params.brick, 2);
  // out of range values are kept as asked but built clamped
  await e.edit({ kind: 'part', id: r.id }, { params: { floors: 9 } });
  assert.equal(e.describe({ kind: 'part', id: r.id }).params.floors, 3);
});

test('turning a part keeps its middle, and a blocked turn changes nothing', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const r = await e.place('house-basic@2', { gx: 6, gz: 6 });
  assert.equal(r.ok, true);
  const p0 = e.serialize().parts[0];
  const res = await e.edit({ kind: 'part', id: r.id }, { rotate: 90 });
  assert.equal(res.ok, true);
  const p1 = e.serialize().parts[0];
  assert.equal(p1.rotate, 90);
  assert.equal(p1.id, r.id);
  assert.ok(Math.abs(p1.at[0] - p0.at[0]) <= 1 && Math.abs(p1.at[1] - p0.at[1]) <= 1);
  // a 2x1 shop turned toward a tree: refused, and the shop stays as it was
  const e3 = makeEngine(); await e3.loadScene(flat());
  const shop = await e3.place('corner-store@1', { gx: 6, gz: 6 });
  assert.equal(shop.ok, true);
  const s0 = e3.serialize().parts.find(p => p.id === shop.id);
  assert.deepEqual(e3.describe({ kind: 'part', id: shop.id }).footprint, [2, 1]);
  const [x, z] = s0.at;
  const tree = await e3.place('pine-tree@1', { gx: x + 1.5, gz: z + 1.5 });
  assert.equal(tree.ok, true);
  assert.deepEqual(e3.serialize().parts.find(p => p.id === tree.id).at, [x + 1, z + 1]);
  const t = await e3.edit({ kind: 'part', id: shop.id }, { rotate: 90 });
  assert.equal(t.ok, false);
  assert.equal(t.code, 'occupied');
  assert.deepEqual(e3.serialize().parts.find(p => p.id === shop.id), s0, 'nothing changed');
  assert.ok(e3.describe({ kind: 'part', id: shop.id }), 'the shop is still there');
  // a half turn fits in its own cells
  assert.equal((await e3.edit({ kind: 'part', id: shop.id }, { rotate: 180 })).ok, true);
  assert.deepEqual(e3.serialize().parts.find(p => p.id === shop.id).at, s0.at);
});

test('edit on a mover changes its look and keeps it on its way', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  const car = await e.place('car-basic@1', { gx: 10, gz: 12 }, { color: 1 });
  assert.equal(car.ok, true);
  e.step(30);
  const res = await e.edit({ kind: 'mover', id: car.id }, { params: { color: 4 } });
  assert.equal(res.ok, true);
  const d = e.describe({ kind: 'mover', id: car.id });
  assert.equal(d.params.color, 4);
  assert.equal(d.rotate, null);
  assert.equal(e.serialize().movers.find(m => m.id === car.id).params.color, 4);
  e.step(30);
});

test('edits go in the edit log and a replay gives the same world', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  const h = await e.place('house-basic@1', { gx: 2, gz: 15 }, { floors: 1 });
  e.step(20);
  assert.equal((await e.edit({ kind: 'part', id: h.id }, { params: { floors: 3 } })).ok, true);
  const car = await e.place('car-basic@1', { gx: 10, gz: 12 }, { color: 1 });
  e.step(20);
  assert.equal((await e.edit({ kind: 'mover', id: car.id }, { params: { color: 3 } })).ok, true);
  e.step(40);
  const log = JSON.parse(JSON.stringify(e.replayLog()));
  assert.deepEqual(log.events.map(x => x.op).filter(o => o === 'edit').length, 2);
  const f = makeEngine();
  const res = await f.replay(log);
  assert.equal(res.ok, true);
  assert.equal(res.failed, 0);
  assert.deepEqual(f.serialize(), e.serialize());
});

test('a missing target is reported, and select follows what is there', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  assert.equal((await e.edit({ kind: 'part', id: 'ghost-1' }, { params: {} })).code, 'notFound');
  assert.equal((await e.edit({ kind: 'mover', id: 'ghost-1' }, { params: {} })).code, 'notFound');
  const r = await e.place('villa@1', { gx: 4, gz: 4 });
  assert.equal(e.select({ kind: 'part', id: r.id }), true);
  assert.deepEqual(e.selected, { kind: 'part', id: r.id });
  await e.edit({ kind: 'part', id: r.id }, { params: { floors: 3 } });
  assert.deepEqual(e.selected, { kind: 'part', id: r.id }, 'still selected after an edit');
  e.remove({ kind: 'part', id: r.id });
  assert.equal(e.selected, null, 'removing it clears the selection');
  assert.equal(e.select({ kind: 'part', id: 'ghost-1' }), false);
  await e.loadScene(flat());
  assert.equal(e.selected, null);
});
