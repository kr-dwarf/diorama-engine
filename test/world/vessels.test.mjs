// Ships and planes: ships keep to the water, planes keep flying over the board, both run the same way every time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine } from '../headless.mjs';

const BOAT = 'boat-basic@1', PLANE = 'plane-basic@1';
const seaScene = () => ({ seed: 5, ground: { width: 36, depth: 28, terrain: { seed: 5, sea: { side: 'around', size: 6 } } } });
const run = (e, seconds, each) => { for (let i = 0; i < seconds * 20; i++) { e.stepTraffic(0.05); if (each) each(i); } };
const of = (e, travel) => e.moversState().filter(m => m.travel === travel);

test('a boat goes only on water', async () => {
  const e = makeEngine(); await e.loadScene(seaScene());
  const land = await e.place(BOAT, { gx: 18, gz: 14 }, {});
  assert.equal(land.ok, false);
  assert.equal(land.code, 'needWater');
  const sea = await e.place(BOAT, { gx: 2.5, gz: 14 }, {});
  assert.equal(sea.ok, true);
  assert.equal(of(e, 'water').length, 1);
});

test('ships sail around and never leave the water', async () => {
  const e = makeEngine(); await e.loadScene(seaScene());
  for (const [x, z] of [[2.5, 4], [33, 20], [18, 2.5], [18, 25.5]]) assert.equal((await e.place(BOAT, { gx: x, gz: z }, { style: x > 20 ? 1 : 0 })).ok, true);
  const start = of(e, 'water').map(s => s.pos);
  let minGap = Infinity;
  run(e, 120, () => {
    const ships = of(e, 'water');
    for (const s of ships) assert.ok(e.ground.isWater(Math.floor(s.pos.x), Math.floor(s.pos.z)), `${s.id} is on water`);
    for (let a = 0; a < ships.length; a++) for (let b = a + 1; b < ships.length; b++) minGap = Math.min(minGap, Math.hypot(ships[a].pos.x - ships[b].pos.x, ships[a].pos.z - ships[b].pos.z));
  });
  const moved = of(e, 'water').map((s, i) => Math.hypot(s.pos.x - start[i].x, s.pos.z - start[i].z));
  assert.ok(moved.filter(d => d > 3).length >= 3, `ships moved: ${moved.map(d => d.toFixed(1))}`);
  assert.ok(minGap > 0.6, `ships keep apart (closest ${minGap.toFixed(2)})`);
});

test('a boat on a painted pond stays in the pond', async () => {
  const e = makeEngine(); await e.loadScene({ seed: 2, ground: { width: 24, depth: 20 } });
  for (let x = 8; x < 16; x += 3) for (let z = 6; z < 13; z += 3) e.paintWater({ gx: x + 0.5, gz: z + 0.5 }, true, 3);
  assert.equal((await e.place(BOAT, { gx: 11.5, gz: 9.5 }, {})).ok, true);
  run(e, 60, () => {
    const [s] = of(e, 'water');
    assert.ok(e.ground.isWater(Math.floor(s.pos.x), Math.floor(s.pos.z)), 'still in the pond');
  });
});

test('planes keep flying over the board, above the mountains', async () => {
  const e = makeEngine(); await e.loadScene(seaScene());
  e.addMountain({ gx: 18, gz: 14 }, { peaks: 2, height: 9, spread: 5 });
  for (const [x, z] of [[5, 5], [30, 22]]) assert.equal((await e.place(PLANE, { gx: x, gz: z }, {})).ok, true);
  let banked = 0;
  run(e, 120, () => {
    for (const p of of(e, 'air')) {
      assert.ok(p.pos.x > -4 && p.pos.x < 40 && p.pos.z > -4 && p.pos.z < 32, `${p.id} stays near the board`);
      assert.ok(p.pos.y > e.ground.heightAt(p.pos.x, p.pos.z) + 2.5, `${p.id} stays above the ground`);
      banked = Math.max(banked, Math.abs(p.pos.bank));
    }
  });
  assert.ok(banked > 0.2, 'planes bank in turns');
  const [a, b] = of(e, 'air');
  assert.ok(Math.abs(a.pos.y - b.pos.y) > 0.5, 'two planes fly at different heights');
});

test('the same scene moves the same way every time', async () => {
  const make = async () => {
    const e = makeEngine(); await e.loadScene(seaScene());
    await e.place(BOAT, { gx: 2.5, gz: 4 }, {}); await e.place(BOAT, { gx: 33, gz: 20 }, {}); await e.place(PLANE, { gx: 6, gz: 6 }, {});
    run(e, 30);
    return e.moversState().map(m => [m.id.split('-')[0], m.pos.x.toFixed(4), m.pos.z.toFixed(4)]);
  };
  assert.deepEqual(await make(), await make());
});

test('boats and planes are saved and load back', async () => {
  const e = makeEngine(); await e.loadScene(seaScene());
  await e.place(BOAT, { gx: 2.5, gz: 4 }, { style: 1, color: 2 }); await e.place(PLANE, { gx: 6, gz: 6 }, { color: 1 });
  run(e, 5);
  const saved = e.serialize();
  assert.equal(saved.movers.length, 2);
  const f = makeEngine(); await f.loadScene(saved);
  assert.deepEqual(f.moversState().map(m => [m.part, m.travel]).sort(), [[BOAT, 'water'], [PLANE, 'air']]);
  assert.deepEqual(f.serialize().movers.find(m => m.part === BOAT).params, { style: 1, color: 2 });
});

test('when the sea goes, the boats go with it and planes stay', async () => {
  const e = makeEngine(); await e.loadScene(seaScene());
  await e.place(BOAT, { gx: 2.5, gz: 4 }, {}); await e.place(PLANE, { gx: 6, gz: 6 }, {});
  const res = e.setSea({ side: 'none' });
  assert.equal(res.ok, true);
  assert.equal(res.removedMovers, 1);
  assert.equal(of(e, 'water').length, 0);
  assert.equal(of(e, 'air').length, 1);
});
