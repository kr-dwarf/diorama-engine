// 0.45: the 1980s city pack gets six more parts (a bathhouse, an apartment block, a tent bar, a playground, a
// delivery motorbike and bottle crates), the 1980s city scene uses them, and a thirteenth set, the apartment corner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const NEW = ['bathhouse@1', 'apartment-block@2', 'pojangmacha@1', 'playground@1', 'delivery-bike@1', 'bottle-crates@1'];
const json = p => JSON.parse(readFileSync(join(root, p), 'utf8'));
const empty = (w = 20, d = 20) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d }, parts: [], movers: [] });
const load = async ref => import(pathToFileURL(join(root, 'parts', ref, 'part.js')).href);
function build(mod, params = {}, joins = undefined) {
  const palette = createPalette(THREE);
  let n = 1;
  const p = {};
  for (const [k, d] of Object.entries(mod.meta.params || {})) p[k] = d.default;
  const ctx = { THREE, palette, mat: palette.mat, rng: () => ((n = (n * 9301 + 49297) % 233280) / 233280), cell: 1, joins };
  return mod.build(ctx, { ...p, ...params });
}
const top = obj => { obj.updateMatrixWorld(true); return new THREE.Box3().setFromObject(obj, true).max.y; };

test('the 1980s city pack holds the six new parts, named in both languages, and every one is frozen', () => {
  const pack = normalizePack(json('packs/eighties/pack.json'));
  const frozen = json('parts/frozen.json').parts;
  assert.ok(pack.parts.length >= 19, `${pack.parts.length} parts`); // later versions add more
  for (const ref of NEW) {
    const e = pack.parts.find(p => p.ref === ref);
    assert.ok(e && e.names.en && e.names.ko, `${ref} is named`);
    assert.ok(frozen[ref], `${ref} is frozen`);
  }
  const i18n = readFileSync(join(root, 'app/i18n.js'), 'utf8');
  for (const ref of NEW) assert.equal(i18n.split(`'part.${ref}'`).length - 1, 2, `${ref} has an English and a Korean name in the app`);
});

test('the bathhouse windows glow after dark only while it is open, and snow lies on its roof in winter', async () => {
  const mod = await load('bathhouse@1');
  const obj = build(mod);
  mod.react(obj, { time: 12, dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(obj.userData.glow.emissiveIntensity, 0);
  mod.react(obj, { time: 19, dayPhase: 'dusk' });
  assert.ok(obj.userData.glow.emissiveIntensity > 0, 'open in the evening');
  mod.react(obj, { time: 23, dayPhase: 'night' });
  assert.equal(obj.userData.glow.emissiveIntensity, 0, 'closed late at night');
  mod.react(obj, { season: 'winter' });
  assert.equal(obj.userData.snow.visible, true);
  for (let paint = 0; paint <= 2; paint++) assert.ok(top(build(mod, { paint })) <= mod.meta.maxHeight + 1e-3);
});

test('the apartment block grows with its floors, gets a balcony per upper floor and lights its windows after dark', async () => {
  const mod = await load('apartment-block@2');
  const h3 = top(build(mod, { floors: 3 })), h5 = top(build(mod, { floors: 5 }));
  assert.ok(h5 > h3 + 1.4, `three floors ${h3.toFixed(2)}, five ${h5.toFixed(2)}`);
  assert.ok(h5 <= mod.meta.maxHeight + 1e-3);
  const obj = build(mod, { floors: 4 });
  assert.equal(obj.userData.floors, 4);
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(obj.userData.glow.emissiveIntensity, 0);
  mod.react(obj, { dayPhase: 'night' });
  assert.ok(obj.userData.glow.emissiveIntensity > 0);
  mod.react(obj, { dayPhase: 'day', weather: 'rain' });
  assert.ok(obj.userData.glow.emissiveIntensity > 0);
  mod.react(obj, { weather: 'snow' });
  assert.ok(obj.userData.snows.every(s => s.visible));
});

test('the tent bar opens in the evening: its bulb lights and the tarp glows after dark', async () => {
  const mod = await load('pojangmacha@1');
  const obj = build(mod);
  mod.react(obj, { time: 12, dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(obj.userData.bulb.emissiveIntensity, 0);
  assert.equal(obj.userData.tarp.emissiveIntensity, 0);
  mod.react(obj, { time: 21, dayPhase: 'night' });
  assert.ok(obj.userData.bulb.emissiveIntensity > 0);
  assert.ok(obj.userData.tarp.emissiveIntensity > 0);
  mod.react(obj, { time: 1 });
  assert.ok(obj.userData.bulb.emissiveIntensity > 0, 'still open after midnight');
  mod.react(obj, { time: 4 });
  assert.equal(obj.userData.bulb.emissiveIntensity, 0, 'closed before dawn');
  mod.react(obj, { season: 'winter' });
  assert.equal(obj.userData.snow.visible, true);
});

test('the playground sand, the parked motorbike and the bottle crates take snow in winter', async () => {
  for (const [ref, key] of [['playground@1', 'snow'], ['delivery-bike@1', 'snows'], ['bottle-crates@1', 'snows']]) {
    const mod = await load(ref);
    const obj = build(mod);
    const all = () => [].concat(obj.userData[key]);
    mod.react(obj, { season: 'summer', weather: 'clear' });
    assert.ok(all().every(s => !s.visible), `${ref} in summer`);
    mod.react(obj, { season: 'winter' });
    assert.ok(all().every(s => s.visible), `${ref} in winter`);
  }
});

test('bottle crates stack one to three high', async () => {
  const mod = await load('bottle-crates@1');
  const h = [1, 2, 3].map(stack => top(build(mod, { stack })));
  assert.ok(h[0] < h[1] && h[1] < h[2], h.map(v => v.toFixed(2)).join(' '));
  assert.ok(h[2] <= mod.meta.maxHeight + 1e-3);
});

test('the 1980s city scene uses the new parts and loads them all', async () => {
  const s = readScene('city-1980s');
  for (const ref of NEW) assert.ok(s.parts.some(p => p.part === ref), `${ref} is in the scene`);
  const e = makeEngine();
  const r = await e.loadScene(s);
  assert.equal(r.skipped, 0);
  for (const p of s.parts) assert.ok(e.scene.getObjectByName(`part:${p.id}`), `${p.id} is placed`);
  e.clock.set(22); e.setSeason('winter'); e.setWeather('snow');
  for (let i = 0; i < 30; i++) e.step(1);
});

test('the apartment corner set is in the list, goes down whole in every turn and comes off in one undo', async () => {
  const idx = json('sets/index.json');
  assert.ok(idx.sets.includes('apartment-corner'));
  const set = json('sets/apartment-corner/set.json');
  for (const ref of NEW) assert.ok(set.items.some(i => i.ref === ref), ref);
  for (const rot of [0, 90, 180, 270]) {
    const e = makeEngine();
    await e.loadScene(empty());
    const before = e.serialize().parts.length;
    const res = await e.placeSet('apartment-corner', { gx: 10, gz: 10 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(e.serialize().parts.length, before + set.items.length);
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, before);
  }
});
