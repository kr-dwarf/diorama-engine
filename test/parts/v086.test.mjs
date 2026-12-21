// 0.86: bigger themes. The five smallest themes get nine parts each, made from the templates and passing the part
// check with no warnings; seven themes get a set of their own; a 64 x 48 theme city joins every theme in one scene.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const imp = p => import(pathToFileURL(resolve(root, p)).href);
const read = p => readFileSync(resolve(root, p), 'utf8');
const json = p => JSON.parse(read(p));
const THREE = await imp('vendor/three.module.min.js');
const { metaCheck, runtimeCheck } = await imp('engine/validator/validate.js');
const { qualityCheck } = await imp('engine/validator/quality.js');
const { partKind } = await imp('engine/core/sizes.js');
const { createPalette } = await imp('engine/palette/palette.js');
const { makeRng, hashString } = await imp('engine/core/rng.js');
const { normalizeSet } = await imp('engine/core/set.js');
const { costs, VIEWS } = await imp('tools/view-cost.mjs');
const palette = createPalette(THREE);
const makeCtx = k => ({ THREE, palette, mat: palette.mat, rng: makeRng(hashString('t86:' + k)), cell: 1 });

const NEW = {
  airport: ['fuel-truck@1', 'airport-fire-truck@1', 'airport-shuttle@1', 'jet-bridge@1', 'radar-tower@1', 'baggage-carts@1', 'apron-floodlight@1', 'taxiway-sign@1', 'cargo-containers@1'],
  civic: ['post-office@1', 'courthouse@1', 'museum@1', 'community-center@1', 'bandstand@1', 'pergola@1', 'drinking-fountain@1', 'public-toilet@1', 'info-kiosk@1'],
  fantasy: ['tree-house@1', 'crooked-cottage@1', 'glow-mushrooms@1', 'egg-nest@1', 'wishing-well@1', 'spirit-lanterns@1', 'crystal-tree@1', 'owl-perch@1', 'knight@1'],
  military: ['mess-hall@1', 'armory@1', 'helipad@1', 'searchlight@1', 'camo-net@1', 'field-kitchen@1', 'boom-barrier@1', 'radio-mast@1', 'medic@1'],
  world: ['adobe-house@1', 'yurt@1', 'stilt-house@1', 'tea-house@1', 'shrine-gate@1', 'spice-stall@1', 'rickshaw@1', 'camel@1', 'gondola@1'],
};
const SETS = { airport: 'apron-corner', civic: 'town-square', fantasy: 'storybook-glade', military: 'base-gate', landmarks: 'landmark-plaza', world: 'world-market', roads: 'service-area' };
const refOf = x => (typeof x === 'string' ? x : x.ref);

test('each of the five smallest themes gains nine parts, listed in its pack', () => {
  for (const [pack, refs] of Object.entries(NEW)) {
    assert.equal(refs.length, 9);
    const listed = json(`packs/${pack}/pack.json`).parts.map(refOf);
    for (const r of refs) assert.ok(listed.includes(r), `${pack}: ${r}`);
    assert.ok(listed.length >= 29, `${pack} has ${listed.length} parts`);
  }
});

test('every new part passes the check and the quality check with no warnings, and the size chart knows it', async () => {
  for (const ref of Object.values(NEW).flat()) {
    const file = resolve(root, `parts/${ref}/part.js`);
    const mod = await import(pathToFileURL(file).href);
    assert.equal(`${mod.meta.name}@${mod.meta.version}`, ref);
    assert.ok(metaCheck(mod.meta).ok, ref);
    const r = runtimeCheck(THREE, mod, makeCtx);
    assert.ok(r.ok, `${ref}: ${JSON.stringify(r.checks.filter(c => !c.ok))}`);
    assert.deepEqual(qualityCheck(THREE, mod, makeCtx, { src: readFileSync(file, 'utf8') }).warnings, [], ref);
    assert.ok(typeof mod.meta.sizeAs === 'string', `${ref} says what it is`);
    const pk = partKind(mod.meta);
    assert.ok(pk.kind || pk.free, ref);
  }
});

test('the new parts keep to their themes: no lettering is promised, and no flags on the city hall square', () => {
  for (const ref of Object.values(NEW).flat()) {
    const src = read(`parts/${ref}/part.js`);
    const head = src.split('export const meta')[0];
    assert.ok(/No |no |not one real|only coloured|plain/.test(head), `${ref} says what it leaves out`);
  }
  assert.ok(!json('packs/civic/pack.json').parts.map(refOf).some(r => r.startsWith('flag')));
  assert.ok(!read('parts/medic@1/part.js').includes("'#c8463b'"), 'the medic carries no red mark');
});

test('seven themes have a set of their own, made of released parts, and village green stays last', () => {
  const idx = json('sets/index.json').sets;
  assert.equal(idx[idx.length - 1], 'village-green');
  const frozen = json('parts/frozen.json').parts;
  for (const [pack, name] of Object.entries(SETS)) {
    assert.ok(idx.includes(name), name);
    const raw = json(`sets/${name}/set.json`);
    assert.ok(raw.title.en && raw.title.ko && raw.about.en && raw.about.ko, name);
    const s = normalizeSet(raw);
    const inPack = new Set(json(`packs/${pack}/pack.json`).parts.map(refOf));
    assert.ok(s.items.filter(it => inPack.has(it.ref)).length >= 5, `${name} is mostly ${pack} parts`);
    for (const it of s.items) assert.ok(frozen[it.ref], `${name}: ${it.ref} is released`);
  }
});

test('the new sets go down whole in every turn and come off in one undo', async () => {
  for (const name of Object.values(SETS)) {
    const set = normalizeSet(json(`sets/${name}/set.json`));
    const side = Math.max(...set.size) + 8;
    for (const rot of [0, 90, 180, 270]) {
      const e = makeEngine();
      await e.loadScene({ engine: '0.8', seed: 1, ground: { width: side, depth: side }, parts: [], movers: [] });
      const res = await e.placeSet(set, { gx: side / 2, gz: side / 2 }, rot);
      assert.ok(res.ok && !res.missed, `${name} ${rot}`);
      assert.equal(e.serialize().parts.length, set.items.length);
      assert.ok((await e.undo()).ok);
      assert.equal(e.serialize().parts.length, 0);
    }
  }
});

test('theme city: a 64 x 48 example that joins every theme', async () => {
  const s = readScene('theme-city');
  assert.equal(s.ground.width, 64);
  assert.equal(s.ground.depth, 48);
  assert.ok(s.parts.length >= 150 && s.movers.length >= 30);
  const used = new Set([...s.parts, ...s.movers].map(p => p.part));
  for (const [pack, refs] of Object.entries(NEW)) assert.ok(refs.filter(r => used.has(r)).length >= 7, `${pack} parts are in it`);
  for (const r of ['house-basic@3', 'school@3', 'clinic@3', 'fire-station@2', 'hangar@1', 'torch-statue@1', 'gas-station@1']) assert.ok(used.has(r), r);
  assert.ok(s.ground.terrain.water.length > 20, 'a lake for the gondola');
  const e = makeEngine();
  const r = await e.loadScene(s);
  assert.equal(r.skipped, 0);
  for (const p of s.parts) assert.ok(e.scene.getObjectByName(`part:${p.id}`), `${p.id} is placed`);
  assert.equal(e.moverCount + e.peopleCount, s.movers.length);
  e.clock.set(21); e.setSeason('winter'); e.setWeather('snow');
  for (let i = 0; i < 20; i++) e.step(1);
  e.clock.set(9); e.setSeason('summer'); e.setWeather('rain');
  for (let i = 0; i < 20; i++) e.step(1);
});

test('theme city: trimming only leaves out what is out of view or far, never adds', async () => {
  const c = await costs(readScene('theme-city'));
  for (const [v] of VIEWS) {
    assert.ok(c[v].on.triangles <= c[v].off.triangles, v);
    assert.ok(c[v].on.copies <= c[v].off.copies, v);
    if (c[v].on.shadow) assert.ok(c[v].on.shadow.triangles <= c[v].off.shadow.triangles, `${v} shadow`);
  }
  const e = makeEngine();
  await e.loadScene(readScene('theme-city'));
  e.fitCamera();
  const t = e.trimView();
  assert.equal(t.chunks.coarse, 0);
  assert.ok(t.rough <= 12, `${t.rough} small parts drawn rough from the start`);
});

test('the app lists theme city and names the new parts in both languages', () => {
  const app = read('app/app.js'), html = read('index.html'), i18n = read('app/i18n.js');
  assert.ok(app.includes("'theme-city'"));
  assert.ok(html.includes('value="theme-city"'));
  assert.ok(i18n.includes("'example.theme-city': 'Theme city'") && i18n.includes("'example.theme-city': '테마 도시'"));
  for (const ref of Object.values(NEW).flat()) {
    assert.equal(i18n.split(`'part.${ref}'`).length - 1, 2, ref);
    assert.ok(i18n.includes(`'${ref}': '`), `${ref} has a counting word`);
  }
});
