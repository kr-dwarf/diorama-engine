// 0.48: the seaside town pack gets six more parts (a tetrapod breakwater, a raw fish restaurant, a pile of fishing gear,
// gulls on mooring posts, a beach parasol and a lifeguard tower), the seaside town scene uses them, and a sixteenth
// set, the beach front.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const NEW = ['tetrapods@1', 'seafood-restaurant@2', 'gear-pile@1', 'gull-post@1', 'beach-parasol@1', 'lifeguard-tower@1'];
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
const inside = (obj, hw, hd) => { const b = box(obj); return b.min.x >= -hw - 1e-3 && b.max.x <= hw + 1e-3 && b.min.z >= -hd - 1e-3 && b.max.z <= hd + 1e-3; };

test('the seaside town pack holds the six new parts, named in both languages, and every one is frozen', () => {
  const pack = normalizePack(json('packs/seaside/pack.json'));
  const frozen = json('parts/frozen.json').parts;
  assert.ok(pack.parts.length >= 22, `${pack.parts.length} parts`); // later versions add more
  for (const ref of NEW) {
    const e = pack.parts.find(p => p.ref === ref);
    assert.ok(e && e.names.en && e.names.ko, `${ref} is named`);
    assert.ok(frozen[ref], `${ref} is frozen`);
  }
  const i18n = readFileSync(join(root, 'app/i18n.js'), 'utf8');
  for (const ref of NEW) assert.equal(i18n.split(`'part.${ref}'`).length - 1, 2, `${ref} has an English and a Korean name in the app`);
});

test('the breakwater is a shore part whose tetrapods reach down into the water, and throws spray only in rain', async () => {
  const mod = await load('tetrapods@1');
  assert.equal(mod.meta.shore, true);
  const obj = build(mod);
  assert.ok(box(obj).min.y < -0.3, 'goes down into the water');
  mod.react(obj, { season: 'summer', weather: 'clear' });
  assert.ok(obj.userData.spray.every(s => !s.visible));
  mod.react(obj, { weather: 'rain' });
  assert.ok(obj.userData.spray.every(s => s.visible));
  for (let i = 0; i < 120; i++) { mod.tick(obj, 1 / 30); assert.ok(inside(obj, 1, 1), `inside at frame ${i}`); }
});

test('the restaurant windows and fish tanks glow brighter after dark and in rain', async () => {
  const mod = await load('seafood-restaurant@2');
  const obj = build(mod);
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  const day = obj.userData.tank.emissiveIntensity;
  mod.react(obj, { dayPhase: 'night' });
  assert.ok(obj.userData.tank.emissiveIntensity > day && obj.userData.glow.emissiveIntensity > 0);
  mod.react(obj, { dayPhase: 'day', weather: 'rain' });
  assert.ok(obj.userData.tank.emissiveIntensity > day);
});

test('every new part takes snow in winter and none in summer, and the parasol furls', async () => {
  for (const ref of NEW) {
    const mod = await load(ref);
    const obj = build(mod);
    const u = obj.userData;
    const all = () => [].concat(u.snows || u.snow || u.caps);
    mod.react(obj, { season: 'summer', weather: 'clear' });
    assert.ok(all().every(s => !s.visible), `${ref} in summer`);
    mod.react(obj, { season: 'winter' });
    assert.ok(all().every(s => s.visible), `${ref} in winter`);
  }
  const mod = await load('beach-parasol@1');
  const obj = build(mod);
  mod.react(obj, { season: 'summer', weather: 'clear' });
  const open = box(obj.userData.canopy);
  mod.react(obj, { season: 'winter' });
  const shut = box(obj.userData.canopy);
  assert.ok(shut.max.x - shut.min.x < (open.max.x - open.min.x) / 3, 'furled');
});

test('the gulls flap now and then on fair days, stay inside the cell and sit still at night', async () => {
  const mod = await load('gull-post@1');
  const obj = build(mod);
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  let spread = 0;
  for (let i = 0; i < 300; i++) {
    mod.tick(obj, 1 / 30);
    spread = Math.max(spread, ...obj.userData.wings.map(w => w.scale.x));
    assert.ok(inside(obj, 0.5, 0.5), `inside at frame ${i}`);
  }
  assert.equal(spread, 1, 'some gull opened its wings');
  mod.react(obj, { dayPhase: 'night' });
  const still = obj.userData.wings.map(w => w.rotation.z);
  mod.tick(obj, 0.5);
  assert.deepEqual(obj.userData.wings.map(w => w.rotation.z), still);
});

test('the lifeguard flag is green on clear days, red in rain, and swings inside the cell', async () => {
  const mod = await load('lifeguard-tower@1');
  const obj = build(mod);
  mod.react(obj, { season: 'summer', weather: 'clear' });
  const green = obj.userData.flagMat.color.getHexString();
  mod.react(obj, { weather: 'rain' });
  const red = obj.userData.flagMat.color.getHexString();
  assert.notEqual(green, red);
  assert.ok(obj.userData.flagMat.color.r > obj.userData.flagMat.color.g, 'red');
  for (let i = 0; i < 120; i++) { mod.tick(obj, 1 / 30); assert.ok(inside(obj, 0.5, 0.5), `inside at frame ${i}`); }
  for (const [ref, key, n] of [['seafood-restaurant@2', 'roof', 2], ['gear-pile@1', 'net', 2], ['gull-post@1', 'wood', 1], ['beach-parasol@1', 'colors', 2], ['tetrapods@1', 'tone', 1]]) {
    const m = await load(ref);
    for (let v = 0; v <= n; v++) assert.ok(box(build(m, { [key]: v })).max.y <= m.meta.maxHeight + 1e-3, `${ref} ${key} ${v}`);
  }
});

test('the seaside town scene uses the new parts and loads them all', async () => {
  const s = readScene('seaside-town');
  for (const ref of NEW) assert.ok(s.parts.some(p => p.part === ref), `${ref} is in the scene`);
  const e = makeEngine();
  const r = await e.loadScene(s);
  assert.equal(r.skipped, 0);
  for (const p of s.parts) assert.ok(e.scene.getObjectByName(`part:${p.id}`), `${p.id} is placed`);
  e.clock.set(22); e.setSeason('winter'); e.setWeather('rain');
  for (let i = 0; i < 30; i++) e.step(1);
});

test('the beach front set is in the list, goes down whole in every turn and comes off in one undo', async () => {
  const idx = json('sets/index.json');
  assert.ok(idx.sets.includes('beach-front'));
  const set = json('sets/beach-front/set.json');
  for (const ref of NEW.filter(r => r !== 'tetrapods@1')) assert.ok(set.items.some(i => i.ref === ref), ref);
  for (const rot of [0, 90, 180, 270]) {
    const e = makeEngine();
    await e.loadScene(empty());
    const before = e.serialize().parts.length;
    const res = await e.placeSet('beach-front', { gx: 10, gz: 10 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(e.serialize().parts.length, before + set.items.length);
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, before);
  }
});
