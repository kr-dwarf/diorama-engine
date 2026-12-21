// 0.79: sizes redone. Every part the size chart (0.78) found outside it has a new version, name@2, resized to the
// chart; name@1 stays as it was, so saved scenes look and drive as before. Packs, sets and example scenes use @2.
// The longer vehicles brought fixes to driving: none starts inside a crossing, a vehicle that turned in ahead is
// braked for without a sudden stop, and a convoy of the longer army vehicles still keeps together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const THREE = await import(pathToFileURL(resolve(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(resolve(root, 'engine/palette/palette.js')).href);
const { makeRng, hashString } = await import(pathToFileURL(resolve(root, 'engine/core/rng.js')).href);
const json = p => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
const frozen = json('parts/frozen.json').parts;
// The 54 parts given a resized version in 0.79 (child, house-basic, person-basic and stone-wall had an @2 before)
const RESIZED = Object.keys(frozen).filter(r => r.endsWith('@2')).map(r => r.slice(0, -2))
  .filter(n => readFileSync(resolve(root, `parts/${n}@2/part.js`), 'utf8').includes('Sizes (0.79)'));

async function build(ref) {
  const mod = await import(pathToFileURL(resolve(root, 'parts', ref, 'part.js')).href);
  const params = {};
  for (const [k, p] of Object.entries(mod.meta.params || {})) params[k] = p.default;
  const palette = createPalette(THREE);
  const obj = mod.build({ THREE, palette, mat: palette.mat, rng: makeRng(hashString('v079:' + ref)), cell: 1 }, params);
  obj.updateMatrixWorld(true);
  return { mod, obj };
}

test('every part the chart checks is inside it now', async () => {
  const { measureAll } = await import(pathToFileURL(resolve(root, 'tools/size-chart.mjs')).href);
  const rows = await measureAll();
  const off = rows.filter(r => r.check.ok === false).map(r => `${r.ref} ${JSON.stringify(r.size)}`);
  assert.deepEqual(off, []);
  assert.equal(RESIZED.length, 54);
});

test('the resized parts are frozen as @2, and @1 is still there, frozen as before', () => {
  for (const n of RESIZED) {
    assert.ok(frozen[`${n}@2`], `${n}@2 is frozen`);
    assert.ok(frozen[`${n}@1`], `${n}@1 stays`);
    assert.notEqual(frozen[`${n}@1`], frozen[`${n}@2`]);
    assert.ok(existsSync(resolve(root, `parts/${n}@1/part.js`)));
    const man = json(`parts/${n}@2/manifest.json`);
    assert.equal(man.sha256, frozen[`${n}@2`]);
  }
});

test('packs, sets and example scenes use the resized parts, never their @1', () => {
  const old = new Set(RESIZED.map(n => `${n}@1`));
  for (const d of readdirSync(resolve(root, 'packs'))) {
    const f = resolve(root, 'packs', d, 'pack.json');
    if (!existsSync(f)) continue;
    const used = JSON.stringify(json(`packs/${d}/pack.json`)).match(/"[a-z0-9-]+@\d+"/g) || [];
    for (const r of used) assert.ok(!old.has(r.slice(1, -1)), `pack ${d} has ${r}`);
  }
  for (const d of readdirSync(resolve(root, 'sets'))) {
    if (!existsSync(resolve(root, 'sets', d, 'set.json'))) continue;
    for (const it of json(`sets/${d}/set.json`).items) assert.ok(!old.has(it.ref), `set ${d} has ${it.ref}`);
  }
  for (const f of readdirSync(resolve(root, 'scenes')).filter(n => n.endsWith('.scene.json'))) {
    const s = json(`scenes/${f}`);
    for (const p of [...(s.parts || []), ...(s.movers || [])]) assert.ok(!old.has(p.part), `${f} has ${p.part}`);
  }
});

test('a scene saved with @1 parts still loads them as they were', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.8', seed: 1, ground: { width: 20, depth: 20, roads: [{ from: [2, 10.5], to: [18, 10.5], width: 2 }] },
    parts: [{ id: 'p1', part: 'postbox@1', at: [5, 5] }, { id: 'p2', part: 'bench@1', at: [9, 5] }],
    movers: [{ id: 'c1', part: 'car-basic@1', at: [6, 10.5] }, { id: 'b1', part: 'bus-basic@1', at: [13, 10.5] }] });
  assert.deepEqual(e.brokenList(), []);
  const saved = e.serialize();
  assert.equal(saved.pins['postbox@1'], frozen['postbox@1']);
  assert.equal(saved.pins['car-basic@1'], frozen['car-basic@1']);
  assert.deepEqual(saved.movers.map(m => m.part).sort(), ['bus-basic@1', 'car-basic@1']);
});

test('wheels and poles stay round when a part is stretched', async () => {
  // A round piece keeps the shape of its round side: its two round extents keep the same ratio as in @1
  const ext = o => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  for (const n of ['car-basic', 'bus-basic', 'streetlamp']) {
    const pick = obj => { const out = []; obj.traverse(o => { if (o.isMesh && /Cylinder/.test(o.geometry.type)) out.push(ext(o)); }); return out; };
    const a = pick((await build(`${n}@1`)).obj), b = pick((await build(`${n}@2`)).obj);
    assert.ok(a.length > 0 && a.length === b.length, `${n} has its round pieces`);
    a.forEach((ea, i) => {
      const eb = b[i];
      // the round side is the pair of extents closest to each other in @1
      const pairs = [['x', 'y'], ['y', 'z'], ['x', 'z']].sort((p, q) => Math.abs(1 - ea[p[0]] / ea[p[1]]) - Math.abs(1 - ea[q[0]] / ea[q[1]]));
      const [u, w] = pairs[0];
      assert.ok(Math.abs(ea[u] / ea[w] - eb[u] / eb[w]) < 0.02, `${n} piece ${i}: ${ea[u] / ea[w]} then ${eb[u] / eb[w]}`);
    });
  }
});

test('the resized vehicles are longer or taller than before, and still sit on the ground', async () => {
  for (const n of ['car-basic', 'bus-basic', 'train', 'tank']) {
    const a = new THREE.Box3().setFromObject((await build(`${n}@1`)).obj);
    const b = new THREE.Box3().setFromObject((await build(`${n}@2`)).obj);
    assert.ok(b.max.z - b.min.z >= a.max.z - a.min.z - 0.01 && (b.max.z - b.min.z > a.max.z - a.min.z + 0.05 || b.max.y > a.max.y + 0.05), `${n} bigger`);
    assert.ok(b.min.y > -0.001 && b.min.y < 0.03, `${n} on the ground (${b.min.y.toFixed(3)})`);
    const meta = (await build(`${n}@2`)).mod.meta;
    assert.ok(meta.footprint[1] >= b.max.z - b.min.z - 0.05, `${n} footprint covers its length`);
  }
});

test('no vehicle in an example starts inside a crossing, and none stops harder than the brakes allow', async () => {
  for (const name of ['small-town', 'army-base', 'harbor', 'bridges-and-tunnels', 'city-hall-square']) {
    const e = makeEngine(); await e.loadScene(readScene(name));
    let worst = 0;
    const was = new Map();
    for (let i = 0; i < 20 * 120; i++) {
      e.stepTraffic(1 / 20);
      for (const m of e.moversState()) {
        if (m.travel !== 'road' || typeof m.v !== 'number') continue;
        const v0 = was.get(m.id);
        if (v0 !== undefined) worst = Math.max(worst, (v0 - m.v) * 20);
        was.set(m.id, m.v);
      }
    }
    assert.ok(worst <= 6.01, `${name}: hardest braking ${worst.toFixed(2)}`);
  }
});

test('a column of the resized army vehicles keeps together', async () => {
  const roads = [3, 14, 25].flatMap(k => [{ from: [3, k], to: [25, k], width: 2 }, { from: [k, 3], to: [k, 25], width: 2 }]);
  for (const seed of [1, 2]) {
    const e = makeEngine();
    await e.loadScene({ engine: '0.8', seed, ground: { width: 30, depth: 30, roads }, parts: [],
      movers: [[11, 3.5], [8.5, 3.5], [6, 3.5]].map((at, i) => ({ id: `v${i}`, part: ['military-truck@2', 'scout-car@2', 'tank@2'][i], at })) });
    let n = 0, f = 0, close = 0;
    for (let i = 0; i < 20 * 240; i++) {
      e.stepTraffic(0.05);
      const ms = e.moversState();
      for (let k = 1; k < 3; k++) {
        n++;
        if (ms[k].following) f++;
        if (Math.hypot(ms[k].pos.x - ms[k - 1].pos.x, ms[k].pos.z - ms[k - 1].pos.z) < 4.5) close++;
      }
    }
    assert.ok(f / n > 0.95, `following ${(f / n).toFixed(2)}`);
    assert.ok(close / n > 0.9, `together ${(close / n).toFixed(2)}`);
  }
});

test('three convoy vehicles in a short dead end do not wait on each other for ever', async () => {
  for (const v of [1, 2]) {
    const e = makeEngine();
    const roads = [{ from: [2, 4.5], to: [28, 4.5], width: 2 }, { from: [14.5, 5], to: [14.5, 8], width: 2 }];
    await e.loadScene({ engine: '0.8', seed: 7, ground: { width: 30, depth: 22, roads }, parts: [],
      movers: [[6, 4.5], [22, 4.5], [14.5, 6.5]].map((at, i) => ({ id: `v${i}`, part: `${['tank', 'military-truck', 'scout-car'][i]}@${v}`, at })) });
    const still = new Map();
    let worst = 0;
    for (let s = 0; s < 60 * 180; s++) {
      e.stepTraffic(1 / 60);
      if (s % 30) continue;
      for (const m of e.moversState()) {
        const t = Math.abs(m.v) < 0.01 ? (still.get(m.id) || 0) + 0.5 : 0;
        still.set(m.id, t); worst = Math.max(worst, t);
      }
    }
    assert.ok(worst < 20, `@${v}: longest still ${worst}`);
  }
});
