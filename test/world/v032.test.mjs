// 0.32: junction signals, double track for passing, bridges over water, and the steam railway pack and scene.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';

const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const STEAM = ['steam-train@2', 'old-station@1', 'water-tower@1'];
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const line = () => ({ engine: '0.8', seed: 5, ground: { width: 40, depth: 14, rails: [{ from: [2, 6.5], to: [37, 6.5] }] }, parts: [], movers: [] });
const river = () => {
  const water = [];
  for (let x = 12; x < 17; x++) for (let z = 0; z < 14; z++) water.push([x, z]);
  return { engine: '0.8', seed: 5, ground: { width: 30, depth: 14, terrain: { water } }, parts: [], movers: [] };
};

test('the steam railway pack names its parts in both languages, and every part is frozen', () => {
  const idx = JSON.parse(readFileSync(join(root, 'packs/index.json'), 'utf8'));
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  assert.ok(idx.packs.includes('steam-railway'));
  const pack = normalizePack(JSON.parse(readFileSync(join(root, 'packs/steam-railway/pack.json'), 'utf8')));
  for (const ref of STEAM) {
    const e = pack.parts.find(p => p.ref === ref);
    assert.ok(e && e.names.en && e.names.ko, `${ref} is named`);
    assert.ok(frozen[ref], `${ref} is frozen`);
  }
});

test('a double track adds the second line and two links, puts signals at the junctions, and undoes in one step', async () => {
  const e = makeEngine();
  await e.loadScene(line());
  const r = e.addDoubleRail({ gx: 12.5, gz: 6.5 }, { gx: 26.5, gz: 6.5 });
  assert.equal(r.ok, true);
  assert.equal(e.rails.length, 4);
  assert.ok(e.signalsState().length >= 4);
  assert.equal((await e.undo()).ok, true);
  assert.equal(e.rails.length, 1);
  assert.equal((await e.redo()).ok, true);
  assert.equal(e.rails.length, 4);
  const short = e.addDoubleRail({ gx: 30.5, gz: 6.5 }, { gx: 31.5, gz: 6.5 });
  assert.equal(short.ok, false);
  assert.equal(short.code, 'doubleShort');
});

test('two trains meet on one line and pass on the double track without touching', async () => {
  const e = makeEngine();
  await e.loadScene(line());
  e.addDoubleRail({ gx: 12.5, gz: 6.5 }, { gx: 26.5, gz: 6.5 });
  assert.equal((await e.place('train@2', { gx: 4, gz: 6.5 }, {})).ok, true);
  assert.equal((await e.place('diesel-train@2', { gx: 34, gz: 6.5 }, {})).ok, true);
  let overlap = 0, passes = 0, prev = null;
  const start = e.trainsState().map(t => ({ ...t.head }));
  for (let i = 0; i < 60 * 240; i++) {
    e.step(1);
    const [a, b] = e.trainsState();
    for (const p of a.cars3) for (const q of b.cars3) if (near(p, q) < 0.9) overlap++;
    const s = Math.sign(a.head.x - b.head.x);
    if (prev !== null && s !== prev) passes++;
    prev = s;
  }
  assert.equal(overlap, 0);
  assert.ok(passes > 0, 'the trains got past each other');
  e.trainsState().forEach((t, k) => assert.ok(near(t.head, start[k]) > 0.5 || t.stops > 0, 'each train moved'));
});

test('a rail crosses water on a bridge, and a rail that ends in water is refused', async () => {
  const e = makeEngine();
  await e.loadScene(river());
  assert.equal(e.addRail({ gx: 2.5, gz: 6.5 }, { gx: 27.5, gz: 6.5 }).ok, true);
  assert.equal(e.bridges.length, 1);
  assert.ok(e.trackHeightAt(14.5, 6.5) > 0.1, 'the deck is above the water');
  assert.equal(e.trackHeightAt(4.5, 6.5), 0);
  const wet = e.addRail({ gx: 2.5, gz: 9.5 }, { gx: 14.5, gz: 9.5 });
  assert.equal(wet.ok, false);
  assert.equal(wet.code, 'railOnWater');
  assert.equal((await e.place('train@2', { gx: 4, gz: 6.5 }, {})).ok, true);
  let over = 0;
  for (let i = 0; i < 60 * 60; i++) { e.step(1); const h = e.trainsState()[0].head; if (h.x > 12.5 && h.x < 16.5) over++; }
  assert.ok(over > 0, 'the train ran over the bridge');
});

test('the steam valley example loads whole and its trains keep stopping at the old station', async () => {
  const e = makeEngine();
  await e.loadScene(JSON.parse(readFileSync(join(root, 'scenes/steam-valley.scene.json'), 'utf8')));
  assert.equal(e.brokenList().length, 0);
  assert.equal(e.bridges.length, 1);
  assert.equal(e.trainsState().length, 2);
  let overlap = 0;
  for (let i = 0; i < 60 * 240; i++) {
    e.step(1);
    const [a, b] = e.trainsState();
    for (const p of a.cars3) for (const q of b.cars3) if (near(p, q) < 0.9) overlap++;
  }
  assert.equal(overlap, 0);
  for (const t of e.trainsState()) assert.ok(t.stops >= 2, `${t.id} kept going (${t.stops} stops)`);
});
