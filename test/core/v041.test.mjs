// 0.41: a full check of the engine. Nothing new to place; the same world, lighter and quicker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { makeEngine, root } from '../headless.mjs';
import { bigTown } from '../../tools/profile.mjs';

const empty = (w = 24, d = 24) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d }, parts: [], movers: [] });
const holderOf = (e, id) => { let h = null; e.scene.traverse(o => { if (o.userData.partId === id) h = o; }); return h; };

test('removing a part lets go of the materials it made, and leaves the shared ones', async () => {
  const e = makeEngine();
  await e.loadScene(empty());
  const res = await e.place('lighthouse@1', { gx: 8, gz: 8 });
  const other = await e.place('streetlamp@1', { gx: 14, gz: 14 });
  assert.equal(res.ok && other.ok, true);
  e.step(1);
  const mats = h => { const s = new Set(); h.traverse(o => { if (o.material) for (const m of [].concat(o.material)) s.add(m); }); return s; };
  const mine = mats(holderOf(e, res.id)), kept = mats(holderOf(e, other.id));
  const freed = new Set();
  for (const m of mine) m.addEventListener('dispose', () => freed.add(m));
  for (const m of kept) m.addEventListener('dispose', () => freed.add(m));
  e.remove({ kind: 'part', id: res.id });
  e.step(1);
  assert.equal(holderOf(e, res.id), null);
  assert.ok(freed.size >= 2, `the lamp and beam materials are let go (${freed.size})`);
  for (const m of kept) assert.ok(!freed.has(m), 'nothing the streetlamp still uses is let go');
});

test('a still world rests between pictures, and wakes for changes, the camera and moving things', async () => {
  const saved = globalThis.requestAnimationFrame;
  let next = null, draws = 0;
  globalThis.requestAnimationFrame = f => { next = f; return 1; };
  const renderer = { setPixelRatio() {}, shadowMap: {}, setSize() {}, render() { draws++; } };
  try {
    const e = makeEngine({ renderer });
    let now = performance.now();
    const run = n => { const before = draws; for (let i = 0; i < n; i++) { now += 1000 / 60; next(now); } return draws - before; };
    await e.loadScene(empty());
    await e.place('streetlamp@1', { gx: 6, gz: 6 });
    run(10);
    assert.ok(run(120) <= 3, 'two seconds of a still world take a picture about once a second');
    e.redraw();
    assert.equal(run(1), 1, 'redraw() asks for the next picture');
    e.camera.position.x += 2;
    assert.equal(run(1), 1, 'a camera move is drawn at once');
    await e.place('windmill@1', { gx: 14, gz: 14 });
    run(2);
    const sway = run(60);
    assert.ok(sway >= 28 && sway <= 32, `turning blades alone are drawn every second frame (${sway})`);
    e.clock.play(true);
    assert.equal(run(60), 60, 'running time draws every frame');
    e.clock.play(false);
    e.setIdle(false);
    assert.equal(run(30), 30, 'setIdle(false) draws every frame');
    assert.equal(e.idle.on, false);
  } finally { globalThis.requestAnimationFrame = saved; }
});
