// 0.89: lighter drawing. Still parts that never move are joined per area; small low parts and people cast no shadow;
// the page can show what drawing costs; when pictures stay slow, shadows get smaller and then go; an example's
// parts come in one file; a big ground keeps far less in memory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { makeEngine, root, readScene, readExample } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const read = p => readFileSync(resolve(root, p), 'utf8');
const { AREA, AREA_EXACT_FROM } = await imp('engine/core/areas.js');
const { waterField } = await imp('engine/ground/terrain.js');
const { createI18n } = await imp('app/i18n.js');
const { bundles, BUNDLE_FROM } = await imp('tools/bundle-parts.mjs');

async function opened(name, extra = {}) {
  const e = makeEngine(extra);
  await e.loadScene(readScene(name));
  e.step(1);
  e.fitCamera();
  return e;
}

test('still parts are joined per area: fewer draw calls, the same picture otherwise, and it can be turned off', async () => {
  assert.equal(AREA, 16);
  assert.equal(AREA_EXACT_FROM, 2);
  const on = await opened('small-town'), off = await opened('small-town', { areas: false });
  const a = on.viewCost(), b = off.viewCost();
  assert.ok(a.calls < b.calls, `${a.calls} < ${b.calls}`);
  const st = on.areasState();
  assert.equal(st.on, true);
  assert.ok(st.squares > 0 && st.meshes > 0 && st.pieces > st.meshes, JSON.stringify(st));
  assert.equal(off.areasState().meshes, 0);
  // Turned off at run time: every joined piece is drawn on its own again
  on.setAreas(false);
  assert.equal(on.areasState().meshes, 0);
  assert.ok(on.viewCost().calls >= b.calls - 2);
  on.setAreas(true);
  assert.ok(on.areasState().meshes > 0);
});

test('an edit to a still part takes it out of its area and puts it back', async () => {
  const e = await opened('small-town');
  const before = e.areasState().pieces;
  const s = e.serialize();
  const house = s.parts.find(p => /^house-basic@/.test(p.part));
  assert.ok(house);
  assert.equal(e.remove({ kind: 'part', id: house.id }), true);
  e.step(1);
  assert.ok(e.areasState().pieces < before);
  await e.undo();
  e.step(1);
  assert.equal(e.areasState().pieces, before);
});

test('small low parts and people cast no shadow, unless asked', async () => {
  const a = (await opened('small-town')).viewCost().shadow;
  const b = (await opened('small-town', { smallShadows: true, peopleShadows: true })).viewCost().shadow;
  assert.ok(a.copies < b.copies, `${a.copies} < ${b.copies}`);
  const c = (await opened('small-town', { peopleShadows: true })).viewCost().shadow;
  assert.ok(a.copies < c.copies, `people: ${a.copies} < ${c.copies}`);
});

test('the speed numbers and the quality steps', async () => {
  const e = await opened('small-town');
  const p = e.perfStats();
  for (const k of ['fps', 'frameMs', 'calls', 'triangles', 'geometries', 'textures', 'heapMB', 'parts', 'movers', 'areas', 'quality', 'shadows', 'shadowMap', 'sharp']) assert.ok(k in p, k);
  assert.ok(p.parts > 0 && p.movers > 0);
  assert.equal(p.quality, 0);
  const seen = [];
  e.bus.on('quality', q => seen.push(q));
  assert.equal(e.setQuality(1), 1);
  assert.equal(e.setQuality(5), 2);
  assert.equal(e.perfStats().shadows, false);
  assert.equal(e.setQuality(-1), 0);
  assert.equal(e.perfStats().shadows, true);
  assert.deepEqual(seen, [1, 2, 0]);
  assert.equal(e.quality, 0);
  // Light mode and quality step 1 both mean the smaller shadow map
  e.setQuality(1); e.setLight(false);
  assert.equal(e.perfStats().shadowMap, 1024);
  e.setQuality(0); e.setLight(false);
  assert.equal(e.perfStats().shadowMap, 2048);
});

test('an example opens from its bundle with one read, and a part that does not match is read from its file', async () => {
  const name = 'small-town';
  const bundle = JSON.parse(read(`bundles/${name}.parts.json`));
  assert.equal(bundle.bundle, 1);
  const count = async (b, tamper) => {
    const e = makeEngine();
    const reads = [];
    const f0 = globalThis.fetch;
    globalThis.fetch = (u, ...r) => { reads.push(String(u)); return f0(u, ...r); };
    try {
      if (b) {
        const copy = { ...b, parts: { ...b.parts } };
        if (tamper) copy.parts[tamper] += '\n// changed';
        assert.ok(e.useBundle(copy) >= BUNDLE_FROM);
      }
      const r = await e.loadScene(readExample(name));
      assert.equal(r.skipped || 0, 0);
      return { reads: reads.filter(u => /\/part\.js$/.test(u)).length, parts: e.serialize().parts.length };
    } finally { globalThis.fetch = f0; }
  };
  const plain = await count(null), fast = await count(bundle);
  assert.ok(plain.reads >= BUNDLE_FROM);
  assert.equal(fast.reads, 0);
  assert.equal(fast.parts, plain.parts);
  const one = Object.keys(bundle.parts)[0];
  const bad = await count(bundle, one);
  assert.equal(bad.reads, 1);
  // Not a bundle, or a part of the page's own, is left out
  const e = makeEngine();
  assert.equal(e.useBundle({ parts: {} }), 0);
  assert.equal(e.useBundle({ bundle: 1, parts: { 'my-hut@1': 'x', 'NOT A REF': 'y' } }), 0);
});

test('the bundles hold exactly the released parts each big example uses, and are up to date', () => {
  const mans = JSON.parse(read('parts/manifests.json')).parts;
  const want = bundles();
  const files = readdirSync(resolve(root, 'bundles')).filter(f => f.endsWith('.parts.json')).sort();
  assert.deepEqual(files, Object.keys(want).sort());
  assert.ok(files.includes('theme-city.parts.json'));
  for (const f of files) {
    const b = JSON.parse(read(`bundles/${f}`));
    assert.ok(Object.keys(b.parts).length >= BUNDLE_FROM);
    const scene = readExample(b.scene);
    const used = new Set([...scene.parts, ...scene.movers].map(p => p.part));
    for (const [ref, src] of Object.entries(b.parts)) {
      assert.ok(used.has(ref), `${f}: ${ref}`);
      assert.equal(createHash('sha256').update(src).digest('hex'), mans[ref].sha256, `${f}: ${ref}`);
    }
  }
  execFileSync(process.execPath, [resolve(root, 'tools/bundle-parts.mjs'), '--check'], { cwd: root });
});

test('the water distance kept in tiles reads the same as a full grid', () => {
  const w = 300, d = 200, water = [];
  for (let z = 40; z < 60; z++) for (let x = 100; x < 130; x++) water.push([x, z]);
  for (let z = 150; z < 152; z++) for (let x = 10; x < 14; x++) water.push([x, z]);
  const f = waterField({ water }, w, d);
  // Far from water: 3 cells (the cap); in a pond's middle: below 0; at its edge: about 0
  assert.equal(f(250, 150), 3);
  assert.ok(f(115, 50) < -2);
  assert.ok(Math.abs(f(100, 50)) < 0.05);
  assert.ok(f(98.5, 50) > 1.4 && f(98.5, 50) < 1.6);
  assert.ok(f(12, 151) < 0 && f(12, 155) > 2);
  // Across a tile edge (every 32 cells) the field stays smooth
  for (let x = 95; x < 135; x += 0.25) assert.ok(Math.abs(f(x, 39.5) - f(x + 0.25, 39.5)) < 0.3, String(x));
});

test('a big ground keeps its colors in bytes and reads them back from 0 to 1', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.53', seed: 3, ground: { width: 500, depth: 420, roads: [{ from: [10, 20], to: [490, 20], width: 2 }] }, parts: [], movers: [] });
  const g = e.ground;
  const grass = g.cellColor(200, 200), road = g.cellColor(100, 20);
  for (const v of [...grass, ...road]) assert.ok(v >= 0 && v <= 1);
  assert.ok(grass[1] > grass[0] && grass[1] > grass[2], 'grass is green');
  assert.ok(Math.abs(road[0] - road[1]) < 0.06, 'road is gray');
  // Two neighbours differ a little (the jitter is still there)
  const a = g.cellColor(300, 300), b = g.cellColor(301, 300);
  assert.notDeepEqual(a, b);
  // A season change blends and ends in bytes too
  e.setSeason('winter');
  for (let i = 0; i < 120; i++) e.step(1);
  for (const v of g.cellColor(200, 200)) assert.ok(v >= 0 && v <= 1);
});

test('the page has the speed box and its words in both languages', () => {
  const html = read('index.html');
  assert.match(html, /id="perf"/);
  assert.match(html, /id="perfbox"/);
  const app = read('app/app.js');
  assert.match(app, /engine\.perfStats\(\)/);
  assert.match(app, /engine\.useBundle\(/);
  assert.match(app, /bundles\//);
  for (const lang of ['en', 'ko']) {
    const t = createI18n(lang).t;
    for (const k of ['perf', 'perf.fps', 'perf.calls', 'perf.tris', 'perf.memory', 'perf.geo', 'perf.parts', 'perf.quality', 'perf.q0', 'perf.q1', 'perf.q2', 'toast.quality1', 'toast.quality2']) assert.notEqual(t(k), k, `${lang} ${k}`);
  }
});
