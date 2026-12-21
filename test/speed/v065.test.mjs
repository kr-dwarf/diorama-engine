// 0.65: copies drawn together sooner on a big ground, and smaller scene files. On a ground of more than 16 squares a
// kind joins look-alikes from 12 copies (32 elsewhere, so every example scene looks as before); files and links write
// runs of like parts once (format 0.9), and the file lays each part or run out on one line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const S = await import(pathToFileURL(join(root, 'engine/core/scene.js')).href);
const { BATCH_FROM, BIG_BATCH_FROM } = await import(pathToFileURL(join(root, 'engine/core/batch.js')).href);
const { bigTown } = await import(pathToFileURL(join(root, 'tools/profile.mjs')).href);

function forest(w, n) {
  const s = { engine: '0.8', seed: 7, ground: { width: w, depth: w }, parts: [], movers: [] };
  for (let k = 0; k < n; k++) s.parts.push({ id: `tree-basic-${k + 1}`, part: 'tree-basic@1', at: [2 + (k % 20) * 3, 2 + Math.floor(k / 20) * 3], rotate: 0, params: { height: 3.2 } });
  return s;
}

test('on a big ground a kind is drawn together from 12 copies, on a small one from 32', async () => {
  assert.equal(BIG_BATCH_FROM, 12);
  assert.equal(BATCH_FROM, 32);
  const big = makeEngine();
  await big.loadScene(forest(400, BIG_BATCH_FROM));
  assert.equal(big.ground.lazyChunks, true);
  let st = big.drawStats();
  assert.equal(st.alone, 0);
  assert.equal(st.copies, BIG_BATCH_FROM);

  const fewer = makeEngine();
  await fewer.loadScene(forest(400, BIG_BATCH_FROM - 1));
  assert.equal(fewer.drawStats().alone, BIG_BATCH_FROM - 1);
  // the next copy placed tips it over
  const r = await fewer.place('tree-basic@1', { gx: 300, gz: 300 }, { height: 3.2 });
  assert.equal(r.ok, true);
  st = fewer.drawStats();
  assert.equal(st.alone, 0);
  assert.equal(st.copies, BIG_BATCH_FROM);

  const small = makeEngine();
  await small.loadScene(forest(80, BIG_BATCH_FROM + 5));
  assert.equal(small.ground.lazyChunks, false);
  assert.equal(small.drawStats().alone, BIG_BATCH_FROM + 5);
  // 0.90: a wide ground (from 128 x 64 cells) that is not big draws together from 12 copies too
  const wide = makeEngine();
  await wide.loadScene(forest(128, BIG_BATCH_FROM));
  assert.equal(wide.ground.lazyChunks, false);
  assert.equal(wide.drawStats().alone, 0);
});

test('every example scene is a small ground, so it is drawn as before', async () => {
  // The big land (0.66) is the one example made to be big
  for (const f of readdirSync(join(root, 'scenes')).filter(n => n.endsWith('.scene.json') && n !== 'big-land.scene.json')) {
    const s = S.normalizeScene(readScene(f.replace('.scene.json', '')));
    assert.ok(Math.ceil(s.ground.width / 64) * Math.ceil(s.ground.depth / 64) <= 16, f);
  }
});

test('runs of like parts are written once and open as they were, in the same order', () => {
  const parts = [
    { id: 'tree-basic-3', part: 'tree-basic@1', at: [1, 1], rotate: 0, params: { height: 3 } },
    { id: 'tree-basic-4', part: 'tree-basic@1', at: [3, 1], rotate: 0, params: { height: 3 } },
    { id: 'tree-basic-5', part: 'tree-basic@1', at: [5, 1], rotate: 0, params: { height: 3 } },
    { id: 'house-basic-1', part: 'house-basic@1', at: [8, 8], rotate: 90, params: {} },
    { id: 'tree-basic-9', part: 'tree-basic@1', at: [7, 1], rotate: 0, params: { height: 3 } },
    { id: 'my-oak', part: 'tree-basic@1', at: [9, 1], rotate: 0, params: { height: 3 } },
    { id: 'tree-basic-07', part: 'tree-basic@1', at: [11, 1], rotate: 0, params: { height: 3 } },
    { id: 'bench-1', part: 'bench@1', at: [2, 6], rotate: 180, params: { wood: 1 } },
    { id: 'bench-2', part: 'bench@1', at: [3, 6], rotate: 180, params: { wood: 1 } },
  ];
  const packed = S.packParts(parts);
  assert.deepEqual(packed, [
    { part: 'tree-basic@1', params: { height: 3 }, run: [1, 1, 3, 1, 5, 1], ids: 3 },
    { id: 'house-basic-1', part: 'house-basic@1', rotate: 90, at: [8, 8] },
    { part: 'tree-basic@1', params: { height: 3 }, run: [7, 1, 9, 1, 11, 1], ids: [9, 'my-oak', 'tree-basic-07'] },
    { part: 'bench@1', params: { wood: 1 }, rotate: 180, run: [2, 6, 3, 6], ids: 1 },
  ]);
  const scene = { ground: { width: 20, depth: 20 }, parts };
  assert.deepEqual(S.normalizeScene({ ...scene, parts: packed }).parts, S.normalizeScene(scene).parts);
});

test('a broken run drops only what cannot be read', () => {
  const out = S.unpackParts([
    { part: 'tree-basic@1', run: [1, 1, 'x', 2, 4, 4, 9], ids: 2 },
    { run: [1, 1] },
    { part: 'bench@1', run: [5, 5], ids: [0] },
    { id: 'a', part: 'bench@1', at: [6, 6] },
  ]);
  assert.deepEqual(out.map(p => [p.id, p.at]), [['tree-basic-2', [1, 1]], ['tree-basic-4', [4, 4]], [undefined, [5, 5]], ['a', [6, 6]]]);
});

test('the engine writes format 0.9 for files, and it opens to the same scene', async () => {
  const e = makeEngine();
  await e.loadScene(bigTown(400, 3000, 1500));
  const full = e.serialize(), small = e.serialize({ compact: true });
  assert.equal(full.engine, '0.8');
  assert.equal(small.engine, '0.9');
  const oldText = JSON.stringify(full, null, 2), text = S.sceneText(small);
  assert.ok(text.length * 10 < oldText.length, `${text.length} vs ${oldText.length}`);
  const back = makeEngine();
  await back.loadScene(JSON.parse(text));
  const again = back.serialize();
  assert.deepEqual(again.parts, full.parts);
  assert.deepEqual(again.ground, full.ground);
  assert.deepEqual(again.movers.map(m => m.id), full.movers.map(m => m.id)); // movers settle onto their road as they load
});

test('a scene file lays out one part, run or mover a line', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('small-town'));
  const sc = e.serialize({ compact: true });
  const text = S.sceneText(sc);
  assert.deepEqual(JSON.parse(text), JSON.parse(JSON.stringify(sc)));
  const lines = text.split('\n');
  for (const p of [...sc.parts, ...sc.movers]) assert.ok(lines.some(l => l.trim().replace(/,$/, '') === JSON.stringify(p)));
  assert.ok(text.length < JSON.stringify(e.serialize(), null, 2).length * 0.7);
  assert.equal(S.sceneText({ ...sc, parts: [], movers: [] }).includes('"parts": []'), true);
});
