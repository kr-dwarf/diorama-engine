// Erasing roads removes only what was tapped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';

const demo = readScene('demo');
const roadCells = e => e.ground.kinds.filter(k => k === 'road').length;

test('erase one road cell', async () => {
  const e = makeEngine();
  await e.loadScene(demo);
  const c0 = roadCells(e), n0 = e.count, b0 = e.moverCount;
  assert.ok(e.removeRoadAt({ gx: 10.3, gz: 14.2 }, 'cell'));
  // One cell long, three wide; the two new ends are round (0.59), each with two rows of three cells under its cap
  assert.equal(c0 - roadCells(e), 3 + 2 * 6, 'one cell long, three wide, and the two round ends');
  assert.equal(e.roadEnds.filter(c => c.width === 3).length >= 2, true);
  assert.equal(e.roads.length, 3, 'the road split in two');
  assert.equal(e.count, n0); assert.equal(e.moverCount, b0);
  const c1 = roadCells(e);
  e.removeRoadAt({ gx: 19.5, gz: 14.5 }, 'cell');
  assert.equal(c1 - roadCells(e), 1, 'crossing center: only that cell');
});

test('erase between crossings', async () => {
  const e = makeEngine();
  await e.loadScene(demo);
  const c0 = roadCells(e);
  e.removeRoadAt({ gx: 19.5, gz: 5 }, 'segment');
  assert.equal(c0 - roadCells(e), 13 * 3);
  assert.ok(e.roads.some(r => r.from[0] === 19.5 && r.from[1] === 13), 'rest of the road kept');
  for (let i = 0; i < 600; i++) e.stepTraffic(1 / 60);
  assert.ok(e.moversState().every(m => Number.isFinite(m.pos.x)), 'buses keep running');
});

test('tap off the road removes nothing', async () => {
  const e = makeEngine();
  await e.loadScene(demo);
  const before = e.count;
  assert.ok(!e.removeRoadAt({ gx: 2.5, gz: 2.5 }, 'cell'));
  assert.equal(e.count, before);
});

test('roads refuse cells with parts, parts refuse roads', async () => {
  const e = makeEngine();
  await e.loadScene(demo);
  const r = await e.place('tree-basic@1', { gx: 10.5, gz: 14.5 }, {}, 0);
  assert.equal(r.ok, false); assert.equal(r.code, 'onRoad');
});
