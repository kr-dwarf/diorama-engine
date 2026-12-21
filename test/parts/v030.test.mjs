// 0.30: the seaside town and near-future city packs, their scenes, and painting placed things.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeEngine, readScene, root } from '../headless.mjs';

const { normalizePack } = await import(pathToFileURL(join(root, 'engine/core/pack.js')).href);
const { cleanColors } = await import(pathToFileURL(join(root, 'engine/core/paint.js')).href);
const SEASIDE = ['lighthouse@1', 'fish-market@1', 'beach-hut@1', 'net-rack@1', 'fishing-boat@2'];
const FUTURE = ['glass-tower@2', 'shuttle@2', 'charger@1', 'drone-pad@1', 'smart-kiosk@1'];
const flat = () => ({ engine: '0.8', seed: 5, ground: { width: 14, depth: 14 }, parts: [], movers: [] });
const holderOf = (e, kind, id) => e.scene.getObjectByName(`${kind}:${id}`);
const colorsIn = obj => { const s = new Set(); obj.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.color) s.add('#' + m.color.getHexString()); }); return s; };

test('both new packs list their parts with names in both languages, and every part is frozen', () => {
  const idx = JSON.parse(readFileSync(join(root, 'packs/index.json'), 'utf8'));
  const frozen = JSON.parse(readFileSync(join(root, 'parts/frozen.json'), 'utf8')).parts;
  for (const [name, refs] of [['seaside', SEASIDE], ['future', FUTURE]]) {
    assert.ok(idx.packs.includes(name));
    const pack = normalizePack(JSON.parse(readFileSync(join(root, `packs/${name}/pack.json`), 'utf8')));
    for (const ref of refs) {
      const e = pack.parts.find(p => p.ref === ref);
      assert.ok(e && e.names.en && e.names.ko, `${ref} is named`);
      assert.ok(frozen[ref], `${ref} is frozen`);
    }
  }
});

for (const [scene, homes, shops] of [['seaside-town', /beach-hut|house-basic/, /fish-market|shop-basic/], ['future-city', /glass-tower/, /smart-kiosk/]]) {
  test(`the ${scene} scene opens whole, and its people go home and to the shops`, async () => {
    const e = makeEngine();
    await e.loadScene(readScene(scene));
    assert.deepEqual(e.brokenList(), []);
    const places = e.placesState();
    assert.ok(places.some(p => homes.test(p.id) && p.does.includes('home')));
    assert.ok(places.some(p => shops.test(p.id) && p.does.includes('shop')));
    e.clock.play(true);
    const went = new Set();
    for (let i = 0; i < 40; i++) {
      e.step(600);
      for (const p of e.peopleState()) if (p.goal) went.add(p.goal.act);
    }
    assert.ok(went.has('shop') && went.has('home'), [...went].join(','));
  });
}

test('the lighthouse beam shines only after dark, and the drone stays down in the rain', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const lh = await e.place('lighthouse@1', { gx: 3, gz: 3 });
  const dp = await e.place('drone-pad@1', { gx: 8.5, gz: 8.5 });
  const lamp = holderOf(e, 'part', lh.id).children[0].userData;
  const pad = holderOf(e, 'part', dp.id).children[0].userData;
  e.clock.set(12);
  assert.equal(lamp.beams.every(b => !b.visible), true, 'no beam at noon');
  let high = 0;
  for (let i = 0; i < 25; i++) { e.step(60); high = Math.max(high, pad.drone.position.y - pad.base); }
  assert.ok(high > 0.3, `the drone flies in clear weather (${high})`);
  e.clock.set(22);
  assert.equal(lamp.beams.every(b => b.visible), true, 'the beam shines at night');
  e.setWeather('rain');
  e.step(600);
  assert.ok(pad.drone.position.y - pad.base < 0.05, 'the drone stays on its pad in the rain');
});

test('colors are cleaned: bad keys, bad values and no-change pairs are dropped', () => {
  assert.equal(cleanColors(null), null);
  assert.equal(cleanColors({ red: '#fff' }), null);
  assert.deepEqual(cleanColors({ '#AABBCC': '#112233', '#aabbcc': '#aabbcc', '#ffffff': 'blue' }), { '#aabbcc': '#112233' });
});

test('a placed part can be painted: its colors change, survive saving, copying and undo', async () => {
  const e = makeEngine(); await e.loadScene(flat());
  const a = await e.place('house-basic@2', { gx: 3, gz: 3 });
  const t = { kind: 'part', id: a.id };
  const slots = e.paintSlots(t);
  assert.ok(slots.length >= 2 && slots.length <= 6, `slots ${slots}`);
  const from = slots[0], to = '#c23b6e';
  assert.ok(colorsIn(holderOf(e, 'part', a.id)).has(from));
  assert.equal((await e.edit(t, { params: { colors: { [from]: to } } })).ok, true);
  let seen = colorsIn(holderOf(e, 'part', a.id));
  assert.ok(seen.has(to) && !seen.has(from), 'the color changed');
  assert.deepEqual(e.describe(t).colors, { [from]: to });
  assert.deepEqual(e.paintSlots(t), slots, 'slots still name the first colors');
  assert.deepEqual(e.serialize().parts[0].params.colors, { [from]: to });
  // A new season keeps the paint (parts redraw their roofs in react)
  e.setSeason('winter'); e.setSeason('summer');
  assert.ok(colorsIn(holderOf(e, 'part', a.id)).has(to));
  // A copy is painted too
  const b = await e.paste(e.copyOf(t), { gx: 9, gz: 9 });
  assert.ok(colorsIn(holderOf(e, 'part', b.id)).has(to));
  // Undo takes the paint off again
  await e.undo(); // the paste
  await e.undo(); // the paint
  seen = colorsIn(holderOf(e, 'part', a.id));
  assert.ok(seen.has(from) && !seen.has(to), 'undo put the first color back');
  assert.equal(e.describe(t).colors, null);
  // A saved, painted scene opens painted
  await e.redo();
  const e2 = makeEngine(); await e2.loadScene(e.serialize());
  assert.ok(colorsIn(holderOf(e2, 'part', a.id)).has(to));
});

test('reset colors with null, and painted copies are never drawn in a batch', async () => {
  const e = makeEngine(); await e.loadScene({ ...flat(), ground: { width: 30, depth: 30 } });
  const ids = [];
  for (let z = 0; z < 6; z++) for (let x = 0; x < 6; x++) ids.push((await e.place('pine-tree@1', { gx: 1.5 + x * 2, gz: 1.5 + z * 2 })).id);
  const t = { kind: 'part', id: ids[0] };
  const slots = e.paintSlots(t);
  assert.ok(slots.length >= 1, 'a batched copy still offers colors');
  await e.edit(t, { params: { colors: { [slots[0]]: '#123456' } } });
  const h = holderOf(e, 'part', ids[0]);
  assert.ok(colorsIn(h).has('#123456'), 'the painted pine has meshes of its own');
  await e.edit(t, { params: { colors: null } });
  assert.equal(e.describe(t).colors, null);
  assert.equal(e.serialize().parts.find(p => p.id === ids[0]).params.colors, undefined);
});

test('a vehicle can be painted too', async () => {
  const e = makeEngine();
  await e.loadScene({ ...flat(), ground: { width: 14, depth: 14, roads: [{ from: [0, 7], to: [13, 7], width: 2 }] } });
  const c = await e.place('shuttle@2', { gx: 4, gz: 7.5 });
  assert.equal(c.ok, true);
  const t = { kind: 'mover', id: c.id };
  const from = e.paintSlots(t)[0];
  await e.edit(t, { params: { colors: { [from]: '#2b8a3e' } } });
  assert.ok(colorsIn(holderOf(e, 'mover', c.id)).has('#2b8a3e'));
});
