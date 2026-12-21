// 0.42: the Joseon village pack gets six more parts (a pavilion, a water mill, a treadle mill, guardian posts,
// a bird pole and a straw stack), the Joseon village scene uses them, and a tenth set, the village entrance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const NEW = ['jeongja@1', 'watermill@1', 'treadle-mill@1', 'jangseung@1', 'sotdae@1', 'straw-stack@1'];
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
const top = obj => { obj.updateMatrixWorld(true); return new THREE.Box3().setFromObject(obj, true).max.y; };

test('the Joseon pack holds the six new parts, named in both languages, and every one is frozen', () => {
  const pack = normalizePack(json('packs/joseon/pack.json'));
  const frozen = json('parts/frozen.json').parts;
  assert.ok(pack.parts.length >= 13, `${pack.parts.length} parts`); // later versions add more
  for (const ref of NEW) {
    const e = pack.parts.find(p => p.ref === ref);
    assert.ok(e && e.names.en && e.names.ko, `${ref} is named`);
    assert.ok(frozen[ref], `${ref} is frozen`);
  }
  const i18n = readFileSync(join(root, 'app/i18n.js'), 'utf8');
  for (const ref of NEW) assert.equal(i18n.split(`'part.${ref}'`).length - 1, 2, `${ref} has an English and a Korean name in the app`);
});

test('the water mill turns, stops when the water freezes in winter, and stays under its height limit', async () => {
  const mod = await load('watermill@1');
  const obj = build(mod);
  mod.react(obj, { season: 'summer', weather: 'clear' });
  mod.tick(obj, 1 / 60, 0);
  const a = obj.userData.wheel.rotation.x;
  let hi = 0;
  for (let i = 1; i < 300; i++) { mod.tick(obj, 1 / 60, i / 60); hi = Math.max(hi, top(obj)); }
  assert.notEqual(obj.userData.wheel.rotation.x, a, 'the wheel turned');
  assert.ok(hi <= mod.meta.maxHeight + 1e-3, `top ${hi.toFixed(2)}`);
  mod.react(obj, { season: 'winter' });
  const b = obj.userData.wheel.rotation.x;
  mod.tick(obj, 1 / 60, 10);
  assert.equal(obj.userData.wheel.rotation.x, b, 'a frozen wheel stands still');
  assert.equal(obj.userData.ice.visible, true);
  assert.ok(obj.userData.water.every(w => !w.visible));
  assert.ok(obj.userData.snows.every(s => s.visible));
});

test('the treadle mill works by day, rests at night and in rain, and its beam stays inside its cells', async () => {
  const mod = await load('treadle-mill@1');
  const obj = build(mod);
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    mod.tick(obj, 1 / 60, i / 60);
    seen.add(obj.userData.arm.rotation.z.toFixed(2));
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj, true);
    assert.ok(box.max.x <= 1.001 && box.min.x >= -1.001 && box.max.y <= mod.meta.maxHeight + 1e-3);
  }
  assert.ok(seen.size > 10, 'the beam moves');
  for (const st of [{ dayPhase: 'night' }, { dayPhase: 'day', weather: 'rain' }]) {
    mod.react(obj, st);
    mod.tick(obj, 1 / 60, 3.3);
    assert.equal(obj.userData.arm.rotation.z, 0, JSON.stringify(st));
  }
});

test('the pavilion lantern glows only after dark, and snow lies on the roofs and heads in winter', async () => {
  const jeongja = await load('jeongja@1');
  const p = build(jeongja);
  jeongja.react(p, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(p.userData.glow.emissiveIntensity, 0);
  jeongja.react(p, { dayPhase: 'night' });
  assert.ok(p.userData.lit ? p.userData.glow.emissiveIntensity > 0 : true);
  jeongja.react(p, { season: 'winter' });
  assert.equal(p.userData.snowCap.visible, true);
  assert.equal(build(jeongja, { lantern: 0 }).userData.glow, null, 'no lantern when turned off');
  for (const ref of ['jangseung@1', 'sotdae@1']) {
    const mod = await load(ref);
    const o = build(mod);
    mod.react(o, { season: 'summer', weather: 'clear' });
    assert.ok(o.userData.snows.every(s => !s.visible));
    mod.react(o, { weather: 'snow' });
    assert.ok(o.userData.snows.length > 0 && o.userData.snows.every(s => s.visible), ref);
  }
  const sotdae = await load('sotdae@1');
  for (const birds of [1, 2, 3]) assert.equal(build(sotdae, { birds }).userData.snows.length, birds);
});

test('a straw stack is golden in autumn and grayer the rest of the year, with its own material', async () => {
  const mod = await load('straw-stack@1');
  const a = build(mod), b = build(mod);
  assert.notEqual(a.userData.straw, b.userData.straw, 'each stack has its own straw material');
  mod.react(a, { season: 'autumn', weather: 'clear' });
  mod.react(b, { season: 'spring', weather: 'clear' });
  assert.notEqual(a.userData.straw.color.getHex(), b.userData.straw.color.getHex());
  mod.react(b, { season: 'winter' });
  assert.equal(b.userData.snow.visible, true);
});

test('the Joseon village scene uses the new parts and loads them all', async () => {
  const s = readScene('joseon-village');
  for (const ref of ['watermill@1', 'jeongja@1', 'treadle-mill@1', 'jangseung@1', 'sotdae@1', 'straw-stack@1']) {
    assert.ok(s.parts.some(p => p.part === ref), `${ref} is in the scene`);
  }
  const e = makeEngine();
  const r = await e.loadScene(s);
  assert.equal(r.skipped, 0);
  for (const p of s.parts) assert.ok(e.scene.getObjectByName(`part:${p.id}`), `${p.id} is placed`);
  e.clock.set(22); e.setSeason('winter'); e.setWeather('snow');
  for (let i = 0; i < 30; i++) e.step(1);
});

test('the village entrance set is in the list, goes down whole in every turn and comes off in one undo', async () => {
  const idx = json('sets/index.json');
  assert.ok(idx.sets.includes('village-entrance'));
  const set = json('sets/village-entrance/set.json');
  for (const ref of ['jeongja@1', 'treadle-mill@1', 'jangseung@1', 'sotdae@1', 'straw-stack@1']) assert.ok(set.items.some(i => i.ref === ref), ref);
  for (const rot of [0, 90, 180, 270]) {
    const e = makeEngine();
    await e.loadScene(empty());
    const before = e.serialize().parts.length;
    const res = await e.placeSet('village-entrance', { gx: 10, gz: 10 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(e.serialize().parts.length, before + set.items.length);
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, before);
  }
});
