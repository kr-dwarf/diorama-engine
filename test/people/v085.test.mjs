// 0.85: inside the buildings. An 'inside' signal lifts the roofs of buildings that have rooms; meta.rooms says where
// the people in them show; six buildings come back with rooms; every part is either measured by the size chart or
// left out of it on purpose; the house template and the AI brief show how to make a building with an inside.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const read = p => readFileSync(resolve(root, p), 'utf8');
const THREE = await imp('vendor/three.module.min.js');
const { SIGNALS, metaCheck, runtimeCheck, manifestFromMeta } = await imp('engine/validator/validate.js');
const { qualityCheck } = await imp('engine/validator/quality.js');
const { PROBE } = await imp('engine/core/merge.js');
const { partKind, FREE, SIZE_AS } = await imp('engine/core/sizes.js');
const { createPalette } = await imp('engine/palette/palette.js');
const { makeRng, hashString } = await imp('engine/core/rng.js');
const { createI18n } = await imp('app/i18n.js');
const palette = createPalette(THREE);
const makeCtx = k => ({ THREE, palette, mat: palette.mat, rng: makeRng(hashString('t85:' + k)), cell: 1 });

const NEW = { 'house-basic@3': 'house-basic@2', 'shop-basic@2': 'shop-basic@1', 'school@3': 'school@2', 'city-hall@3': 'city-hall@2', 'fire-station@2': 'fire-station@1', 'clinic@3': 'clinic@2' };
const shownMeshes = obj => { let n = 0; obj.traverse(o => { if (o.isMesh) { let v = true; for (let p = o; p; p = p.parent) if (!p.visible) v = false; if (v) n++; } }); return n; };
const highest = obj => { let top = 0; obj.updateMatrixWorld(true); obj.traverse(o => { if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (!p.visible) return; top = Math.max(top, new THREE.Box3().setFromObject(o, true).max.y); }); return top; };

test('the inside signal: known to the validator and tried by the merger', () => {
  assert.ok(SIGNALS.includes('inside'));
  assert.deepEqual(PROBE.inside, [false, true]);
});

test('meta.rooms: spots inside the cells with a pose, on a static part; kept in the manifest', () => {
  const base = { name: 'x', version: 1, footprint: [2, 1], maxHeight: 2 };
  assert.ok(metaCheck({ ...base, rooms: [{ x: 0.5, y: 0.1, z: 0.2, pose: 'sit', face: 1 }] }).ok);
  for (const bad of [[], [{ x: 1.5, y: 0, z: 0, pose: 'sit' }], [{ x: 0, y: 0, z: 0, pose: 'lie' }], [{ x: 0, y: -1, z: 0, pose: 'stand' }], Array(25).fill({ x: 0, y: 0, z: 0, pose: 'stand' })]) {
    assert.ok(!metaCheck({ ...base, rooms: bad }).ok, JSON.stringify(bad).slice(0, 60));
  }
  assert.ok(!metaCheck({ ...base, kind: 'mover', speed: 1, rooms: [{ x: 0, y: 0, z: 0, pose: 'stand' }] }).ok, 'not on a mover');
  const rooms = [{ x: 0, y: 0.1, z: 0, pose: 'stand' }];
  assert.deepEqual(manifestFromMeta({ ...base, rooms }, 'h').rooms, rooms);
  assert.equal(manifestFromMeta(base, 'h').rooms, undefined, 'parts without rooms keep their manifests');
});

for (const [ref, old] of Object.entries(NEW)) {
  test(`${ref}: rooms inside, the roof lifts with inside on, and it passes with no warnings`, async () => {
    const file = resolve(root, 'parts', ref, 'part.js');
    const mod = await import(pathToFileURL(file).href);
    const was = await import(pathToFileURL(resolve(root, 'parts', old, 'part.js')).href);
    assert.deepEqual(mod.meta.footprint, was.meta.footprint, 'the same cells as the version before');
    assert.deepEqual(Object.keys(mod.meta.params || {}).sort(), Object.keys(was.meta.params || {}).sort(), 'the same settings');
    assert.deepEqual(mod.meta.does, was.meta.does);
    assert.ok(mod.meta.listens.includes('inside') && mod.meta.rooms.length >= 3);
    assert.ok(metaCheck(mod.meta).ok);
    const r = runtimeCheck(THREE, mod, makeCtx);
    assert.ok(r.ok, JSON.stringify(r.checks.filter(c => !c.ok)));
    assert.deepEqual(qualityCheck(THREE, mod, makeCtx, { src: readFileSync(file, 'utf8') }).warnings, []);
    const obj = mod.build(makeCtx('a'), Object.fromEntries(Object.entries(mod.meta.params || {}).map(([k, p]) => [k, p.max])));
    mod.react(obj, { dayPhase: 'day', season: 'winter', weather: 'snow', time: 12, inside: false });
    const closed = shownMeshes(obj), tall = highest(obj);
    mod.react(obj, { inside: true });
    assert.ok(shownMeshes(obj) < closed, 'pieces hidden');
    assert.ok(highest(obj) < tall - 0.05, 'the top comes off');
    // Every room spot is under what is left, so people show inside
    for (const s of mod.meta.rooms) assert.ok(s.y < 0.3, `${ref} spot on the ground floor`);
    mod.react(obj, { inside: false });
    assert.equal(shownMeshes(obj), closed, 'all back, snow too');
  });
}

test('people at home show at the room spots while the insides are shown, and only then', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.53', seed: 3, ground: { width: 20, depth: 20 }, parts: [], movers: [] });
  assert.ok((await e.place('house-basic@3', { gx: 4, gz: 4 })).ok);
  for (let i = 0; i < 5; i++) assert.ok((await e.place('person-basic@2', { gx: 8.5 + i, gz: 10.5 })).ok);
  e.clock.setDay(2); e.clock.set(21.9); e.clock.setSpeed(60); e.clock.play(true);
  for (let s = 0; s < 3000 && !e.peopleState().every(p => p.state === 'inside'); s++) e.step(1);
  assert.ok(e.peopleState().every(p => p.state === 'inside'), 'everyone went in');
  const holders = [];
  e.scene.traverse(o => { if (o.userData && o.userData.legs) holders.push(o.parent); });
  assert.equal(holders.length, 5);
  assert.ok(holders.every(h => !h.visible), 'out of sight with the roof on');
  const before = JSON.stringify(e.peopleState());
  assert.equal(e.setInside(true), true);
  assert.equal(e.inside, true);
  e.step(1);
  const shown = holders.filter(h => h.visible);
  assert.equal(shown.length, 4, 'four spots, four people seen; the fifth stays out of sight');
  // House at cells 3-4: its middle is the world's (-6, -6) on a 20 × 20 ground; spots stay inside the house
  for (const h of shown) assert.ok(Math.abs(h.position.x + 6) < 0.9 && Math.abs(h.position.z + 6) < 0.8 && h.position.y > 0.05, `${h.position.x}, ${h.position.z}`);
  const spots = new Set(shown.map(h => `${h.position.x.toFixed(2)},${h.position.z.toFixed(2)}`));
  assert.equal(spots.size, 4, 'each at their own spot');
  e.setInside(false);
  e.step(1);
  assert.ok(holders.every(h => !h.visible), 'out of sight again');
  // Only the picture changed
  const a = JSON.parse(before), b = e.peopleState();
  assert.deepEqual(a.map(p => [p.id, p.state, p.goal && p.goal.place]), b.map(p => [p.id, p.state, p.goal && p.goal.place]));
});

test('the roof lifts in the scene too, also for copies drawn together', async () => {
  const e = makeEngine();
  await e.loadScene({ engine: '0.53', seed: 3, ground: { width: 40, depth: 40 }, parts: [], movers: [] });
  for (let i = 0; i < 6; i++) assert.ok((await e.place('house-basic@3', { gx: 3 + i * 3, gz: 4 }, { floors: 1, roof: 0, chimney: 1 })).ok);
  // Triangles drawn in the roof's red, copies of an InstancedMesh and colors joined into corners included
  const roof = new THREE.Color(palette.colors.roofRed).getHexString();
  const roofTriangles = () => {
    e.drawStats();
    e.scene.updateMatrixWorld(true);
    let n = 0;
    e.scene.traverseVisible(o => {
      if (!o.isMesh) return;
      const g = o.geometry, C = o.material.vertexColors && g.attributes.color;
      const T = (g.index ? g.index.count : g.attributes.position.count) / 3;
      const k = o.isInstancedMesh ? o.count : 1;
      for (let t = 0; t < T; t++) {
        const col = o.material.color.clone();
        if (C) { const i = g.index ? g.index.getX(t * 3) : t * 3; col.multiply(new THREE.Color().setRGB(C.getX(i), C.getY(i), C.getZ(i))); }
        if (col.getHexString() === roof) n += k;
      }
    });
    return n;
  };
  e.step(1);
  const closed = roofTriangles();
  assert.ok(closed > 0, 'roofs drawn');
  e.setInside(true); e.step(1);
  assert.equal(roofTriangles(), 0, 'the roofs are off');
  e.setInside(false); e.step(1);
  assert.equal(roofTriangles(), closed, 'and back on');
});

test('the packs, sets and example scenes use the versions with rooms', () => {
  const files = [...readdirSync(resolve(root, 'packs')).filter(n => !n.endsWith('.json')).map(n => `packs/${n}/pack.json`),
    ...readdirSync(resolve(root, 'sets')).filter(n => !n.endsWith('.json')).map(n => `sets/${n}/set.json`),
    ...readdirSync(resolve(root, 'scenes')).map(n => `scenes/${n}`)];
  for (const f of files) {
    const s = read(f);
    for (const old of [...Object.values(NEW), 'house-basic@1', 'shop-basic@1', 'school@1']) assert.ok(!s.includes(`"${old}"`), `${f} still uses ${old}`);
  }
  const small = JSON.parse(read('scenes/small-town.scene.json'));
  assert.ok(small.parts.some(p => p.part === 'house-basic@3'));
});

test('every part is either measured by the size chart or left out on purpose', async () => {
  const newest = {};
  for (const d of readdirSync(resolve(root, 'parts'))) {
    const m = /^([a-z0-9-]+)@(\d+)$/.exec(d);
    if (m && !m[1].startsWith('test-') && (!newest[m[1]] || +m[2] > newest[m[1]])) newest[m[1]] = +m[2];
  }
  const unknown = [];
  for (const [name, v] of Object.entries(newest)) {
    const mod = await import(pathToFileURL(resolve(root, 'parts', `${name}@${v}`, 'part.js')).href);
    const k = partKind(mod.meta);
    if (!k.kind && !k.free && !mod.meta.joins && !mod.meta.runway) unknown.push(name);
  }
  assert.deepEqual(unknown, []);
  assert.ok(Object.keys(FREE).length > 80 && SIZE_AS.includes('free'));
  assert.ok(metaCheck({ name: 'x', version: 1, footprint: [1, 1], maxHeight: 1, sizeAs: 'free' }).ok);
  assert.deepEqual(partKind({ name: 'my-dragon', sizeAs: 'free' }), { kind: null, free: 'free' });
  assert.ok(read('docs/size-table.md').includes('not checked (landmark)'));
});

test('See inside: a button by the clock, the I key, words in both languages', () => {
  const html = read('index.html'), app = read('app/app.js');
  assert.ok(html.includes('id="inside"') && html.indexOf('id="inside"') < html.indexOf('id="slider"'));
  assert.ok(app.includes('engine.setInside(on)') && app.includes("ev.key === 'i'"));
  for (const lang of ['en', 'ko']) for (const k of ['inside.show', 'inside.hide', 'inside.title']) assert.notEqual(createI18n(lang).t(k), k);
  assert.equal(createI18n('ko').t('inside.show'), '속 보기');
});

test('the house template, the brief, the contract and the guides say how to make an inside', () => {
  const tpl = read('templates/template-house@1/part.js');
  assert.ok(tpl.includes("'inside'") && tpl.includes('rooms:'));
  for (const f of ['docs/ai-brief.md', 'docs/ai-brief.ko.md', 'prompts/part-request.md', 'docs/part-contract.md', 'docs/part-contract.ko.md']) {
    const s = read(f);
    for (const w of ['rooms', 'inside', "'free'"]) assert.ok(s.includes(w), `${f} ${w}`);
  }
  for (const f of ['docs/usage.md', 'docs/usage.ko.md', 'docs/try-it.md', 'docs/try-it.ko.md', 'docs/part-style.md', 'docs/part-style.ko.md']) assert.ok(/0\.85|See inside|속 보기|Insides|건물 속/.test(read(f)), f);
});
