// 0.46: the near-future city pack gets six more parts (a vertical farm, a small wind turbine, a parcel locker, a
// sweeping robot, an e-scooter dock and a pocket park), the future city scene uses them, and a fourteenth set,
// the green corner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const NEW = ['vertical-farm@1', 'wind-turbine@1', 'parcel-locker@1', 'robot-sweeper@1', 'scooter-dock@1', 'pocket-park@1'];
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

test('the near-future city pack holds the six new parts, named in both languages, and every one is frozen', () => {
  const pack = normalizePack(json('packs/future/pack.json'));
  const frozen = json('parts/frozen.json').parts;
  assert.ok(pack.parts.length >= 21, `${pack.parts.length} parts`); // later versions add more
  for (const ref of NEW) {
    const e = pack.parts.find(p => p.ref === ref);
    assert.ok(e && e.names.en && e.names.ko, `${ref} is named`);
    assert.ok(frozen[ref], `${ref} is frozen`);
  }
  const i18n = readFileSync(join(root, 'app/i18n.js'), 'utf8');
  for (const ref of NEW) assert.equal(i18n.split(`'part.${ref}'`).length - 1, 2, `${ref} has an English and a Korean name in the app`);
});

test('the vertical farm grows with its floors and its grow lights shine after dark and in rain', async () => {
  const mod = await load('vertical-farm@1');
  const h4 = box(build(mod, { tiers: 4 })).max.y, h6 = box(build(mod, { tiers: 6 })).max.y;
  assert.ok(h6 > h4 + 1, `four floors ${h4.toFixed(2)}, six ${h6.toFixed(2)}`);
  assert.ok(h6 <= mod.meta.maxHeight + 1e-3);
  const obj = build(mod);
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  const day = obj.userData.glow.emissiveIntensity;
  mod.react(obj, { dayPhase: 'night' });
  assert.ok(obj.userData.glow.emissiveIntensity > day);
  mod.react(obj, { dayPhase: 'day', weather: 'rain' });
  assert.ok(obj.userData.glow.emissiveIntensity > day);
});

test('the wind turbine turns all the time, faster in rain and slower in fog, and blinks after dark', async () => {
  const mod = await load('wind-turbine@1');
  const obj = build(mod);
  const turn = state => {
    mod.react(obj, state);
    const a = obj.userData.rotor.rotation.z;
    for (let i = 0; i < 60; i++) mod.tick(obj, 1 / 60);
    return Math.abs(obj.userData.rotor.rotation.z - a);
  };
  const clear = turn({ dayPhase: 'day', season: 'summer', weather: 'clear' });
  const rain = turn({ weather: 'rain' });
  const fog = turn({ weather: 'fog' });
  assert.ok(clear > 0 && rain > clear && fog < clear, `${clear.toFixed(2)} ${rain.toFixed(2)} ${fog.toFixed(2)}`);
  mod.react(obj, { dayPhase: 'night', weather: 'clear' });
  let lit = 0;
  for (let i = 0; i < 120; i++) { mod.tick(obj, 1 / 60); if (obj.userData.light.emissiveIntensity > 0) lit++; }
  assert.ok(lit > 0 && lit < 120, `lit ${lit} of 120 frames`);
  const b = box(obj);
  assert.ok(b.max.x <= 0.5 && b.min.x >= -0.5, 'the blades stay inside the cell as they turn');
});

test('the sweeping robot goes round its patch, stays inside its cell and parks on its pad in rain', async () => {
  const mod = await load('robot-sweeper@1');
  const obj = build(mod);
  const bot = obj.userData.bot;
  const dock = bot.position.clone();
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  for (let i = 0; i < 600; i++) {
    mod.tick(obj, 1 / 30);
    const b = box(obj);
    assert.ok(b.min.x >= -0.5 - 1e-3 && b.max.x <= 0.5 + 1e-3 && b.min.z >= -0.5 - 1e-3 && b.max.z <= 0.5 + 1e-3, `inside at frame ${i}`);
  }
  assert.ok(bot.position.distanceTo(dock) > 0.1, 'it left the pad');
  mod.react(obj, { weather: 'rain' });
  for (let i = 0; i < 600; i++) mod.tick(obj, 1 / 30);
  assert.ok(bot.position.distanceTo(dock) < 0.01, 'back on the pad');
  mod.react(obj, { dayPhase: 'night', weather: 'clear' });
  assert.ok(obj.userData.eyes.emissiveIntensity > 1);
});

test('the scooter dock holds one to four scooters, and the locker, dock and park take snow and light up after dark', async () => {
  const dock = await load('scooter-dock@1');
  const n = [1, 2, 3, 4].map(count => build(dock, { count }).userData.snows.length);
  assert.deepEqual(n, [1, 2, 3, 4]);
  for (const [ref, glow, snow] of [['parcel-locker@1', 'strip', 'snow'], ['scooter-dock@1', 'lamps', 'snows'], ['pocket-park@1', 'glow', 'snows']]) {
    const mod = await load(ref);
    const obj = build(mod);
    const all = () => [].concat(obj.userData[snow]);
    mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
    const day = obj.userData[glow].emissiveIntensity;
    assert.ok(all().every(s => !s.visible), `${ref} in summer`);
    mod.react(obj, { dayPhase: 'night', season: 'winter' });
    assert.ok(obj.userData[glow].emissiveIntensity > day, `${ref} lights up`);
    assert.ok(all().every(s => s.visible), `${ref} in winter`);
  }
});

test('the future city scene uses the new parts and loads them all', async () => {
  const s = readScene('future-city');
  for (const ref of NEW) assert.ok(s.parts.some(p => p.part === ref), `${ref} is in the scene`);
  const e = makeEngine();
  const r = await e.loadScene(s);
  assert.equal(r.skipped, 0);
  for (const p of s.parts) assert.ok(e.scene.getObjectByName(`part:${p.id}`), `${p.id} is placed`);
  e.clock.set(22); e.setSeason('winter'); e.setWeather('snow');
  for (let i = 0; i < 30; i++) e.step(1);
});

test('the green corner set is in the list, goes down whole in every turn and comes off in one undo', async () => {
  const idx = json('sets/index.json');
  assert.ok(idx.sets.includes('green-corner'));
  const set = json('sets/green-corner/set.json');
  for (const ref of NEW) assert.ok(set.items.some(i => i.ref === ref), ref);
  for (const rot of [0, 90, 180, 270]) {
    const e = makeEngine();
    await e.loadScene(empty());
    const before = e.serialize().parts.length;
    const res = await e.placeSet('green-corner', { gx: 10, gz: 10 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(e.serialize().parts.length, before + set.items.length);
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, before);
  }
});
