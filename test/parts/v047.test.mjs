// 0.47: the today's town pack gets six more parts (a convenience store, a filling station, a fire station, vending
// machines, a recycling corner and an outdoor gym), the small town scene uses them, and a fifteenth set, the town
// corner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
// fire-station@2 since 0.85, when it got rooms inside
const NEW = ['convenience-store@1', 'gas-station@1', 'fire-station@2', 'vending-machine@2', 'recycling-bins@1', 'outdoor-gym@1'];
const json = p => JSON.parse(readFileSync(join(root, p), 'utf8'));
const empty = (w = 20, d = 20) => ({ engine: '0.8', seed: 1, ground: { width: w, depth: d }, parts: [], movers: [] });
const load = async ref => import(pathToFileURL(join(root, 'parts', ref, 'part.js')).href);
function build(mod, params = {}) {
  const palette = createPalette(THREE);
  let n = 1;
  const p = {};
  for (const [k, d] of Object.entries(mod.meta.params || {})) p[k] = d.default;
  const ctx = { THREE, palette, mat: palette.mat, rng: () => ((n = (n * 9301 + 49297) % 233280) / 233280), cell: 1 };
  return mod.build(ctx, { ...p, ...params });
}
const box = obj => { obj.updateMatrixWorld(true); return new THREE.Box3().setFromObject(obj, true); };

test("the today's town pack holds the six new parts, named in both languages, and every one is frozen", () => {
  const pack = normalizePack(json('packs/today/pack.json'));
  const frozen = json('parts/frozen.json').parts;
  assert.ok(pack.parts.length >= 25, `${pack.parts.length} parts`); // later versions add more
  for (const ref of NEW) {
    const e = pack.parts.find(p => p.ref === ref);
    assert.ok(e && e.names.en && e.names.ko, `${ref} is named`);
    assert.ok(frozen[ref], `${ref} is frozen`);
  }
  const i18n = readFileSync(join(root, 'app/i18n.js'), 'utf8');
  for (const ref of NEW) assert.equal(i18n.split(`'part.${ref}'`).length - 1, 2, `${ref} has an English and a Korean name in the app`);
});

test('the store, the filling station, the fire station and the vending machines light up after dark and in rain', async () => {
  for (const ref of ['convenience-store@1', 'gas-station@1', 'fire-station@1', 'vending-machine@2']) {
    const mod = await load(ref);
    const obj = build(mod);
    mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
    const day = obj.userData.glow.emissiveIntensity;
    mod.react(obj, { dayPhase: 'night' });
    assert.ok(obj.userData.glow.emissiveIntensity > day, `${ref} at night`);
    mod.react(obj, { dayPhase: 'day', weather: 'rain' });
    assert.ok(obj.userData.glow.emissiveIntensity > day, `${ref} in rain`);
  }
});

test('every new part takes snow in winter and none in summer', async () => {
  for (const ref of NEW) {
    const mod = await load(ref);
    const obj = build(mod);
    const all = () => [].concat(obj.userData.snows || obj.userData.snow);
    mod.react(obj, { season: 'summer', weather: 'clear' });
    assert.ok(all().every(s => !s.visible), `${ref} in summer`);
    mod.react(obj, { season: 'winter' });
    assert.ok(all().every(s => s.visible), `${ref} in winter`);
  }
});

test('the air walker pedals swing on dry days, stay inside the cells and hang still in rain', async () => {
  const mod = await load('outdoor-gym@1');
  const obj = build(mod);
  mod.react(obj, { season: 'summer', weather: 'clear' });
  let most = 0;
  for (let i = 0; i < 240; i++) {
    mod.tick(obj, 1 / 30);
    most = Math.max(most, Math.abs(obj.userData.legs[0].rotation.z));
    const b = box(obj);
    assert.ok(b.min.x >= -1 - 1e-3 && b.max.x <= 1 + 1e-3, `inside at frame ${i}`);
  }
  assert.ok(most > 0.2, `swings ${most.toFixed(2)}`);
  mod.react(obj, { weather: 'rain' });
  mod.tick(obj, 1 / 30);
  assert.equal(obj.userData.legs[0].rotation.z, 0);
});

test('the store band, the station accent and the machine colors all build within their limits', async () => {
  for (const [ref, key] of [['convenience-store@1', 'band'], ['gas-station@1', 'accent'], ['vending-machine@2', 'paint'], ['outdoor-gym@1', 'paint']]) {
    const mod = await load(ref);
    for (let v = 0; v <= 2; v++) assert.ok(box(build(mod, { [key]: v })).max.y <= mod.meta.maxHeight + 1e-3, `${ref} ${key} ${v}`);
  }
});

test('the small town scene uses the new parts and loads them all', async () => {
  const s = readScene('small-town');
  for (const ref of NEW) assert.ok(s.parts.some(p => p.part === ref), `${ref} is in the scene`);
  const e = makeEngine();
  const r = await e.loadScene(s);
  assert.equal(r.skipped, 0);
  for (const p of s.parts) assert.ok(e.scene.getObjectByName(`part:${p.id}`), `${p.id} is placed`);
  e.clock.set(22); e.setSeason('winter'); e.setWeather('snow');
  for (let i = 0; i < 30; i++) e.step(1);
});

test('the town corner set is in the list, goes down whole in every turn and comes off in one undo', async () => {
  const idx = json('sets/index.json');
  assert.ok(idx.sets.includes('town-corner'));
  const set = json('sets/town-corner/set.json');
  for (const ref of NEW) assert.ok(set.items.some(i => i.ref === ref), ref);
  for (const rot of [0, 90, 180, 270]) {
    const e = makeEngine();
    await e.loadScene(empty());
    const before = e.serialize().parts.length;
    const res = await e.placeSet('town-corner', { gx: 10, gz: 10 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(e.serialize().parts.length, before + set.items.length);
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, before);
  }
});
