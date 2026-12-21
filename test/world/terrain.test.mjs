// Terrain: mountains you add one by one, a sea on a side or around an island, and painted water.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine, readScene } from '../headless.mjs';

const flat = (w = 30, d = 24) => ({ ground: { width: w, depth: d } });
const heights = e => {
  const out = [];
  for (let z = 0; z < e.ground.depth; z++) for (let x = 0; x < e.ground.width; x++) out.push(Math.round(e.ground.heightAt(x + 0.5, z + 0.5) * 1000));
  return out;
};
const seaCount = e => { let n = 0; for (let z = 0; z < e.ground.depth; z++) for (let x = 0; x < e.ground.width; x++) if (e.ground.isWater(x, z)) n++; return n; };

test('same numbers give the same land', async () => {
  const spec = { seed: 11, mountains: [{ at: [12, 9], peaks: 3, height: 6, spread: 6, seed: 11 }], sea: { side: 'south', size: 4 } };
  const a = makeEngine(); await a.loadScene(flat()); a.setTerrain(spec);
  const b = makeEngine(); await b.loadScene(flat()); b.setTerrain(spec);
  assert.deepEqual(heights(a), heights(b));
  const c = makeEngine(); await c.loadScene(flat()); c.setTerrain({ ...spec, mountains: [{ ...spec.mountains[0], seed: 12 }] });
  assert.notDeepEqual(heights(a), heights(c), 'a new seed gives a new shape');
  assert.ok(Math.max(...heights(a)) > 3000, 'mountains rise');
});

test('the sea sits on the chosen side', async () => {
  const w = 30, d = 24;
  const probe = { north: [15, 0], south: [15, d - 1], west: [0, 12], east: [w - 1, 12] };
  for (const [side, [x, z]] of Object.entries(probe)) {
    const e = makeEngine(); await e.loadScene(flat(w, d));
    e.setTerrain({ seed: 1, sea: { side, size: 4 } });
    assert.ok(e.ground.isWater(x, z), `${side} edge is sea`);
    assert.ok(!e.ground.isWater(15, 12), `${side}: the middle stays land`);
    assert.ok(e.ground.heightAt(x + 0.5, z + 0.5) < 0, `${side}: the seabed is below zero`);
  }
  const e = makeEngine(); await e.loadScene(flat(w, d));
  e.setTerrain({ seed: 1, sea: { side: 'around', size: 4 } });
  for (const [x, z] of Object.values(probe)) assert.ok(e.ground.isWater(x, z), 'around: every edge is sea');
  assert.ok(!e.ground.isWater(15, 12), 'around: the island stays');
  const kinds = new Set(e.ground.shownKinds);
  assert.ok(kinds.has('sand') && kinds.has('seabed'), 'beach and seabed are laid');
});

test('nothing can be built in the sea', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  e.setTerrain({ seed: 2, sea: { side: 'west', size: 5 } });
  const r = await e.place('tree-basic@1', { gx: 0.5, gz: 12.5 }, {}, 0);
  assert.equal(r.code, 'onWater');
  assert.equal(e.addRoad({ gx: 0.5, gz: 3 }, { gx: 20, gz: 3 }).code, 'onWater');
  assert.equal(e.shapeHill({ gx: 0.5, gz: 12 }, 1).code, 'onWater');
  assert.ok((await e.place('tree-basic@1', { gx: 20.5, gz: 12.5 }, {}, 0)).ok, 'land still takes parts');
});

test('making a sea clears what it covers', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  const parts = e.count, roads = e.roads.length, buses = e.moverCount;
  const r = e.setTerrain({ seed: 4, sea: { side: 'east', size: 6 } });
  assert.ok(r.ok);
  assert.equal(e.count, parts - r.removedParts);
  assert.equal(e.roads.length, roads - r.removedRoads);
  assert.equal(e.moverCount, buses - r.removedMovers);
  assert.ok(r.removedRoads > 0, 'roads into the sea are gone');
  for (const p of e.serialize().parts) assert.ok(!e.ground.isWater(Math.floor(p.at[0]), Math.floor(p.at[1])), `${p.id} is on land`);
  for (let i = 0; i < 600; i++) e.stepTraffic(1 / 60);
  assert.ok(e.moversState().every(m => Number.isFinite(m.pos.x)), 'buses keep running');
});

test('terrain is saved and loaded back', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  e.setTerrain({ seed: 9, mountains: [{ at: [10, 10], peaks: 2, height: 9, spread: 5, seed: 9 }], sea: { side: 'around', size: 3 }, water: [[20, 14], [21, 14]] });
  const out = e.serialize();
  assert.equal(out.engine, '0.8');
  assert.equal(out.ground.terrain.seed, 9);
  assert.equal(out.ground.terrain.water.length, 2);
  const f = makeEngine(); await f.loadScene(JSON.parse(JSON.stringify(out)));
  assert.deepEqual(heights(f), heights(e));
  const kinds = new Set(f.ground.shownKinds);
  assert.ok(kinds.has('rock') && kinds.has('snow'), 'high peaks get rock and snow');
});

test('clearing the terrain gives flat land back', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  e.setTerrain({ seed: 3, mountains: [{ at: [15, 12], peaks: 3, height: 6, spread: 6, seed: 3 }], sea: { side: 'north', size: 4 }, water: [[5, 20]] });
  e.setTerrain(null);
  assert.equal(e.terrain, null);
  assert.ok(heights(e).every(h => h === 0));
  assert.equal(seaCount(e), 0);
  assert.equal(e.serialize().ground.terrain, undefined);
});

test('old 0.4 scenes still load', async () => {
  const sc = readScene('small-town');
  assert.equal(sc.engine, '0.4');
  const e = makeEngine(); const r = await e.loadScene(sc);
  assert.equal(r.skipped || 0, 0);
  assert.equal(e.terrain, null);
  assert.equal(e.serialize().engine, '0.8');
});

test('numbers out of range are clamped', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const r = e.setTerrain({ seed: 1, mountains: [{ at: [999, -4], peaks: 99, height: 99, spread: -5 }], sea: { side: 'sideways', size: 99 }, water: [[1, 1], [1, 1], [-3, 2], [99, 0]] });
  assert.ok(r.ok);
  const m = r.terrain.mountains[0];
  assert.deepEqual([m.peaks, m.height, m.spread, m.at[0], m.at[1]], [8, 12, 2, 30, 0]);
  assert.equal(r.terrain.sea.side, 'none');
  assert.deepEqual(r.terrain.water, [[1, 1]], 'repeated and outside cells dropped');
});

test('each tap adds another mountain, and taps remove them', async () => {
  const e = makeEngine(); await e.loadScene(flat(40, 30));
  const opts = { peaks: 2, height: 5, spread: 5 };
  assert.equal(e.addMountain({ gx: 8, gz: 8 }, opts).mountains, 1);
  const h1 = heights(e);
  assert.equal(e.addMountain({ gx: 30, gz: 20 }, opts).mountains, 2);
  assert.equal(e.addMountain({ gx: 30, gz: 8 }, { ...opts, height: 9 }).mountains, 3);
  assert.ok(e.ground.heightAt(8, 8) > 3 && e.ground.heightAt(30, 20) > 3 && e.ground.heightAt(30, 8) > 6, 'all three stand');
  const r = e.removeMountainAt({ gx: 31, gz: 19 });
  assert.ok(r.ok); assert.equal(r.mountains, 2);
  assert.ok(e.ground.heightAt(30, 20) < 0.5, 'the tapped one is gone');
  assert.ok(e.ground.heightAt(8, 8) > 3, 'the others stay as they were');
  e.removeMountainAt({ gx: 30, gz: 8 });
  assert.deepEqual(heights(e), h1, 'back to the first mountain exactly');
  assert.equal(e.removeMountainAt({ gx: 20, gz: 28 }).code, 'noMountain');
  e.clearMountains();
  assert.equal(e.terrain, null);
});

test('mountains stop at 16', async () => {
  const e = makeEngine(); await e.loadScene(flat(60, 60));
  for (let i = 0; i < 16; i++) assert.ok(e.addMountain({ gx: 6 + (i % 4) * 14, gz: 6 + Math.floor(i / 4) * 14 }, { peaks: 1, height: 2, spread: 3 }).ok);
  assert.equal(e.addMountain({ gx: 30, gz: 30 }).code, 'maxMountains');
});

test('painted water: ponds you put down and take away', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const r = e.paintWater({ gx: 10.5, gz: 10.5 }, true, 3);
  assert.ok(r.ok); assert.equal(r.added, 9);
  assert.ok(e.ground.isWater(10, 10) && e.ground.isWater(9, 9) && e.ground.isWater(11, 11));
  assert.ok(!e.ground.isWater(12, 10), 'next cell stays land');
  assert.ok(e.ground.heightAt(10.5, 10.5) < -0.12, 'the pond floor is under the water line');
  assert.ok(!e.ground.shownKinds.includes('sand'), 'ponds get no beach');
  assert.equal((await e.place('tree-basic@1', { gx: 10.5, gz: 10.5 }, {}, 0)).code, 'onWater');
  // 0.59: a road that crosses the pond from land to land is a bridge now; one that ends in the water is still refused
  assert.equal(e.addRoad({ gx: 5, gz: 10 }, { gx: 10.5, gz: 10 }).code, 'onWater');
  assert.equal(e.paintWater({ gx: 2.5, gz: 2.5 }, true, 2).added, 4, 'a 2×2 brush');
  const off = e.paintWater({ gx: 10.5, gz: 10.5 }, false, 1);
  assert.ok(off.ok); assert.equal(off.removed, 1);
  assert.ok(!e.ground.isWater(10, 10));
  assert.equal(e.paintWater({ gx: 20.5, gz: 20.5 }, false, 1).code, 'noWater');
});

test('water is not painted over parts or roads', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  const parts = e.count, roads = e.roads.length;
  assert.equal(e.paintWater({ gx: 10.5, gz: 4.5 }, true, 1).code, 'waterBlocked', 'road cell');
  const p = e.serialize().parts.find(x => x.part.startsWith('house-basic@')); // @3 since 0.85
  assert.equal(e.paintWater({ gx: p.at[0] + 0.5, gz: p.at[1] + 0.5 }, true, 1).code, 'waterBlocked', 'house cell');
  const r = e.paintWater({ gx: 1.5, gz: 1.5 }, true, 3);
  assert.ok(r.ok && r.added > 0);
  assert.equal(e.count, parts); assert.equal(e.roads.length, roads);
});
