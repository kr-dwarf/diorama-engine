// 0.49: the medieval village pack gets six more parts (a blacksmith's forge, a village chapel with a bell, a
// gatehouse with a portcullis, a bread oven, beehives and a vegetable garden) and a small flying dragon, the
// medieval village scene uses them, and a seventeenth set, the village green.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, root, readScene } from '../headless.mjs';

const THREE = await import(pathToFileURL(join(root, 'vendor/three.module.min.js')).href);
const { createPalette } = await import(pathToFileURL(join(root, 'engine/palette/palette.js')).href);
const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const NEW = ['blacksmith@1', 'chapel@1', 'gatehouse@1', 'bread-oven@1', 'beehives@1', 'vegetable-garden@1'];
const ALL = [...NEW, 'dragon@1'];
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

test('the medieval village pack holds the seven new parts, named in both languages, and every one is frozen', () => {
  const pack = normalizePack(json('packs/medieval/pack.json'));
  const frozen = json('parts/frozen.json').parts;
  assert.ok(pack.parts.length >= 22, `${pack.parts.length} parts`); // later versions add more
  for (const ref of ALL) {
    const e = pack.parts.find(p => p.ref === ref);
    assert.ok(e && e.names.en && e.names.ko, `${ref} is named`);
    assert.ok(frozen[ref], `${ref} is frozen`);
  }
  const i18n = readFileSync(join(root, 'app/i18n.js'), 'utf8');
  for (const ref of ALL) assert.equal(i18n.split(`'part.${ref}'`).length - 1, 2, `${ref} has an English and a Korean name in the app`);
});

test('the forge glows all day and brighter at night; the chapel windows light up after dark', async () => {
  const forge = await load('blacksmith@1');
  const f = build(forge);
  forge.react(f, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  const day = f.userData.glow.emissiveIntensity;
  assert.ok(day > 0, 'coals glow by day');
  forge.react(f, { dayPhase: 'night' });
  assert.ok(f.userData.glow.emissiveIntensity > day);
  const chapel = await load('chapel@1');
  const c = build(chapel);
  chapel.react(c, { time: 14, dayPhase: 'day', season: 'summer', weather: 'clear' });
  assert.equal(c.userData.glow.emissiveIntensity, 0);
  chapel.react(c, { time: 22, dayPhase: 'night' });
  assert.ok(c.userData.glow.emissiveIntensity > 0);
});

test('the chapel bell swings at noon and hangs still at ten, inside its cells', async () => {
  const mod = await load('chapel@1');
  const obj = build(mod);
  mod.react(obj, { time: 10.5, dayPhase: 'day', season: 'summer', weather: 'clear' });
  for (let i = 0; i < 30; i++) mod.tick(obj, 1 / 30);
  assert.equal(obj.userData.bell.rotation.x, 0);
  mod.react(obj, { time: 12.2 });
  let swing = 0;
  for (let i = 0; i < 90; i++) { mod.tick(obj, 1 / 30); swing = Math.max(swing, Math.abs(obj.userData.bell.rotation.x)); assert.ok(inside(obj, 1, 1), `inside at frame ${i}`); }
  assert.ok(swing > 0.3, 'the bell swung');
  assert.ok(box(obj).max.y <= mod.meta.maxHeight + 1e-3);
});

test('the gatehouse portcullis is up by day, comes down at night and stays inside the walls', async () => {
  const mod = await load('gatehouse@1');
  const obj = build(mod);
  mod.react(obj, { dayPhase: 'day', season: 'summer', weather: 'clear' });
  for (let i = 0; i < 120; i++) mod.tick(obj, 1 / 10);
  const up = obj.userData.gate.position.y;
  assert.ok(up > 0.4, 'raised by day');
  mod.react(obj, { dayPhase: 'night' });
  for (let i = 0; i < 120; i++) { mod.tick(obj, 1 / 10); assert.ok(inside(obj, 1, 0.5), `inside at step ${i}`); }
  assert.equal(obj.userData.gate.position.y, 0, 'down at night');
  assert.ok(obj.userData.flame.emissiveIntensity > 0, 'the torches burn at night');
  mod.react(obj, { dayPhase: 'day' });
  for (let i = 0; i < 60; i++) mod.tick(obj, 1 / 10);
  assert.ok(box(obj).max.y <= mod.meta.maxHeight + 1e-3);
});

test('the bread oven burns bright in the early morning and low in the afternoon', async () => {
  const mod = await load('bread-oven@1');
  const obj = build(mod);
  mod.react(obj, { time: 6, season: 'summer', weather: 'clear' });
  for (let i = 0; i < 10; i++) mod.tick(obj, 1 / 30);
  const morning = obj.userData.fire.emissiveIntensity;
  mod.react(obj, { time: 14 });
  mod.tick(obj, 1 / 30);
  assert.ok(morning > 1 && obj.userData.fire.emissiveIntensity < 0.5);
});

test('the garden grows small in spring, yellows with pumpkins in autumn and lies under snow in winter', async () => {
  const mod = await load('vegetable-garden@1');
  const obj = build(mod);
  const u = obj.userData;
  mod.react(obj, { season: 'summer', weather: 'clear' });
  const green = u.leaf.color.getHexString();
  assert.ok(u.plants.every(p => p.visible && p.scale.x === 1) && u.pumpkins.every(p => !p.visible) && u.beds.every(b => !b.visible));
  mod.react(obj, { season: 'spring' });
  assert.ok(u.plants.every(p => p.scale.x < 1));
  mod.react(obj, { season: 'autumn' });
  assert.notEqual(u.leaf.color.getHexString(), green);
  assert.ok(u.pumpkins.every(p => p.visible));
  mod.react(obj, { season: 'winter' });
  assert.ok(u.plants.every(p => !p.visible) && u.beds.every(b => b.visible));
  const bees = await load('beehives@1');
  const b = build(bees);
  bees.react(b, { season: 'summer', weather: 'clear' });
  assert.ok(b.userData.hoods.every(h => !h.visible));
  bees.react(b, { season: 'winter' });
  assert.ok(b.userData.hoods.every(h => h.visible));
});

test('the forge, chapel, gatehouse, oven and hives take snow in winter and none in summer, at every look setting', async () => {
  for (const ref of NEW.filter(r => r !== 'vegetable-garden@1')) {
    const mod = await load(ref);
    const obj = build(mod);
    const u = obj.userData;
    const all = () => [].concat(u.snows || u.snow);
    mod.react(obj, { time: 12, dayPhase: 'day', season: 'summer', weather: 'clear' });
    assert.ok(all().every(s => !s.visible), `${ref} in summer`);
    mod.react(obj, { season: 'winter' });
    assert.ok(all().every(s => s.visible), `${ref} in winter`);
  }
  for (const [ref, key, n] of [['blacksmith@1', 'roof', 1], ['chapel@1', 'stone', 1], ['gatehouse@1', 'stone', 1]]) {
    const m = await load(ref);
    for (let v = 0; v <= n; v++) assert.ok(box(build(m, { [key]: v })).max.y <= m.meta.maxHeight + 1e-3, `${ref} ${key} ${v}`);
  }
});

test('the dragon is an air mover of a dozen meshes at most, with both faces of its wings lit, and glows after dark', async () => {
  const mod = await load('dragon@1');
  assert.equal(mod.meta.kind, 'mover');
  assert.equal(mod.meta.travel, 'air');
  const obj = build(mod);
  let meshes = 0;
  obj.traverse(o => { if (o.isMesh) meshes++; });
  assert.ok(meshes <= 12, `${meshes} meshes`);
  for (const w of obj.userData.wings) {
    const skin = w.group.children.find(m => m.isMesh && !m.material.vertexColors);
    assert.equal(skin.material.side, THREE.FrontSide, 'one-sided skin');
    const nor = skin.geometry.attributes.normal;
    let up = 0, down = 0;
    for (let i = 0; i < nor.count; i++) (nor.getY(i) >= 0 ? up++ : down++);
    assert.ok(up > 0 && down > 0, 'the skin has faces turned both ways');
  }
  mod.react(obj, { dayPhase: 'day' });
  const eye = obj.userData.eyeMat.emissiveIntensity;
  mod.react(obj, { dayPhase: 'night' });
  assert.ok(obj.userData.eyeMat.emissiveIntensity > eye && obj.userData.emberMat.emissiveIntensity > 1);
  const before = obj.userData.wings.map(w => w.group.rotation.z);
  for (let i = 0; i < 20; i++) mod.tick(obj, 1 / 30, i / 30);
  assert.notDeepEqual(obj.userData.wings.map(w => w.group.rotation.z), before, 'the wings flap');
  for (const v of [0.8, 1]) assert.ok(box(build(mod, { wingSpan: v })).max.y <= mod.meta.maxHeight + 1e-3);
});

test('the medieval village scene uses the new parts, flies the dragon and loads them all', async () => {
  const s = readScene('medieval-village');
  for (const ref of NEW) assert.ok(s.parts.some(p => p.part === ref), `${ref} is in the scene`);
  assert.ok(s.movers.some(m => m.part === 'dragon@1'), 'the dragon flies here');
  const e = makeEngine();
  const r = await e.loadScene(s);
  assert.equal(r.skipped, 0);
  for (const p of s.parts) assert.ok(e.scene.getObjectByName(`part:${p.id}`), `${p.id} is placed`);
  assert.equal(e.moverCount + e.peopleCount, s.movers.length);
  e.clock.set(22); e.setSeason('winter'); e.setWeather('snow');
  for (let i = 0; i < 30; i++) e.step(1);
});

test('the village green set is last in the list, goes down whole in every turn and comes off in one undo', async () => {
  const idx = json('sets/index.json');
  assert.equal(idx.sets[idx.sets.length - 1], 'village-green');
  const set = json('sets/village-green/set.json');
  for (const ref of NEW.filter(r => r !== 'gatehouse@1')) assert.ok(set.items.some(i => i.ref === ref), ref);
  for (const rot of [0, 90, 180, 270]) {
    const e = makeEngine();
    await e.loadScene(empty());
    const before = e.serialize().parts.length;
    const res = await e.placeSet('village-green', { gx: 10, gz: 10 }, rot);
    assert.equal(res.ok, true, `turned ${rot}`);
    assert.equal(e.serialize().parts.length, before + set.items.length);
    assert.equal((await e.undo()).ok, true);
    assert.equal(e.serialize().parts.length, before);
  }
});
