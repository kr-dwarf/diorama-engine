// 0.95: what the engine keeps so that scenes saved by older versions still open, checked in one place.
// docs/old-scenes.md lists the same things in words. Taking any of them out would break someone's saved scene.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root, OLD_SCENES } from '../headless.mjs';

const { normalizeScene, SCENE_VERSION, COMPACT_VERSION } = await import(pathToFileURL(resolve(root, 'engine/core/scene.js')).href);
const { WORK_AT, DEFAULT_DOES } = await import(pathToFileURL(resolve(root, 'engine/systems/people.js')).href);
const read = f => readFileSync(resolve(root, f), 'utf8');
const versions = (() => {
  const v = new Map();
  for (const d of readdirSync(resolve(root, 'parts'))) {
    const m = d.match(/^(.+)@(\d+)$/);
    if (m) v.set(m[1], [...(v.get(m[1]) || []), Number(m[2])]);
  }
  return v;
})();

test('a scene with only a ground, as 0.2 wrote it, opens with the defaults', async () => {
  const n = normalizeScene({ engine: '0.2', ground: { width: 12, depth: 10 } });
  assert.equal(n.engine, SCENE_VERSION);
  assert.equal(n.ground.heights, 'flat');
  assert.equal(n.ground.terrain, null);
  assert.deepEqual([n.ground.roads, n.ground.rails, n.parts, n.movers], [[], [], [], []]);
  assert.deepEqual(n.systems, { clock: { start: '13:50', speed: 120 }, season: { current: 'summer' }, weather: { type: 'clear', intensity: 0.6 }, traffic: { green: 8 } });
  const e = makeEngine();
  const r = await e.loadScene({ engine: '0.2', ground: { width: 12, depth: 10 } });
  assert.equal(r.skipped, 0);
  assert.equal(e.serialize().engine, SCENE_VERSION);
});

test(`files and links in format ${COMPACT_VERSION} (0.65) read back as the very same scene`, async () => {
  const a = makeEngine();
  await a.loadScene(readScene('small-town'));
  const compact = a.serialize({ compact: true });
  assert.equal(compact.engine, COMPACT_VERSION);
  const b = makeEngine();
  await b.loadScene(compact);
  assert.deepEqual(b.serialize(), a.serialize());
});

test('every older version of a part is still here, so a scene that names one still finds it', () => {
  for (const [name, list] of versions) {
    const top = Math.max(...list);
    for (let v = 1; v <= top; v++) assert.ok(list.includes(v), `${name}@${v} is still in parts/`);
  }
  // and every part any example, old example, set or pack names
  const refs = new Set();
  const walk = (dir, end) => { for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = resolve(dir, f.name);
    if (f.isDirectory()) walk(p, end); else if (f.name.endsWith(end)) for (const m of readFileSync(p, 'utf8').matchAll(/"([a-z][a-z0-9-]*@\d+)"/g)) refs.add(m[1]);
  } };
  walk(resolve(root, 'scenes'), '.json');
  walk(OLD_SCENES, '.json');
  walk(resolve(root, 'sets'), '.json');
  walk(resolve(root, 'packs'), '.json');
  assert.ok(refs.size > 200, `found the parts scenes name (${refs.size})`);
  for (const ref of refs) if (!ref.startsWith('test-')) assert.ok(existsSync(resolve(root, 'parts', ref, 'part.js')), `${ref} is in parts/`);
});

test('the example scenes as 0.89 saved them still open with every part in place', async () => {
  const names = readdirSync(OLD_SCENES).filter(f => f.endsWith('.scene.json'));
  assert.ok(names.length >= 7);
  for (const f of names) {
    const sc = JSON.parse(readFileSync(resolve(OLD_SCENES, f), 'utf8'));
    const e = makeEngine();
    const r = await e.loadScene(sc);
    assert.equal(r.skipped || 0, 0, `${f}: no part skipped`);
    assert.equal(e.serialize().parts.length, normalizeScene(sc).parts.length, f);
  }
});

test('a road gap from before 0.59 is joined when the scene opens', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.53', seed: 3, ground: { width: 30, depth: 20, roads: [{ from: [2, 10], to: [12, 10], width: 2 }, { from: [13, 10], to: [25, 10], width: 2 }] }, parts: [], movers: [] });
  assert.deepEqual(e.serialize().ground.roads.map(r => [r.from, r.to]), [[[2, 10], [13, 10]], [[13, 10], [25, 10]]]);
});

test('parts made before 0.53 still get their workers, and parts made before meta.does still get their uses', () => {
  for (const name of [...Object.keys(WORK_AT), ...Object.keys(DEFAULT_DOES)]) assert.ok(versions.has(name), `${name} is a part`);
  assert.ok(Object.keys(WORK_AT).length >= 5);
  assert.deepEqual(DEFAULT_DOES['house-basic'], ['home']);
});

test('the page keeps its saved scene under the 0.4 key, and the guide says why', () => {
  assert.match(read('app/app.js'), /const SAVE_KEY = 'diorama-engine-v0\.4-scene';/);
  for (const f of ['docs/old-scenes.md', 'docs/old-scenes.ko.md']) {
    const doc = read(f);
    for (const w of ['diorama-engine-v0.4-scene', 'normalizeScene', COMPACT_VERSION, 'WORK_AT', 'DEFAULT_DOES', 'joinLoadedRoads', 'scenes-0.89', 'frozen.json', 'test/core/old-scenes.test.mjs'])
      assert.ok(doc.includes(w), `${f} names ${w}`);
  }
});
