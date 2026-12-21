// 0.77: alive check. 0.70 to 0.76 run together in one scene, tuned. The example scenes and new scenes run on a
// slower clock (a day in 12 minutes), so people, deliveries, buses and calls keep up with the day. A person who has
// waited at the curb a while walks past a vehicle that stands still beside the crossing, so the two no longer wait
// for each other. People with no house in the scene walk off the edge of the ground at night and back in the morning,
// instead of standing in a heap. Where a walk runs along a road (houses right against it), people keep to the kerb
// and the vehicles pass them. Fires and people taken ill come less often in a small town.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { makeEngine, readScene, root } from '../headless.mjs';
import { normalizeScene } from '../../engine/core/scene.js';
import { curbClear, kerbSide, pedestrianHold, WALK_KIND } from '../../engine/systems/people.js';
import { eventOdds } from '../../engine/systems/events.js';

test('the examples and a new scene run a day in 12 minutes or slower', () => {
  assert.equal(normalizeScene({ ground: { width: 8, depth: 8 } }).systems.clock.speed, 120);
  const names = readdirSync(resolve(root, 'scenes')).filter(f => f.endsWith('.scene.json')).map(f => f.replace('.scene.json', ''));
  assert.ok(names.length >= 19);
  for (const n of names) {
    const c = readScene(n).systems.clock;
    assert.ok(c && c.speed <= 120, `${n}: ${c && c.speed}`);
  }
});

test('after waiting, a person walks past a vehicle standing still beside the crossing, never a moving one', () => {
  const stopped = [{ x: 0.7, z: 0, v: 0, heading: 0 }];
  assert.equal(curbClear(0, 0, stopped, 0), false, 'at first they wait');
  assert.equal(curbClear(0, 0, stopped, 9), false, 'still waiting after 9 s');
  assert.equal(curbClear(0, 0, stopped, 11), true, 'after 10 s they go past it');
  const onSpot = [{ x: 0.2, z: 0, v: 0, heading: 0 }];
  assert.equal(curbClear(0, 0, onSpot, 11), false, 'one standing on the very spot keeps them back longer');
  assert.equal(curbClear(0, 0, onSpot, 21), true, 'but not for ever');
  const moving = [{ x: 0.7, z: 0, v: 1, heading: 0 }];
  assert.equal(curbClear(0, 0, moving, 60), false, 'a moving vehicle close by always keeps them back');
});

test('along a road with a house against it, the walk keeps to the kerb and vehicles pass', () => {
  // Road along rows 1 and 2, a house in row 0, open ground in row 3
  const w = 5, d = 4, K = Object.fromEntries(WALK_KIND.map((v, i) => [v, i]));
  const kind = new Uint8Array(w * d);
  for (let x = 0; x < w; x++) { kind[x] = K.none; kind[w + x] = K.road; kind[2 * w + x] = K.road; kind[3 * w + x] = K.ground; }
  const walk = { w, d, kind };
  const along = [[1, 1], [2, 1], [3, 1]];
  assert.deepEqual(kerbSide(walk, along, 1, [0, 1]), [0, -1], 'row 1 keeps to the house side');
  assert.deepEqual(kerbSide(walk, [[1, 2], [2, 2], [3, 2]], 1, [0, 2]), [0, 1], 'row 2 keeps to the open side');
  assert.equal(kerbSide(walk, [[2, 3], [2, 2], [2, 1]], 1, [2, 3]), null, 'straight across is not along');
  // A lane along x, road 2 wide: one walking by the kerb is passed; one in the lane is waited for
  const A = { x: 0, z: 0 }, e = { from: A, dx: 1, dz: 0, len: 10, width: 2 };
  const m = { edge: e, next: null, t: 2, len: 1 };
  assert.equal(pedestrianHold(m, [{ x: 4, z: 0.86, kerb: true }]), Infinity);
  assert.ok(Number.isFinite(pedestrianHold(m, [{ x: 4, z: 0.5, kerb: true }])));
  assert.ok(Number.isFinite(pedestrianHold(m, [{ x: 4, z: 0.86 }])));
});

test('in small-town some walks run by the kerb', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  e.clock.setDay(2); e.clock.set(7); e.clock.setSpeed(120); e.clock.play(true);
  let seen = 0;
  for (let k = 0; k < 1200 && !seen; k++) { e.step(30); seen = e.peopleState().filter(p => p.kerb).length; }
  assert.ok(seen > 0);
});

test('with no house in the scene, people walk off for the night and come back in the morning', async () => {
  const e = makeEngine(); await e.loadScene(readScene('city-hall-square'));
  e.clock.setDay(2); e.clock.set(23); e.clock.setSpeed(60); e.clock.play(true);
  for (let k = 0; k < 40; k++) e.step(60);
  let ps = e.peopleState();
  const out = ps.filter(p => p.away === 'out');
  assert.ok(out.length >= ps.length / 2, `${out.length} of ${ps.length} away`);
  for (const p of out) assert.equal(p.visible, false);
  const still = ps.filter(p => p.visible && p.state !== 'walk');
  for (let i = 0; i < still.length; i++) for (let j = i + 1; j < still.length; j++) {
    assert.ok(Math.hypot(still[i].x - still[j].x, still[i].z - still[j].z) > 0.25, `${still[i].id} on ${still[j].id}`);
  }
  e.clock.set(9);
  for (let k = 0; k < 40; k++) e.step(60);
  ps = e.peopleState();
  assert.ok(ps.filter(p => p.away === 'out').length < out.length / 2, 'most are back');
  assert.ok(ps.some(p => p.goal && p.goal.act === 'work'));
});

test('fires and illness come less often in a small town', () => {
  const ctx = n => ({ people: Array.from({ length: n }, () => ({})), places: new Map() });
  const small = eventOdds(ctx(10), []), big = eventOdds(ctx(40), []), huge = eventOdds(ctx(60), []);
  assert.ok(small.medical < big.medical);
  assert.equal(big.medical, huge.medical);
  assert.ok(Math.abs(big.medical - 0.15) < 1e-9);
  assert.ok(small.fire > 0 && small.medical > 0, 'never none');
});
