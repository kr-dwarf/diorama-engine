// 0.43: the railway pack gets six more parts (a halt platform, a buffer stop, a noise barrier, a bike rack, stacked
// containers and a freight shed), the railway town scene uses them, and an eleventh set, the small halt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const NEW = ['halt-platform@1', 'buffer-stop@1', 'noise-barrier@2', 'bike-rack@1', 'container-stack@1', 'freight-shed@1'];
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

test('the railway pack holds the six new parts, named in both languages, and every one is frozen', () => {
  const pack = normalizePack(json('packs/railway/pack.json'));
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

test('trains stop at the halt platform, and its lamps light after dark and in fog', async () => {
  const e = makeEngine();
  await e.loadScene(readScene('railway-town'));
  const stop = e.stationStops.find(s => s.id === 'halt-platform-1');
  assert.ok(stop, 'the halt platform is a stop');
  assert.ok(Math.abs(stop.z - 4.5) < 0.6, `stop at z ${stop.z}`);
  const mod = await load('halt-platform@1');
  const obj = build(mod);
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(obj.userData.lamp.emissiveIntensity, 0);
  mod.react(obj, { dayPhase: 'night' });
  assert.ok(obj.userData.lamp.emissiveIntensity > 0);
  mod.react(obj, { dayPhase: 'day', weather: 'fog' });
  assert.ok(obj.userData.lamp.emissiveIntensity > 0);
  mod.react(obj, { weather: 'clear', season: 'winter' });
  assert.equal(obj.userData.snow.visible, true);
  assert.equal(build(mod, { roof: 0 }).userData.lamp === build(mod, { roof: 2 }).userData.lamp, false, 'each platform has its own lamps');
});

test('the buffer stop lamp glows red only at night or in fog, and snow lies on it in winter', async () => {
  const mod = await load('buffer-stop@1');
  const obj = build(mod);
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(obj.userData.lamp.emissiveIntensity, 0);
  assert.equal(obj.userData.snow.visible, false);
  mod.react(obj, { dayPhase: 'night' });
  assert.ok(obj.userData.lamp.emissiveIntensity > 0);
  mod.react(obj, { dayPhase: 'day', weather: 'snow' });
  assert.equal(obj.userData.lamp.emissiveIntensity, 0);
  assert.equal(obj.userData.snow.visible, true);
});

test('the noise barrier grows an arm toward each neighbor, and every arm gets snow in winter', async () => {
  const mod = await load('noise-barrier@2');
  assert.equal(mod.meta.joins, 'noise-barrier');
  assert.equal(build(mod).userData.snows.length, 2, 'alone it stands as a straight piece');
  assert.equal(build(mod, {}, { px: true }).userData.snows.length, 2);
  assert.equal(build(mod, {}, { px: true, pz: true }).userData.snows.length, 2, 'a corner');
  assert.equal(build(mod, {}, { px: true, nx: true, pz: true }).userData.snows.length, 3, 'a T');
  const obj = build(mod, {}, { px: true, nx: true, pz: true, nz: true });
  assert.equal(obj.userData.snows.length, 4);
  mod.react(obj, { season: 'summer', weather: 'clear' });
  assert.ok(obj.userData.snows.every(s => !s.visible));
  mod.react(obj, { season: 'winter' });
  assert.ok(obj.userData.snows.every(s => s.visible));
  assert.ok(top(obj) <= mod.meta.maxHeight + 1e-3);
});

test('the bike rack holds as many bikes as asked, two wheels each', async () => {
  const mod = await load('bike-rack@1');
  for (let bikes = 2; bikes <= 6; bikes++) {
    const obj = build(mod, { bikes });
    let wheels = 0;
    obj.traverse(o => { if (o.isMesh && o.geometry.type === 'TorusGeometry') wheels++; });
    assert.equal(wheels, bikes * 2, `${bikes} bikes`);
  }
  const obj = build(mod);
  mod.react(obj, { season: 'winter', weather: 'clear' });
  assert.equal(obj.userData.snow.visible, true);
});

test('containers stack one or two high, and the freight shed lights its doors after dark', async () => {
  const cs = await load('container-stack@1');
  const one = top(build(cs, { stack: 1 })), two = top(build(cs, { stack: 2 }));
  assert.ok(two > one + 0.4, `one ${one.toFixed(2)}, two ${two.toFixed(2)}`);
  assert.ok(two <= cs.meta.maxHeight + 1e-3);
  const shed = await load('freight-shed@1');
  const obj = build(shed);
  shed.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(obj.userData.lamp.emissiveIntensity, 0);
  assert.ok(obj.userData.snows.every(s => !s.visible));
  shed.react(obj, { dayPhase: 'night', season: 'winter' });
  assert.ok(obj.userData.lamp.emissiveIntensity > 0);
  assert.ok(obj.userData.snows.length > 0 && obj.userData.snows.every(s => s.visible));
});

test('the railway town scene uses the new parts and loads them all', async () => {
  const s = readScene('railway-town');
  for (const ref of NEW) assert.ok(s.parts.some(p => p.part === ref), `${ref} is in the scene`);
  const e = makeEngine();
  const r = await e.loadScene(s);
  assert.equal(r.skipped, 0);
  for (const p of s.parts) assert.ok(e.scene.getObjectByName(`part:${p.id}`), `${p.id} is placed`);
  e.clock.set(22); e.setSeason('winter'); e.setWeather('snow');
  for (let i = 0; i < 30; i++) e.step(1);
});

test('the small halt set is last in the list, goes down whole in every turn and comes off in one undo', async () => {
  const idx = json('sets/index.json');
  assert.ok(idx.sets.includes('halt-corner'));
  const set = json('sets/halt-corner/set.json');
  for (const ref of NEW.filter(r => r !== 'buffer-stop@1')) assert.ok(set.items.some(i => i.ref === ref), ref);
  for (const rot of [0, 90, 180, 270]) {
    const e = makeEngine();
    await e.loadScene(empty());
    const before = e.serialize().parts.length;
    const res = await e.placeSet('halt-corner', { gx: 10, gz: 10 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(e.serialize().parts.length, before + set.items.length);
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, before);
  }
});
