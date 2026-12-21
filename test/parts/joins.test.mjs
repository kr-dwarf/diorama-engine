// Joining parts (0.23): walls and fences meet the ones next to them and turn at corners.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine } from '../headless.mjs';
import * as THREE from '../../vendor/three.module.min.js';

const flat = () => ({ engine: '0.8', seed: 5, ground: { width: 20, depth: 20 }, parts: [], movers: [] });
const sides = (e, id) => e.describe({ kind: 'part', id }).joins.sides.slice().sort();
const idAt = (e, x, z) => e.serialize().parts.find(p => p.at[0] === x && p.at[1] === z).id;
const size = (e, id) => {
  const o = e.scene.getObjectByName(`part:${id}`);
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o, true).getSize(new THREE.Vector3());
};

test('a row of walls joins end to end; the ends reach one way', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const r = await e.placeRow('stone-wall@2', { gx: 2.5, gz: 5.5 }, { gx: 6.5, gz: 5.5 });
  assert.equal(r.placed, 5);
  assert.deepEqual(sides(e, idAt(e, 2, 5)), ['+x']);
  assert.deepEqual(sides(e, idAt(e, 4, 5)), ['+x', '-x']);
  assert.deepEqual(sides(e, idAt(e, 6, 5)), ['-x']);
  assert.deepEqual(e.brokenList(), []);
});

test('an L of walls turns the corner, whatever way each one was turned', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.placeRow('stone-wall@2', { gx: 3.5, gz: 3.5 }, { gx: 7.5, gz: 3.5 });
  await e.placeRow('stone-wall@2', { gx: 3.5, gz: 4.5 }, { gx: 3.5, gz: 8.5 }, {}, 90);
  const corner = idAt(e, 3, 3);
  assert.deepEqual(sides(e, corner), ['+x', '+z']);
  // The run along z reaches along z, the run along x along x
  const alongZ = size(e, idAt(e, 3, 6)), alongX = size(e, idAt(e, 5, 3));
  assert.ok(alongZ.z > 0.95 && alongZ.x < 0.6, `z run is ${alongZ.x.toFixed(2)}×${alongZ.z.toFixed(2)}`);
  assert.ok(alongX.x > 0.95 && alongX.z < 0.6, `x run is ${alongX.x.toFixed(2)}×${alongX.z.toFixed(2)}`);
  // The corner reaches both ways
  const c = size(e, corner);
  assert.ok(c.x > 0.7 && c.z > 0.7);
  // A wall turned 0 with its only neighbor along z still runs along z
  const t = makeEngine(); await t.loadScene(flat());
  await t.place('stone-wall@2', { gx: 5.5, gz: 5.5 }, {}, 90);
  await t.place('stone-wall@2', { gx: 5.5, gz: 6.5 }, {}, 0);
  const s = size(t, idAt(t, 5, 6));
  assert.ok(s.z > 0.95 && s.x < 0.6);
});

test('a cross and a T, and different kinds do not join', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  for (const [x, z] of [[5, 5], [4, 5], [6, 5], [5, 4], [5, 6]]) assert.ok((await e.place('fence@1', { gx: x + 0.5, gz: z + 0.5 })).ok);
  assert.deepEqual(sides(e, idAt(e, 5, 5)), ['+x', '+z', '-x', '-z']);
  await e.remove({ kind: 'part', id: idAt(e, 5, 6) });
  assert.deepEqual(sides(e, idAt(e, 5, 5)), ['+x', '-x', '-z']);
  assert.ok((await e.place('stone-wall@2', { gx: 7.5, gz: 5.5 })).ok);
  assert.deepEqual(sides(e, idAt(e, 6, 5)), ['-x'], 'a fence does not join a stone wall');
  assert.deepEqual(sides(e, idAt(e, 7, 5)), []);
  assert.ok((await e.place('stone-wall@1', { gx: 8.5, gz: 5.5 })).ok);
  assert.deepEqual(sides(e, idAt(e, 7, 5)), [], 'the old wall does not join');
});

test('moving, removing, undo and redo keep the joins right', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.placeRow('stone-wall@2', { gx: 2.5, gz: 2.5 }, { gx: 5.5, gz: 2.5 });
  const end = idAt(e, 5, 2);
  assert.ok((await e.edit({ kind: 'part', id: end }, { at: [9, 9] })).ok);
  assert.deepEqual(sides(e, idAt(e, 4, 2)), ['-x'], 'the wall it left no longer reaches for it');
  assert.deepEqual(sides(e, end), []);
  await e.undo();
  assert.deepEqual(sides(e, idAt(e, 4, 2)), ['+x', '-x']);
  assert.deepEqual(sides(e, end), ['-x']);
  await e.remove({ kind: 'part', id: idAt(e, 3, 2) });
  assert.deepEqual(sides(e, idAt(e, 2, 2)), []);
  assert.deepEqual(sides(e, idAt(e, 4, 2)), ['+x']);
  await e.undo();
  assert.deepEqual(sides(e, idAt(e, 2, 2)), ['+x']);
  await e.redo();
  assert.deepEqual(sides(e, idAt(e, 2, 2)), []);
});

test('joins come back the same from a saved scene and from a replay', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.placeRow('stone-wall@2', { gx: 3.5, gz: 3.5 }, { gx: 8.5, gz: 3.5 }, { cap: 1 });
  await e.placeRow('stone-wall@2', { gx: 3.5, gz: 4.5 }, { gx: 3.5, gz: 9.5 }, { cap: 1 });
  await e.placeRow('fence@1', { gx: 10.5, gz: 10.5 }, { gx: 10.5, gz: 15.5 });
  const want = e.serialize().parts.map(p => [p.id, sides(e, p.id)]);
  const saved = JSON.parse(JSON.stringify(e.serialize()));
  assert.equal(JSON.stringify(saved).includes('"joins"'), false, 'joins are worked out, not saved');
  const f = makeEngine(); await f.loadScene(saved);
  assert.deepEqual(f.serialize().parts.map(p => [p.id, sides(f, p.id)]), want);
  const g = makeEngine();
  const res = await g.replay(JSON.parse(JSON.stringify(e.replayLog())));
  assert.equal(res.ok, true);
  assert.deepEqual(g.serialize(), e.serialize());
  assert.deepEqual(g.serialize().parts.map(p => [p.id, sides(g, p.id)]), want);
});

test('snow lies on every arm of a joining wall in winter', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.placeRow('stone-wall@2', { gx: 3.5, gz: 3.5 }, { gx: 6.5, gz: 3.5 }, { cap: 1 });
  await e.place('stone-wall@2', { gx: 3.5, gz: 4.5 }, { cap: 1 });
  e.setSeason('winter');
  e.step(2);
  const o = e.scene.getObjectByName(`part:${idAt(e, 3, 3)}`);
  let snows = null;
  o.traverse(x => { if (x.userData && x.userData.snows) snows = x.userData.snows; });
  assert.ok(snows.length >= 3, 'two arms and the middle cap');
  assert.ok(snows.every(s => s.visible));
});

test('the validator only takes joins on a 1×1 static part', async () => {
  const { metaCheck } = await import('../../engine/validator/validate.js');
  const base = { name: 'w', version: 1, footprint: [1, 1], maxHeight: 1 };
  assert.equal(metaCheck({ ...base, joins: 'wall' }).ok, true);
  assert.equal(metaCheck({ ...base, joins: 'Wall!' }).ok, false);
  assert.equal(metaCheck({ ...base, footprint: [2, 1], joins: 'wall' }).ok, false);
  assert.equal(metaCheck({ ...base, kind: 'mover', speed: 1, joins: 'wall' }).ok, false);
});
