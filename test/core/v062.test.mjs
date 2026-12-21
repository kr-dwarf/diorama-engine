// 0.62: full check. Long road vehicles no longer stand still for good on a short dead end, every released part's
// manifest also sits in one file (parts/manifests.json), more packs and bigger packs fit, and a scene saved
// before 0.59 gets its road gaps joined when it loads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const { loadPart } = await import(pathToFileURL(resolve(root, 'engine/validator/validate.js')).href);
const { PACK_LIMITS } = await import(pathToFileURL(resolve(root, 'engine/core/pack.js')).href);
const { normalizeScene } = await import(pathToFileURL(resolve(root, 'engine/core/scene.js')).href);

async function longestStill(roads, at, parts, seconds = 180) {
  const e = makeEngine();
  const movers = at.map((a, i) => ({ id: 'v-' + i, part: parts[i % parts.length], at: a }));
  await e.loadScene({ engine: '0.53', seed: 7, ground: { width: 30, depth: 22, roads }, parts: [], movers });
  const still = new Map();
  let worst = 0;
  for (let s = 0; s < 60 * seconds; s++) {
    e.stepTraffic(1 / 60);
    if (s % 30) continue;
    for (const m of e.moversState()) {
      const v = Math.abs(m.v) < 0.01 ? (still.get(m.id) || 0) + 0.5 : 0;
      still.set(m.id, v); worst = Math.max(worst, v);
    }
  }
  return worst;
}

test('two buses on a 2-cell road and a tank, truck and scout car on a 3-cell spur keep moving', async () => {
  assert.ok(await longestStill([{ from: [5, 10.5], to: [7, 10.5], width: 2 }], [[5.5, 10.5], [6.5, 10.5]], ['bus-basic@1']) < 20);
  assert.ok(await longestStill([{ from: [2, 4.5], to: [28, 4.5], width: 2 }, { from: [14.5, 5], to: [14.5, 8], width: 2 }],
    [[6, 4.5], [22, 4.5], [14.5, 6.5]], ['tank@1', 'military-truck@1', 'scout-car@1']) < 20);
});

test('parts/manifests.json holds exactly the manifest of every released part', () => {
  const all = JSON.parse(readFileSync(resolve(root, 'parts/manifests.json'), 'utf8'));
  assert.equal(all.manifest, 1);
  const refs = readdirSync(resolve(root, 'parts')).filter(n => n.includes('@') && !n.startsWith('test-')).sort();
  assert.deepEqual(Object.keys(all.parts).sort(), refs);
  for (const ref of refs) assert.deepEqual(all.parts[ref], JSON.parse(readFileSync(resolve(root, `parts/${ref}/manifest.json`), 'utf8')), ref);
});

test('a part is checked against the combined file when its own manifest.json is not served', async () => {
  const THREE = await import('three');
  const makeCtx = () => ({ THREE, palette: null, mat: () => new THREE.MeshStandardMaterial(), rng: Math.random, cell: 1 });
  const real = globalThis.fetch;
  const asked = [];
  try {
    // like the preview: manifests.json is there, the per-part manifest.json files are not
    globalThis.fetch = async u => {
      asked.push(String(u));
      if (String(u).endsWith('/manifests.json')) return real(u);
      if (String(u).endsWith('manifest.json')) return { ok: true, status: 200, headers: { get: () => 'text/html' }, text: async () => '<!doctype html><p>not here</p>' };
      return real(u);
    };
    const url = pathToFileURL(resolve(root, 'parts/bench@1/part.js')).href;
    const r = await loadPart(THREE, 'bench@1', url, makeCtx);
    assert.ok(r.ok);
    const m = r.report.checks.find(c => c.id === 'manifest');
    assert.ok(m && m.ok, 'the manifest from the combined file was used');
    const r2 = await loadPart(THREE, 'fairy-ring@1', pathToFileURL(resolve(root, 'parts/fairy-ring@1/part.js')).href, makeCtx);
    assert.ok(r2.ok && r2.report.checks.find(c => c.id === 'manifest').ok);
    assert.equal(asked.filter(u => u.endsWith('/manifests.json')).length, 1, 'the combined file is read once');
    assert.ok(!asked.some(u => u.endsWith('/manifest.json')), 'no per-part manifest was asked for');
  } finally { globalThis.fetch = real; }
});

test('more packs, and bigger ones, fit', () => {
  assert.ok(PACK_LIMITS.packs >= 32);
  assert.ok(PACK_LIMITS.parts >= 96);
  const n = readdirSync(resolve(root, 'packs')).length;
  assert.ok(n < PACK_LIMITS.packs, `${n} packs leave room`);
});

test('an old scene with a road gap loads with the gap joined; the example scenes load exactly as saved', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.53', seed: 3, ground: { width: 30, depth: 20, roads: [{ from: [2, 10], to: [12, 10], width: 2 }, { from: [13, 10], to: [25, 10], width: 2 }] },
    parts: [], movers: [{ id: 'car', part: 'car-basic@1', at: [4, 10] }] });
  assert.deepEqual(e.serialize().ground.roads.map(r => [r.from, r.to]), [[[2, 10], [13, 10]], [[13, 10], [25, 10]]]);
  let far = 0;
  for (let s = 0; s < 60 * 60; s++) { e.stepTraffic(1 / 60); if (!(s % 30)) far = Math.max(far, e.moversState()[0].pos.x); }
  assert.ok(far > 16, `the car drives across the old gap (got to x ${far.toFixed(1)})`);
  for (const f of readdirSync(resolve(root, 'scenes'))) {
    const name = f.replace('.scene.json', '');
    const sc = readScene(name);
    const x = makeEngine(); await x.loadScene(sc);
    assert.deepEqual(x.serialize().ground.roads, normalizeScene(sc).ground.roads, name);
  }
});
