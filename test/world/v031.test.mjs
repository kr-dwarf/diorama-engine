// 0.31: rails, trains, stations and level crossings, the railway pack and scene, and lighter drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';

const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const RAILWAY = ['train@2', 'diesel-train@2', 'rail-station@1'];
const line = () => ({ engine: '0.8', seed: 3, ground: { width: 30, depth: 16, rails: [{ from: [2, 6.5], to: [27, 6.5] }], roads: [{ from: [14, 0], to: [14, 15], width: 2 }] }, parts: [], movers: [] });
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('the railway pack names its parts in both languages, and every part is frozen', () => {
  const idx = JSON.parse(readFileSync(join(root, 'packs/index.json'), 'utf8'));
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  assert.ok(idx.packs.includes('railway'));
  const pack = normalizePack(JSON.parse(readFileSync(join(root, 'packs/railway/pack.json'), 'utf8')));
  for (const ref of RAILWAY) {
    const e = pack.parts.find(p => p.ref === ref);
    assert.ok(e && e.names.en && e.names.ko, `${ref} is named`);
    assert.ok(frozen[ref], `${ref} is frozen`);
  }
});

test('rails survive saving, block parts, and find the level crossing with the road', async () => {
  const e = makeEngine();
  await e.loadScene(line());
  assert.equal(e.rails.length, 1);
  assert.deepEqual(e.serialize().ground.rails, [{ from: [2, 6.5], to: [27, 6.5] }]);
  assert.equal(e.crossingsState().length, 1);
  const r = await e.place('tree-basic@1', { gx: 8, gz: 7 }, {});
  assert.equal(r.ok, false);
  assert.equal(r.code, 'onRail');
  // A scene with no rails saves no rails key, so older files stay the same
  const e2 = makeEngine();
  await e2.loadScene({ engine: '0.8', seed: 1, ground: { width: 10, depth: 10 }, parts: [], movers: [] });
  assert.equal(e2.serialize().ground.rails, undefined);
});

test('laying rails: along a road is refused, undo and redo work, and the sea takes rails away', async () => {
  const e = makeEngine();
  await e.loadScene(line());
  assert.equal(e.addRail({ gx: 13.5, gz: 1.5 }, { gx: 13.5, gz: 12.5 }).code, 'railAlongRoad');
  assert.equal(e.addRail({ gx: 3.5, gz: 10.5 }, { gx: 10.5, gz: 10.5 }).ok, true);
  assert.equal(e.rails.length, 2);
  assert.equal((await e.undo()).ok, true);
  assert.equal(e.rails.length, 1);
  assert.equal((await e.redo()).ok, true);
  assert.equal(e.rails.length, 2);
  assert.equal(e.removeRailAt({ gx: 6.5, gz: 10.5 }, 'segment').ok !== false, true);
  assert.equal(e.rails.length, 1);
  e.setSea({ side: 'north', size: 8 });
  assert.ok(e.rails.every(r => r.from[1] > 8 && r.to[1] > 8), 'rails left in the sea are gone');
});

test('a train needs rails, stops at the station, and turns back at the end of the line', async () => {
  const e = makeEngine();
  const s = line();
  s.parts.push({ id: 'st', part: 'rail-station@1', at: [5, 7], rotate: 90 });
  s.movers.push({ id: 'tr', part: 'train@2', at: [22, 6.5] });
  await e.loadScene(s);
  assert.equal(e.brokenList().length, 0);
  assert.equal(e.stationStops.length, 1);
  const off = await e.place('diesel-train@2', { gx: 20, gz: 12 }, {});
  assert.equal(off.ok, false);
  assert.equal(off.code, 'needRail');
  let reversed = false;
  for (let i = 0; i < 60 * 240; i++) { e.step(1); if (e.trainsState()[0].reversed) reversed = true; }
  const t = e.trainsState()[0];
  assert.ok(t.stops >= 2, `stopped at the station ${t.stops} times`);
  assert.ok(reversed, 'turned back at an end');
});

test('cars wait at a closed crossing and never share it with a train', async () => {
  const e = makeEngine();
  const s = line();
  s.movers.push({ id: 'tr', part: 'diesel-train@2', at: [6, 6.5] });
  for (const [id, z] of [['c1', 1.5], ['c2', 12.5], ['c3', 4.5]]) s.movers.push({ id, part: 'car-basic@2', at: [z < 7 ? 14.5 : 13.5, z], rotate: z < 7 ? 0 : 180 });
  await e.loadScene(s);
  let waited = 0, clash = 0;
  for (let i = 0; i < 60 * 180; i++) {
    e.step(1);
    const closed = e.crossingsState()[0].closed;
    const cars = e.moversState().filter(m => m.travel === 'road');
    if (closed && cars.some(c => c.v < 0.05 && Math.abs(c.pos.z - 6.5) < 3.5)) waited++;
    const tr = e.trainsState()[0];
    for (const car of tr.cars3) for (const c of cars) if (near(car, c.pos) < 0.9) clash++;
  }
  assert.ok(waited > 60, `cars waited at the crossing (${waited} frames)`);
  assert.equal(clash, 0);
});

test('two trains on one loop never run into each other', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.8', seed: 4, ground: { width: 34, depth: 22, rails: [{ from: [2, 2.5], to: [30, 2.5] }, { from: [2, 17.5], to: [30, 17.5] }, { from: [2.5, 2], to: [2.5, 18] }, { from: [29.5, 2], to: [29.5, 18] }, { from: [16.5, 2.5], to: [16.5, 17.5] }] },
    parts: [{ id: 'st', part: 'rail-station@1', at: [5, 3], rotate: 90 }],
    movers: [{ id: 't1', part: 'train@2', at: [10, 2.5] }, { id: 't2', part: 'diesel-train@2', at: [20, 17.5] }] });
  let overlap = 0, moved = 0;
  for (let i = 0; i < 60 * 300; i++) {
    e.step(1);
    const [a, b] = e.trainsState();
    for (const p of a.cars3) for (const q of b.cars3) if (near(p, q) < 1) overlap++;
    if (a.v > 0.1 && b.v > 0.1) moved++;
  }
  assert.equal(overlap, 0);
  assert.ok(moved > 60 * 30, 'both trains spent time moving');
});

test('the railway town example loads whole and its trains run', async () => {
  const e = makeEngine();
  const s = JSON.parse(readFileSync(join(root, 'scenes/railway-town.scene.json'), 'utf8'));
  const r = await e.loadScene(s);
  assert.ok(!r.skipped, 'nothing skipped');
  assert.equal(e.brokenList().length, 0);
  assert.equal(e.trainsState().length, 2);
  assert.ok(e.crossingsState().length >= 2);
  e.step(60 * 90);
  assert.ok(e.trainsState().every(t => t.stops >= 1), 'each train stopped at a station');
});

test('light mode halves the rain, and shadows are not redrawn every picture', async () => {
  const src = readFileSync(join(root, 'engine/core/engine.js'), 'utf8');
  assert.match(src, /shadowMap\.autoUpdate = false/);
  assert.match(src, /weather\.setShare\(light \? 0\.5 : 1\)/);
  const e = makeEngine();
  await e.loadScene(line());
  assert.equal(e.setLight(true), true);
  assert.equal(e.setLight(false), false);
});
