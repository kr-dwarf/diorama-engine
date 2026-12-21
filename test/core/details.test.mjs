// Auto details: the same scene always gets the same details, they never take cells or change how the world runs,
// they follow the world when it changes, and they show with the right season, weather and time of day.
// Also checks the detailed parts that came with them (house-basic@2's chimney smoke).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { makeEngine, readScene, root } from '../headless.mjs';

const THREE = await import('three');
const { createPalette } = await import(pathToFileURL(resolve(root, 'engine/palette/palette.js')).href);
const { planDetails, DETAIL_LIMITS } = await import(pathToFileURL(resolve(root, 'engine/systems/details.js')).href);

const key = p => `${Math.floor(p.x)},${Math.floor(p.z)}`;

test('the same scene always gets the same details', async () => {
  const a = makeEngine(); await a.loadScene(readScene('harbor'));
  const b = makeEngine(); await b.loadScene(readScene('harbor'));
  const pa = a.detailsPlan(), pb = b.detailsPlan();
  assert.deepEqual(pa, pb);
  for (const k of ['puddle', 'snowbank', 'pier', 'garden', 'washing']) assert.ok(pa[k].length > 0, `harbor has some ${k}`);
});

test('details are only for looks: switching them off changes nothing in the world', async () => {
  const a = makeEngine(); await a.loadScene(readScene('harbor')); a.clock.play(true);
  const b = makeEngine({ }); await b.loadScene(readScene('harbor')); b.clock.play(true);
  b.setDetails(false);
  assert.equal(b.detailsState().garden.count, 0);
  a.step(1200); b.step(1200);
  assert.deepEqual(b.serialize(), a.serialize());
  assert.deepEqual(b.moversState(), a.moversState());
  b.setDetails(true);
  assert.deepEqual(b.detailsPlan(), a.detailsPlan(), 'switched back on, the same details return');
});

test('details take no cells and move out of the way', async () => {
  const e = makeEngine(); await e.loadScene(readScene('harbor'));
  const bed = e.detailsPlan().garden[0];
  const gx = Math.floor(bed.x), gz = Math.floor(bed.z);
  const res = await e.place('bench@1', { gx, gz }, {}, 0);
  assert.equal(res.ok, true, 'a part can go where a flower bed was');
  assert.ok(!e.detailsPlan().garden.some(g => key(g) === `${gx},${gz}`), 'and the flower bed is gone');
  // A new road gets its own puddles, and only road, path or grass by a road gets puddles
  const before = e.detailsPlan().puddle.length;
  assert.equal(e.addRoad({ gx: 2, gz: 19 }, { gx: 34, gz: 19 }, 2).ok, true);
  const after = e.detailsPlan();
  assert.ok(after.puddle.length > before);
  assert.ok(after.snowbank.every(s => !e.ground.isWater(Math.floor(s.x), Math.floor(s.z))), 'no snow banks on water');
});

test('an edit only changes the details next to it', async () => {
  const e = makeEngine(); await e.loadScene(readScene('harbor'));
  const before = e.detailsPlan().puddle.map(key);
  assert.equal((await e.place('tree-basic@1', { gx: 30, gz: 18 }, { height: 3 }, 0)).ok, true);
  const near = k => { const [x, z] = k.split(',').map(Number); return Math.abs(x - 30.5) < 4 && Math.abs(z - 18.5) < 4; };
  const after = e.detailsPlan().puddle.map(key);
  assert.deepEqual(after.filter(k => !near(k)), before.filter(k => !near(k)));
});

test('piers start on land and reach over water; washing lines hang between two houses', async () => {
  const e = makeEngine(); await e.loadScene(readScene('harbor'));
  const plan = e.detailsPlan();
  for (const p of plan.pier) {
    assert.ok(!e.ground.isWater(p.x, p.z), 'pier starts on land');
    assert.ok(e.ground.isWater(p.x + p.dx, p.z + p.dz) && e.ground.isWater(p.x + 3 * p.dx, p.z + 3 * p.dz), 'pier faces open water');
    assert.ok(p.len <= 1.1, 'pier stays in the first water cell');
  }
  const houses = e.serialize().parts.filter(p => p.part.startsWith('house'));
  const wallNear = ([x, z]) => houses.some(h => x >= h.at[0] - 0.2 && x <= h.at[0] + 2.2 && z >= h.at[1] - 0.2 && z <= h.at[1] + 2.2);
  for (const w of plan.washing) {
    assert.ok(wallNear(w.a) && wallNear(w.b), 'both ends at a house');
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    assert.ok(len >= 1 && len <= 3.5, `line length ${len}`);
  }
});

test('details show with the season, the weather and the time of day', async () => {
  const e = makeEngine(); await e.loadScene(readScene('harbor'));
  e.setSeason('summer'); e.setWeather('clear'); e.clock.set(12); e.step(1);
  let s = e.detailsState();
  assert.equal(s.puddle.visible, false); assert.equal(s.snowbank.visible, false);
  assert.equal(s.flowers, true); assert.equal(s.washing.visible, true);
  e.setWeather('rain'); s = e.detailsState();
  assert.equal(s.puddle.visible, true); assert.equal(s.washing.visible, false, 'washing comes in when it rains');
  e.setWeather('clear'); e.setSeason('winter'); s = e.detailsState();
  assert.equal(s.puddle.visible, false); assert.equal(s.snowbank.visible, true); assert.equal(s.flowers, false);
  e.setSeason('summer'); e.clock.set(23); e.step(1); s = e.detailsState();
  assert.equal(s.washing.visible, false, 'no washing out at night');
});

test('details stay within their limits on a big, busy board', () => {
  const w = 120, d = 120;
  const plan = planDetails({
    seed: 9, w, d,
    kindAt: (x, z) => (z % 7 === 3 ? 'path' : 'grass'),
    isWater: (x, z) => z > 100,
    isRoad: (x, z) => x % 6 === 0 || z % 6 === 0,
    isTaken: () => false,
    houses: Array.from({ length: 300 }, (_, i) => ({ id: `h${i}`, at: [1 + (i % 20) * 5, 1 + Math.floor(i / 20) * 6], fw: 2, fd: 2 })),
  });
  for (const [k, lim] of Object.entries(DETAIL_LIMITS)) assert.ok(plan[k].length <= lim, `${k} ${plan[k].length} <= ${lim}`);
});

test('house-basic@2 smokes only when it is cold, and the smoke stays under its height limit', async () => {
  const mod = await import(pathToFileURL(resolve(root, 'parts/house-basic@2/part.js')).href);
  const palette = createPalette(THREE);
  let n = 0;
  const ctx = { THREE, palette, mat: palette.mat, rng: () => ((n = (n * 9301 + 49297) % 233280) / 233280), cell: 1 };
  const obj = mod.build(ctx, { floors: 2, roof: 0, chimney: 1 });
  mod.react(obj, { season: 'summer', dayPhase: 'day', weather: 'clear' });
  assert.equal(obj.userData.smoking, false);
  mod.react(obj, { season: 'winter' });
  assert.equal(obj.userData.smoking, true);
  let top = 0;
  for (let i = 0; i < 600; i++) {
    mod.tick(obj, 1 / 60, i / 60);
    obj.updateMatrixWorld(true);
    top = Math.max(top, new THREE.Box3().setFromObject(obj, true).max.y);
  }
  assert.ok(top <= mod.meta.maxHeight + 1e-3, `smoke top ${top.toFixed(2)}`);
  const plain = mod.build(ctx, { floors: 1, roof: 1, chimney: 0 });
  mod.react(plain, { season: 'winter' });
  assert.equal(plain.userData.smoking, false, 'no chimney, no smoke');
});
