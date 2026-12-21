// Gates (0.24): a gate sits in a run of walls or fences, joins them, opens by day and lets people through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEngine } from '../headless.mjs';
import * as THREE from '../../vendor/three.module.min.js';

const flat = () => ({ engine: '0.8', seed: 5, ground: { width: 20, depth: 20 }, parts: [], movers: [] });
const sides = (e, id) => e.describe({ kind: 'part', id }).joins.sides.slice().sort();
const idAt = (e, x, z) => e.serialize().parts.find(p => p.at[0] === x && p.at[1] === z).id;
const data = (e, id) => {
  let u = null;
  e.scene.getObjectByName(`part:${id}`).traverse(o => { if (!u && o.userData && o.userData.doors) u = o.userData; });
  return u;
};
const size = (e, id) => {
  const o = e.scene.getObjectByName(`part:${id}`);
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o, true).getSize(new THREE.Vector3());
};

test('a gate in a stone wall joins the walls on both sides', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.placeRow('stone-wall@2', { gx: 2.5, gz: 5.5 }, { gx: 8.5, gz: 5.5 });
  await e.remove({ kind: 'part', id: idAt(e, 5, 5) });
  assert.deepEqual(sides(e, idAt(e, 4, 5)), ['-x']);
  assert.ok((await e.place('wall-gate@1', { gx: 5.5, gz: 5.5 })).ok);
  const gate = idAt(e, 5, 5);
  assert.deepEqual(sides(e, gate), ['+x', '-x']);
  assert.deepEqual(sides(e, idAt(e, 4, 5)), ['+x', '-x'], 'the wall reaches up to the gate');
  assert.deepEqual(sides(e, idAt(e, 6, 5)), ['+x', '-x']);
  assert.deepEqual(e.brokenList(), []);
});

test('a gate stands across a run along z, whatever its own turn', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.placeRow('fence@1', { gx: 5.5, gz: 2.5 }, { gx: 5.5, gz: 8.5 });
  await e.remove({ kind: 'part', id: idAt(e, 5, 5) });
  assert.ok((await e.place('fence-gate@1', { gx: 5.5, gz: 5.5 }, { open: 2 }, 0)).ok);
  const s = size(e, idAt(e, 5, 5));
  assert.ok(s.z > 0.9 && s.x < 0.3, `gate is ${s.x.toFixed(2)}×${s.z.toFixed(2)}`);
  assert.ok((await e.place('wall-gate@1', { gx: 6.5, gz: 5.5 })).ok);
  assert.deepEqual(sides(e, idAt(e, 6, 5)), [], 'a stone gate does not join a fence');
});

test('gates open by day and shut at night, or stay as set', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.place('wall-gate@1', { gx: 3.5, gz: 3.5 });
  await e.place('fence-gate@1', { gx: 6.5, gz: 3.5 }, { open: 1 });
  await e.place('fence-gate@1', { gx: 9.5, gz: 3.5 }, { open: 2 });
  const [a, b, c] = [idAt(e, 3, 3), idAt(e, 6, 3), idAt(e, 9, 3)];
  e.clock.set(12); e.step(2);
  assert.deepEqual([data(e, a).isOpen, data(e, b).isOpen, data(e, c).isOpen], [true, true, false]);
  e.clock.set(22); e.step(2);
  assert.deepEqual([data(e, a).isOpen, data(e, b).isOpen, data(e, c).isOpen], [false, true, false]);
  e.setSeason('winter'); e.step(2);
  assert.ok(data(e, a).snows.every(s => s.visible));
});

test('people can walk through a gate but not through a wall', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.placeRow('stone-wall@2', { gx: 2.5, gz: 5.5 }, { gx: 4.5, gz: 5.5 });
  await e.place('wall-gate@1', { gx: 5.5, gz: 5.5 });
  assert.equal(e.walkable(3, 5), 0);
  assert.equal(e.walkable(5, 5), 1);
});

test('gates come back the same from a replay', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  await e.placeRow('stone-wall@2', { gx: 2.5, gz: 2.5 }, { gx: 4.5, gz: 2.5 });
  await e.place('wall-gate@1', { gx: 5.5, gz: 2.5 }, { open: 1 });
  await e.placeRow('stone-wall@2', { gx: 6.5, gz: 2.5 }, { gx: 8.5, gz: 2.5 });
  e.step(5);
  const g = makeEngine();
  const res = await g.replay(JSON.parse(JSON.stringify(e.replayLog())));
  assert.equal(res.ok, true);
  assert.deepEqual(g.serialize(), e.serialize());
  assert.deepEqual(sides(g, idAt(g, 5, 2)), ['+x', '-x']);
});

test('the validator only takes walkThrough on a 1×1 static part', async () => {
  const { metaCheck } = await import('../../engine/validator/validate.js');
  const base = { name: 'g', version: 1, footprint: [1, 1], maxHeight: 1 };
  assert.equal(metaCheck({ ...base, walkThrough: true }).ok, true);
  assert.equal(metaCheck({ ...base, walkThrough: 'yes' }).ok, false);
  assert.equal(metaCheck({ ...base, footprint: [2, 2], walkThrough: true }).ok, false);
});
