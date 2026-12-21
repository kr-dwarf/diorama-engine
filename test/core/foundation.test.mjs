// The foundation (0.9): fixed steps, one random stream per mover, the edit log and replays, part manifests and pins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const { createStepper, STEP } = await import(pathToFileURL(join(root, 'engine/core/sim.js')).href);
const frozen = JSON.parse(readFileSync(resolve(root, 'parts/frozen.json'), 'utf8')).parts;
const snap = e => e.moversState().map(m => [m.id, m.pos.x.toFixed(5), m.pos.z.toFixed(5), m.v.toFixed(5)]);

test('the world moves in the same steps at any frame rate', () => {
  const counts = [];
  for (const fps of [30, 60, 75, 144]) {
    const s = createStepper();
    let real = 0;
    // Uneven frames around the given rate, ten seconds in all
    for (let i = 0; real < 10 - 1e-9; i++) { const dt = Math.min(10 - real, (1 / fps) * (0.7 + 0.6 * ((i * 7919) % 100) / 100)); real += dt; s.advance(dt, () => {}); }
    counts.push(s.count);
  }
  for (const c of counts) assert.ok(Math.abs(c - 600) <= 1, `about 600 steps in 10 s (got ${c})`);
  const slow = createStepper();
  slow.advance(5, () => {});
  assert.equal(slow.count, 8, 'one long pause runs at most 8 steps, never minutes of catching up');
});

test('stepping one at a time or many at once gives the same world', async () => {
  const a = makeEngine(); await a.loadScene(readScene('small-town')); a.clock.play(true);
  const b = makeEngine(); await b.loadScene(readScene('small-town')); b.clock.play(true);
  a.step(900);
  for (let i = 0; i < 900; i++) b.step(1);
  assert.equal(a.stepCount, 900);
  assert.deepEqual(snap(a), snap(b));
  assert.equal(a.clock.time, b.clock.time);
  assert.equal(a.stepSeconds, STEP);
});

test('adding a plane does not change where any car or bus goes', async () => {
  const run = async extra => {
    const e = makeEngine(); await e.loadScene(readScene('small-town'));
    if (extra) assert.equal((await e.place('plane-basic@1', { gx: 6, gz: 6 }, {})).ok, true);
    e.step(60 * 60);
    return snap(e).filter(r => !r[0].startsWith('plane'));
  };
  assert.deepEqual(await run(false), await run(true));
});

test('the same edits give the same ids', async () => {
  const ids = [];
  for (let k = 0; k < 2; k++) {
    const e = makeEngine(); await e.loadScene({ seed: 3, ground: { width: 20, depth: 16 } });
    ids.push((await e.place('house-basic@1', { gx: 4, gz: 4 }, {}, 0)).id, (await e.place('house-basic@1', { gx: 10, gz: 8 }, {}, 0)).id);
  }
  assert.deepEqual(ids, ['house-basic-1', 'house-basic-2', 'house-basic-1', 'house-basic-2']);
});

test('a replay gives back the same world, step for step', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  e.clock.play(true);
  e.step(120);
  assert.equal((await e.place('house-basic@1', { gx: 2, gz: 15 }, { floors: 2, roof: 1 }, 90)).ok, true);
  e.step(60);
  e.setWeather('rain');
  e.setWeatherIntensity(0.8);
  assert.equal(e.addRoad({ gx: 24, gz: 16 }, { gx: 28, gz: 16 }, 2).ok, true);
  e.step(200);
  const car = await e.place('car-basic@1', { gx: 10, gz: 12 }, { color: 4, style: 1 });
  assert.equal(car.ok, true);
  e.shapeHill({ gx: 1, gz: 22 }, 1);
  e.step(300);
  const firstTree = e.serialize().parts.find(p => p.part === 'tree-basic@1');
  assert.equal(e.remove({ kind: 'part', id: firstTree.id }), true);
  e.clock.set(19.5);
  e.setSeason('autumn');
  e.step(400);
  const log = JSON.parse(JSON.stringify(e.replayLog()));
  assert.equal(log.format, 'diorama-replay');
  assert.equal(log.steps, 1080);
  assert.deepEqual(log.events.map(x => x.op), ['play', 'place', 'weather', 'weatherPower', 'road', 'place', 'hill', 'remove', 'time', 'season']);

  const f = makeEngine();
  const res = await f.replay(log);
  assert.equal(res.ok, true);
  assert.equal(res.failed, 0);
  assert.equal(f.stepCount, 1080);
  assert.deepEqual(snap(f), snap(e));
  assert.deepEqual(f.serialize(), e.serialize());
  assert.deepEqual(f.replayLog().events, log.events, 'a replay writes the same log again');
  // Both keep running the same way afterwards
  e.step(600); f.step(600);
  assert.deepEqual(snap(f), snap(e));
});

test('a replay can stop part way, and a broken one is refused', async () => {
  const e = makeEngine(); await e.loadScene(readScene('demo'));
  e.step(100); e.setWeather('snow'); e.step(100);
  const log = e.replayLog();
  const f = makeEngine();
  await f.replay(log, { toStep: 50 });
  assert.equal(f.stepCount, 50);
  assert.equal(f.weather.type, 'clear', 'the snow comes later');
  assert.equal((await f.replay({ format: 'something-else' })).ok, false);
  const g = makeEngine();
  const r = await g.replay({ ...log, events: [...log.events, { step: 10, op: 'formatDisk', args: {} }, { step: -1, op: 'weather', args: { type: 'fog' } }] });
  assert.equal(r.ignored, 2, 'unknown or out-of-range edits are skipped');
  assert.equal(g.weather.type, 'snow');
});

test('released parts carry a manifest that matches their file', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  await e.preload(Object.keys(frozen));
  const reps = (await e.reports()).filter(r => frozen[r.ref]);
  assert.equal(reps.length, Object.keys(frozen).length);
  for (const r of reps) {
    assert.equal(r.ok, true, r.ref);
    assert.equal(r.sha256, frozen[r.ref], `${r.ref} hash`);
    const m = r.checks.find(c => c.id === 'manifest');
    assert.ok(m && m.ok, `${r.ref} manifest check`);
    const man = JSON.parse(readFileSync(resolve(root, 'parts', r.ref, 'manifest.json'), 'utf8'));
    assert.equal(man.sha256, frozen[r.ref]);
  }
});

// 0.79: small town drives the true-size bus (bus-basic@2, docs/size-chart.md)
test('saved scenes pin their parts, and a part that changed is not used', async () => {
  const e = makeEngine(); await e.loadScene(readScene('small-town'));
  const saved = e.serialize();
  assert.equal(saved.engine, '0.8');
  assert.equal(saved.pins['tree-basic@1'], frozen['tree-basic@1']);
  assert.equal(saved.pins['bus-basic@2'], frozen['bus-basic@2']);
  const ok = makeEngine(); await ok.loadScene(saved);
  assert.deepEqual(ok.brokenList(), []);
  const bad = makeEngine();
  const r = await bad.loadScene({ ...saved, pins: { ...saved.pins, 'tree-basic@1': 'a'.repeat(64), 'bus-basic@2': 'b'.repeat(64) } });
  const trees = saved.parts.filter(p => p.part === 'tree-basic@1').length;
  assert.equal(bad.brokenList().length, trees, 'every tree shows as a gray box');
  assert.equal(bad.moversState().filter(m => m.part === 'bus-basic@2').length, 0, 'buses with the wrong pin are left out');
  assert.ok(r.reports.find(x => x.ref === 'tree-basic@1').checks.some(c => c.id === 'pin' && !c.ok));
  assert.equal(bad.serialize().pins['tree-basic@1'], 'a'.repeat(64), 'the pin is kept, not quietly replaced');
});
