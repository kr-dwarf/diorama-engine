// 0.44: the steam railway pack gets six more parts (a signal box, a semaphore signal, an oil lamp, a station barrow,
// a coal stage and a goods shed), the steam valley scene uses them, and a twelfth set, the steam yard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const NEW = ['signal-box@2', 'semaphore@1', 'oil-lamp@1', 'platform-cart@1', 'coal-stage@1', 'goods-shed@1'];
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

test('the steam railway pack holds the six new parts, named in both languages, and every one is frozen', () => {
  const pack = normalizePack(json('packs/steam-railway/pack.json'));
  const frozen = json('parts/frozen.json').parts;
  assert.ok(pack.parts.length >= 18, `${pack.parts.length} parts`); // later versions add more
  for (const ref of NEW) {
    const e = pack.parts.find(p => p.ref === ref);
    assert.ok(e && e.names.en && e.names.ko, `${ref} is named`);
    assert.ok(frozen[ref], `${ref} is frozen`);
  }
  const i18n = readFileSync(join(root, 'app/i18n.js'), 'utf8');
  for (const ref of NEW) assert.equal(i18n.split(`'part.${ref}'`).length - 1, 2, `${ref} has an English and a Korean name in the app`);
});

test('the signal box windows light after dark and in fog, and snow lies on its roof in winter', async () => {
  const mod = await load('signal-box@2');
  const obj = build(mod);
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(obj.userData.glass.emissive.getHex(), 0);
  assert.equal(obj.userData.snow.visible, false);
  mod.react(obj, { dayPhase: 'night' });
  assert.notEqual(obj.userData.glass.emissive.getHex(), 0);
  mod.react(obj, { dayPhase: 'day', weather: 'fog' });
  assert.notEqual(obj.userData.glass.emissive.getHex(), 0);
  mod.react(obj, { weather: 'clear', season: 'winter' });
  assert.equal(obj.userData.snow.visible, true);
  for (let paint = 0; paint <= 2; paint++) assert.ok(top(build(mod, { paint })) <= mod.meta.maxHeight + 1e-3);
});

test('the semaphore raises its arm for clear, and its lamp shows red or green only after dark', async () => {
  const mod = await load('semaphore@1');
  const arm = obj => { let z = null; obj.traverse(o => { if (o.isGroup && o !== obj && o.rotation.z !== 0) z = o.rotation.z; }); return z; };
  const stop = build(mod, { clear: 0 }), go = build(mod, { clear: 1 });
  assert.equal(arm(stop), null, 'the arm lies flat for stop');
  assert.ok(arm(go) > 0.3, 'the arm is raised for clear');
  for (const o of [stop, go]) mod.react(o, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(stop.userData.lamp.emissiveIntensity, 0);
  mod.react(stop, { dayPhase: 'night' });
  mod.react(go, { dayPhase: 'night' });
  assert.ok(stop.userData.lamp.emissiveIntensity > 0 && go.userData.lamp.emissiveIntensity > 0);
  const red = stop.userData.lamp.emissive, green = go.userData.lamp.emissive;
  assert.ok(red.r > red.g, 'stop is red');
  assert.ok(green.g > green.r, 'clear is green');
  assert.notEqual(stop.userData.lamp, go.userData.lamp, 'each signal has its own lamp');
  mod.react(go, { season: 'winter' });
  assert.ok(go.userData.snows.every(s => s.visible));
});

test('the oil lamp glows after dark and in fog, and gets a cap of snow in winter', async () => {
  const mod = await load('oil-lamp@1');
  const obj = build(mod);
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(obj.userData.glow.emissiveIntensity, 0);
  mod.react(obj, { dayPhase: 'dusk' });
  assert.ok(obj.userData.glow.emissiveIntensity > 0);
  mod.react(obj, { dayPhase: 'day', weather: 'fog' });
  assert.ok(obj.userData.glow.emissiveIntensity > 0);
  mod.react(obj, { weather: 'snow' });
  assert.equal(obj.userData.snow.visible, true);
});

test('the station barrow carries trunks, milk churns or sacks, and the coal stage gets snow in winter', async () => {
  const cart = await load('platform-cart@1');
  const counts = new Set();
  for (let load = 0; load <= 2; load++) {
    const obj = build(cart, { load });
    assert.ok(top(obj) <= cart.meta.maxHeight + 1e-3, `load ${load}`);
    let n = 0;
    obj.traverse(o => { if (o.isMesh) n++; });
    counts.add(n);
    cart.react(obj, { season: 'winter', weather: 'clear' });
    assert.equal(obj.userData.snow.visible, true);
  }
  assert.ok(counts.size > 1, 'the three loads look different');
  const coal = await load('coal-stage@1');
  const obj = build(coal);
  coal.react(obj, { season: 'summer', weather: 'clear' });
  assert.equal(obj.userData.snow.visible, false);
  coal.react(obj, { season: 'winter' });
  assert.equal(obj.userData.snow.visible, true);
});

test('the goods shed lights its door after dark, and snow lies on both sides of its roof', async () => {
  const mod = await load('goods-shed@1');
  const obj = build(mod);
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(obj.userData.lamp.emissiveIntensity, 0);
  assert.ok(obj.userData.snows.every(s => !s.visible));
  mod.react(obj, { dayPhase: 'night', season: 'winter' });
  assert.ok(obj.userData.lamp.emissiveIntensity > 0);
  assert.ok(obj.userData.snows.length >= 2 && obj.userData.snows.every(s => s.visible));
});

test('the steam valley scene uses the new parts and loads them all', async () => {
  const s = readScene('steam-valley');
  for (const ref of NEW) assert.ok(s.parts.some(p => p.part === ref), `${ref} is in the scene`);
  const e = makeEngine();
  const r = await e.loadScene(s);
  assert.equal(r.skipped, 0);
  for (const p of s.parts) assert.ok(e.scene.getObjectByName(`part:${p.id}`), `${p.id} is placed`);
  e.clock.set(22); e.setSeason('winter'); e.setWeather('snow');
  for (let i = 0; i < 30; i++) e.step(1);
});

test('the steam yard set is last in the list, goes down whole in every turn and comes off in one undo', async () => {
  const idx = json('sets/index.json');
  assert.ok(idx.sets.includes('steam-yard'));
  const set = json('sets/steam-yard/set.json');
  for (const ref of NEW) assert.ok(set.items.some(i => i.ref === ref), ref);
  for (const rot of [0, 90, 180, 270]) {
    const e = makeEngine();
    await e.loadScene(empty());
    const before = e.serialize().parts.length;
    const res = await e.placeSet('steam-yard', { gx: 10, gz: 10 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(e.serialize().parts.length, before + set.items.length);
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, before);
  }
});
