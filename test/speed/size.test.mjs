// Bigger grounds (0.13, 0.28): up to 400 x 400 cells, and repeated parts drawn together (engine/core/batch.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';

const THREE = await import('three');
const { LIMITS, normalizeScene } = await import(pathToFileURL(join(root, 'engine/core/scene.js')).href);
const { createBatcher, batchable, BATCH_FROM, BATCH_VARIANTS } = await import(pathToFileURL(join(root, 'engine/core/batch.js')).href);

const flat = (w, d) => ({ format: 'diorama-scene', version: '0.7', seed: 7, ground: { width: w, depth: d, tiles: [] }, parts: [], movers: [] });

// A forest: trees 3 cells apart on a w x d ground
function forest(w, d, n, extra = {}) {
  const s = flat(w, d);
  for (let i = 0, k = 0; k < n && i < 10000; i++) {
    const x = 1 + (i * 3) % (w - 3), z = 1 + Math.floor((i * 3) / (w - 3)) * 3;
    if (z > d - 3) break;
    s.parts.push({ id: `tree-basic-${++k}`, part: 'tree-basic@1', at: [x, z], rotate: 0, params: { height: 3.2 }, ...extra });
  }
  return s;
}

test('grounds go up to 2000 x 2000 cells (0.66; 400 before), and no further', () => {
  assert.equal(LIMITS.maxSize, 2000);
  const s = normalizeScene(flat(2050, 1999));
  assert.equal(s.ground.width, 2000);
  assert.equal(s.ground.depth, 1999);
});

test('a 200 x 200 ground loads, steps and keeps its size', async () => {
  const e = makeEngine();
  await e.loadScene(flat(200, 200));
  const out = e.serialize();
  assert.equal(out.ground.width, 200);
  assert.equal(out.ground.depth, 200);
  e.clock.play(true);
  assert.equal(e.step(60), 60);
  const r = await e.place('tree-basic@1', { gx: 198, gz: 198 }, {});
  assert.equal(r.ok, true, 'a part fits in the far corner');
});

test(`${BATCH_FROM} or more copies of one part are drawn together, fewer are drawn one by one`, async () => {
  const few = makeEngine();
  await few.loadScene(forest(60, 60, BATCH_FROM - 1));
  let st = few.drawStats();
  assert.equal(st.parts, BATCH_FROM - 1);
  assert.equal(st.batches, 0);
  assert.equal(st.alone, BATCH_FROM - 1);

  // The next copy tips it over: every copy joins
  const r = await few.place('tree-basic@1', { gx: 55, gz: 55 }, { height: 3.2 });
  assert.equal(r.ok, true);
  st = few.drawStats();
  assert.equal(st.batches, 1);
  assert.equal(st.copies, BATCH_FROM);
  assert.equal(st.alone, 0);

  // Taking copies away keeps the rest drawn together; the last one gone takes the batch with it
  for (const id of few.batchedIds().slice(1)) few.remove({ kind: 'part', id });
  st = few.drawStats();
  assert.equal(st.copies, 1);
  few.remove({ kind: 'part', id: few.batchedIds()[0] });
  assert.equal(few.drawStats().batches, 0);
});

test('a big forest costs a few dozen meshes, not thousands', async () => {
  const e = makeEngine();
  await e.loadScene(forest(200, 200, 1500));
  const st = e.drawStats();
  assert.equal(st.parts, 1500);
  assert.equal(st.copies, 1500);
  assert.equal(st.alone, 0);
  assert.ok(st.meshes < 100, `instanced meshes ${st.meshes}`);
  assert.ok(st.sceneMeshes < 400, `meshes in the scene ${st.sceneMeshes}`);
  // Different settings are a different kind: tall trees get their own batch
  const s = forest(120, 120, 80);
  s.parts.forEach((p, i) => { if (i % 2) p.params = { height: 4.5 }; });
  const two = makeEngine();
  await two.loadScene(s);
  assert.equal(two.drawStats().batches, 2);
});

test('the scene file is the same whether copies are drawn together or not', async () => {
  const s = forest(100, 100, 200);
  const e = makeEngine();
  await e.loadScene(s);
  assert.equal(e.drawStats().copies, 200);
  const out = e.serialize();
  assert.deepEqual(out.parts.map(p => [p.id, p.at, p.params]), s.parts.map(p => [p.id, p.at, p.params]));
  const again = makeEngine();
  await again.loadScene(out);
  assert.deepEqual(again.serialize().parts, out.parts);
});

test('season and weather reach the variants, and each drawn copy points back to its id', async () => {
  const e = makeEngine();
  await e.loadScene(forest(100, 100, 60));
  e.setSeason('winter');
  e.drawStats();
  const scene = [];
  e.scene.traverse(o => { if (o.isInstancedMesh && o.userData.batch) scene.push(o); });
  assert.ok(scene.length > 0);
  const leafColors = new Set(scene.filter(m => m.material && m.material.color).map(m => m.material.color.getHexString()));
  e.setSeason('summer');
  e.drawStats();
  const summer = new Set(scene.filter(m => m.material && m.material.color).map(m => m.material.color.getHexString()));
  assert.notDeepEqual([...leafColors].sort(), [...summer].sort(), 'leaf colors change with the season');
  // Each instance points back to its copy's id
  for (const m of scene) for (let k = 0; k < m.count; k++) assert.ok(e.batchedIds().includes(m.userData.ids[k]));
});

test('the batcher: tick moves every copy, a variant that throws hands the copies back', () => {
  const group = new THREE.Group();
  let failed = null, reacts = 0;
  const mod = {
    meta: { name: 't', listens: ['season'] },
    build() { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()); g.add(m); g.userData.m = m; return g; },
    react(obj, st) { reacts++; if (st.season === 'boom') throw new Error('bad'); },
    tick(obj, dt, t) { obj.userData.m.position.y = t; },
  };
  assert.equal(batchable(mod), true);
  assert.equal(batchable({ meta: { listens: ['traffic'] } }), false);
  assert.equal(batchable({ meta: { kind: 'mover' } }), false);
  const b = createBatcher({ group, makeVariant: () => mod.build(), variantOf: id => Number(id.slice(1)), state: () => 'summer', onFail: (k, why) => { failed = [k, why]; } });
  b.create('k', mod);
  assert.equal(reacts, BATCH_VARIANTS, 'each variant gets the current state once');
  for (let i = 0; i < 10; i++) { const h = new THREE.Group(); h.position.set(i, 0, 0); group.add(h); b.add('k', `c${i}`, h); }
  b.sync();
  const ims = group.children.filter(o => o.isInstancedMesh);
  assert.equal(ims.reduce((n, m) => n + m.count, 0), 10);
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3();
  b.tick(1 / 60, 2.5);
  b.sync();
  ims[0].getMatrixAt(0, m4);
  p.setFromMatrixPosition(m4);
  assert.equal(p.y, 2.5, 'the tick moved the piece in every copy');
  b.react('season', 'boom');
  assert.equal(failed[0], 'k');
  assert.match(failed[1], /react: bad/);
});
